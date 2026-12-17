"""Pydantic request and response schemas for QueueZero."""

from datetime import datetime
from enum import Enum
from pydantic import BaseModel, EmailStr, Field


class TokenStatus(str, Enum):
    """Lifecycle states for a customer queue token."""

    WAITING = "waiting"
    CALLED = "called"
    SERVING = "serving"
    COMPLETED = "completed"
    SKIPPED = "skipped"
    CANCELLED = "cancelled"


class OrganizationCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    slug: str = Field(..., min_length=2, max_length=60, pattern=r"^[a-z0-9-]+$")
    daily_pin: str | None = Field(default=None, min_length=4, max_length=6)


class OrganizationOut(BaseModel):
    id: str
    name: str
    slug: str
    owner_id: str
    daily_pin: str | None = None
    created_at: datetime


class QueueCreate(BaseModel):
    organization_id: str
    name: str = Field(..., min_length=1, max_length=80)
    prefix: str = Field(default="A", min_length=1, max_length=4)
    default_wait_mins: int = Field(default=5, ge=1, le=120)


class QueueOut(BaseModel):
    id: str
    organization_id: str
    name: str
    prefix: str
    is_active: bool
    default_wait_mins: int
    last_number: int
    created_at: datetime


class TokenJoinRequest(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=80)
    customer_email: EmailStr | None = None
    pin: str | None = None


class TokenOut(BaseModel):
    id: str
    organization_id: str
    queue_id: str
    token_number: int
    display_code: str
    customer_name: str
    customer_email: str | None = None
    status: TokenStatus
    created_at: datetime
    called_at: datetime | None = None
    completed_at: datetime | None = None


class TokenStatusView(BaseModel):
    """Customer-facing live tracker payload (omits private emails of others)."""

    token_id: str
    display_code: str
    status: TokenStatus
    people_ahead: int
    estimated_wait_mins: int
    now_serving: str | None = None