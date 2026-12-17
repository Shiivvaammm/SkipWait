"""Staff queue management endpoints (Call Next, Skip, Complete, Recall)."""

from datetime import datetime, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from app.auth import AuthenticatedUser, get_current_user
from app.db import get_supabase
from app.models import QueueCreate, QueueOut, TokenOut, TokenStatus
from app.services.notifier import notify_upcoming_customers
from app.services.ownership import require_org_owner, require_queue_owner
from app.services.eta import calculate_avg_service_minutes

router = APIRouter(prefix="/api/queues", tags=["queues"])


@router.post("", response_model=QueueOut, status_code=status.HTTP_201_CREATED)
def create_queue(
    payload: QueueCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Create a new queue/counter under an organization owned by the caller."""
    supabase = get_supabase()
    require_org_owner(supabase, payload.organization_id, user.id)

    res = (
        supabase.table("queues")
        .insert(
            {
                "organization_id": payload.organization_id,
                "name": payload.name.strip(),
                "prefix": payload.prefix.strip().upper(),
                "default_wait_mins": payload.default_wait_mins,
            }
        )
        .execute()
    )
    return res.data[0]


@router.get("/{queue_id}/tokens", response_model=list[TokenOut])
def list_queue_tokens(
    queue_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """List active and recent tokens for the staff dashboard."""
    supabase = get_supabase()
    require_queue_owner(supabase, queue_id, user.id)

    res = (
        supabase.table("tokens")
        .select("*")
        .eq("queue_id", queue_id)
        .order("token_number", desc=False)
        .limit(100)
        .execute()
    )
    return res.data


@router.post("/{queue_id}/call-next")
def call_next_token(
    queue_id: str,
    background_tasks: BackgroundTasks,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Complete any currently called/serving token and call the next waiting token."""
    supabase = get_supabase()
    require_queue_owner(supabase, queue_id, user.id)
    now_iso = datetime.now(timezone.utc).isoformat()

    supabase.table("tokens").update(
        {"status": TokenStatus.COMPLETED.value, "completed_at": now_iso}
    ).eq("queue_id", queue_id).in_(
        "status", [TokenStatus.CALLED.value, TokenStatus.SERVING.value]
    ).execute()

    next_res = (
        supabase.table("tokens")
        .select("*")
        .eq("queue_id", queue_id)
        .eq("status", TokenStatus.WAITING.value)
        .order("token_number", desc=False)
        .limit(1)
        .execute()
    )
    if not next_res.data:
        return {"called_token": None, "message": "No waiting customers in queue"}

    next_token = next_res.data[0]
    updated = (
        supabase.table("tokens")
        .update({"status": TokenStatus.CALLED.value, "called_at": now_iso})
        .eq("id", next_token["id"])
        .execute()
    )

    background_tasks.add_task(notify_upcoming_customers, queue_id)
    return {"called_token": updated.data[0], "message": "Called next token"}


@router.post("/tokens/{token_id}/status", response_model=TokenOut)
def update_token_status(
    token_id: str,
    background_tasks: BackgroundTasks,
    new_status: TokenStatus = Query(...),
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Transition a specific token (e.g., Skip, Complete, or Recall back to waiting)."""
    supabase = get_supabase()

    tok_res = (
        supabase.table("tokens")
        .select("*, organizations!inner(owner_id)")
        .eq("id", token_id)
        .limit(1)
        .execute()
    )
    if not tok_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Token not found",
        )
    token = tok_res.data[0]
    if token["organizations"]["owner_id"] != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this token",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    updates: dict = {"status": new_status.value}
    if new_status == TokenStatus.CALLED:
        updates["called_at"] = now_iso
    elif new_status == TokenStatus.COMPLETED:
        updates["completed_at"] = now_iso

    updated = (
        supabase.table("tokens")
        .update(updates)
        .eq("id", token_id)
        .execute()
    )

    background_tasks.add_task(notify_upcoming_customers, token["queue_id"])
    return updated.data[0]


@router.patch("/{queue_id}/toggle", response_model=QueueOut)
def toggle_queue_active(
    queue_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Pause or resume customer check-ins for a queue."""
    supabase = get_supabase()
    queue = require_queue_owner(supabase, queue_id, user.id)

    updated = (
        supabase.table("queues")
        .update({"is_active": not queue["is_active"]})
        .eq("id", queue_id)
        .execute()
    )
    return updated.data[0]

@router.get("/{queue_id}/stats")
def get_queue_stats(
    queue_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Return basic queue metrics (served, waiting, skipped, avg service mins)."""
    supabase = get_supabase()
    queue = require_queue_owner(supabase, queue_id, user.id)

    res = (
        supabase.table("tokens")
        .select("status, called_at, completed_at")
        .eq("queue_id", queue_id)
        .execute()
    )
    rows = res.data or []
    completed = [r for r in rows if r["status"] == TokenStatus.COMPLETED.value]
    waiting = [r for r in rows if r["status"] == TokenStatus.WAITING.value]
    skipped = [r for r in rows if r["status"] == TokenStatus.SKIPPED.value]

    avg_mins = calculate_avg_service_minutes(
        completed[-10:], queue["default_wait_mins"]
    )
    return {
        "served_count": len(completed),
        "waiting_count": len(waiting),
        "skipped_count": len(skipped),
        "avg_service_mins": round(avg_mins, 1),
    }