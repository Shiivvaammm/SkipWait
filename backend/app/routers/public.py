"""Public customer-facing QR endpoints (no login required)."""

from fastapi import APIRouter, HTTPException, Query, Request, status
from app.db import get_supabase
from app.models import TokenJoinRequest, TokenStatus, TokenStatusView
from app.services.eta import calculate_avg_service_minutes, estimate_wait_minutes
from app.services.rate_limit import enforce_rate_limit

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/q/{slug}")
def get_public_org_info(slug: str):
    """Return clinic/shop info and active queues for the QR check-in page."""
    supabase = get_supabase()
    org_res = (
        supabase.table("organizations")
        .select("id, name, slug, daily_pin")
        .eq("slug", slug.strip().lower())
        .limit(1)
        .execute()
    )
    if not org_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )
    org = org_res.data[0]

    queues_res = (
        supabase.table("queues")
        .select("id, name, prefix, is_active, default_wait_mins")
        .eq("organization_id", org["id"])
        .order("created_at", desc=False)
        .execute()
    )

    return {
        "organization": {
            "id": org["id"],
            "name": org["name"],
            "slug": org["slug"],
            "requires_pin": bool(org.get("daily_pin")),
        },
        "queues": queues_res.data,
    }


@router.post("/q/{slug}/join", status_code=status.HTTP_201_CREATED)
def join_queue(
    slug: str,
    payload: TokenJoinRequest,
    request: Request,
    queue_id: str | None = Query(default=None),
):
    """Issue a new queue token atomically when a customer scans the QR code."""
    client_ip = request.client.host if request.client else "unknown"
    enforce_rate_limit(client_ip)

    supabase = get_supabase()

    org_res = (
        supabase.table("organizations")
        .select("id, daily_pin")
        .eq("slug", slug.strip().lower())
        .limit(1)
        .execute()
    )
    if not org_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )
    org = org_res.data[0]

    if org.get("daily_pin") and payload.pin != org["daily_pin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid reception PIN",
        )

    target_queue_id = queue_id
    if not target_queue_id:
        q_res = (
            supabase.table("queues")
            .select("id")
            .eq("organization_id", org["id"])
            .eq("is_active", True)
            .order("created_at", desc=False)
            .limit(1)
            .execute()
        )
        if not q_res.data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No active queue available right now",
            )
        target_queue_id = q_res.data[0]["id"]

    try:
        rpc_res = supabase.rpc(
            "issue_next_token",
            {
                "p_queue_id": target_queue_id,
                "p_customer_name": payload.customer_name,
                "p_customer_email": payload.customer_email,
            },
        ).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return rpc_res.data


@router.get("/tokens/{token_id}", response_model=TokenStatusView)
def get_token_live_status(token_id: str):
    """Return live position, people ahead, and ETA for a customer's token."""
    supabase = get_supabase()

    tok_res = (
        supabase.table("tokens")
        .select("*")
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
    queue_id = token["queue_id"]

    ahead_res = (
        supabase.table("tokens")
        .select("id", count="exact")
        .eq("queue_id", queue_id)
        .eq("status", TokenStatus.WAITING.value)
        .lt("token_number", token["token_number"])
        .execute()
    )
    people_ahead = ahead_res.count or 0

    serving_res = (
        supabase.table("tokens")
        .select("display_code")
        .eq("queue_id", queue_id)
        .in_("status", [TokenStatus.CALLED.value, TokenStatus.SERVING.value])
        .order("called_at", desc=True)
        .limit(1)
        .execute()
    )
    now_serving = serving_res.data[0]["display_code"] if serving_res.data else None

    q_res = (
        supabase.table("queues")
        .select("default_wait_mins")
        .eq("id", queue_id)
        .limit(1)
        .execute()
    )
    default_mins = q_res.data[0]["default_wait_mins"] if q_res.data else 5

    completed_res = (
        supabase.table("tokens")
        .select("called_at, completed_at")
        .eq("queue_id", queue_id)
        .eq("status", TokenStatus.COMPLETED.value)
        .order("completed_at", desc=True)
        .limit(10)
        .execute()
    )
    avg_mins = calculate_avg_service_minutes(completed_res.data, default_mins)

    eta = (
        estimate_wait_minutes(people_ahead, avg_mins)
        if token["status"] == TokenStatus.WAITING.value
        else 0
    )

    return TokenStatusView(
        token_id=token["id"],
        display_code=token["display_code"],
        status=token["status"],
        people_ahead=people_ahead,
        estimated_wait_mins=eta,
        now_serving=now_serving,
    )