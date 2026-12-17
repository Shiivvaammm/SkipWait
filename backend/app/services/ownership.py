"""Shared multi-tenant ownership verification helpers."""

from fastapi import HTTPException, status
from supabase import Client


def require_org_owner(supabase: Client, org_id: str, user_id: str) -> dict:
    """Fetch an organization and ensure the caller is its owner."""
    res = (
        supabase.table("organizations")
        .select("*")
        .eq("id", org_id)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found",
        )
    org = res.data[0]
    if org["owner_id"] != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this organization",
        )
    return org


def require_queue_owner(supabase: Client, queue_id: str, user_id: str) -> dict:
    """Fetch a queue and ensure the caller owns its parent organization."""
    res = (
        supabase.table("queues")
        .select("*, organizations!inner(owner_id)")
        .eq("id", queue_id)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Queue not found",
        )
    queue = res.data[0]
    if queue["organizations"]["owner_id"] != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this queue",
        )
    return queue