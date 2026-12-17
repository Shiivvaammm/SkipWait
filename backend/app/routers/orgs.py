"""Organization endpoints for multi-tenant onboarding and management."""

from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import AuthenticatedUser, get_current_user
from app.db import get_supabase
from app.models import OrganizationCreate, OrganizationOut

router = APIRouter(prefix="/api/orgs", tags=["organizations"])


@router.post("", response_model=OrganizationOut, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Create a new clinic/shop organization and auto-create its default queue."""
    supabase = get_supabase()

    existing = (
        supabase.table("organizations")
        .select("id")
        .eq("slug", payload.slug)
        .limit(1)
        .execute()
    )
    if existing.data:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This URL slug is already taken. Choose another.",
        )

    org_res = (
        supabase.table("organizations")
        .insert(
            {
                "name": payload.name.strip(),
                "slug": payload.slug.strip().lower(),
                "owner_id": user.id,
                "daily_pin": payload.daily_pin,
            }
        )
        .execute()
    )
    org = org_res.data[0]

    supabase.table("queues").insert(
        {
            "organization_id": org["id"],
            "name": "General Desk",
            "prefix": "A",
            "default_wait_mins": 5,
        }
    ).execute()

    return org


@router.get("/mine", response_model=list[OrganizationOut])
def list_my_organizations(user: AuthenticatedUser = Depends(get_current_user)):
    """Return all organizations owned by the authenticated user."""
    supabase = get_supabase()
    res = (
        supabase.table("organizations")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", desc=False)
        .execute()
    )
    return res.data