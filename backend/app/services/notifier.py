"""Background email notifications when a customer is <= 2 turns away."""

from datetime import datetime, timezone
from email.message import EmailMessage
import logging
import smtplib

from app.config import get_settings
from app.db import get_supabase
from app.models import TokenStatus

logger = logging.getLogger(__name__)


def send_turn_soon_email(
    to_email: str,
    customer_name: str,
    org_name: str,
    display_code: str,
    turns_away: int,
) -> bool:
    """Send a free SMTP email alert. Returns True if sent, False if skipped/failed."""
    settings = get_settings()
    if not settings.smtp_user or not settings.smtp_password:
        logger.info("SMTP not configured; skipping email to %s", to_email)
        return False

    msg = EmailMessage()
    msg["Subject"] = f"[{org_name}] Your turn is coming up! (Token {display_code})"
    msg["From"] = f"{settings.smtp_from_name} <{settings.smtp_user}>"
    msg["To"] = to_email

    turn_text = (
        "next in line (1 turn away)"
        if turns_away == 1
        else f"{turns_away} turns away"
    )
    msg.set_content(
        f"Hi {customer_name},\n\n"
        f"Your token {display_code} at {org_name} is now {turn_text}.\n"
        f"Please head toward the waiting area so you don't miss your turn.\n\n"
        f"— SkipWait"
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls()
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send email to %s: %s", to_email, exc)
        return False


def notify_upcoming_customers(queue_id: str) -> None:
    """Notify waiting customers who are 1 or 2 turns away (deduplicated via notified_at)."""
    supabase = get_supabase()

    q_res = (
        supabase.table("queues")
        .select("id, organizations!inner(name)")
        .eq("id", queue_id)
        .limit(1)
        .execute()
    )
    if not q_res.data:
        return
    org_name = q_res.data[0]["organizations"]["name"]

    waiting_res = (
        supabase.table("tokens")
        .select("id, display_code, customer_name, customer_email, notified_at")
        .eq("queue_id", queue_id)
        .eq("status", TokenStatus.WAITING.value)
        .order("token_number", desc=False)
        .limit(2)
        .execute()
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    for idx, token in enumerate(waiting_res.data):
        email = token.get("customer_email")
        if not email or token.get("notified_at") is not None:
            continue

        turns_away = idx + 1
        sent = send_turn_soon_email(
            to_email=email,
            customer_name=token["customer_name"],
            org_name=org_name,
            display_code=token["display_code"],
            turns_away=turns_away,
        )
        if sent:
            supabase.table("tokens").update({"notified_at": now_iso}).eq(
                "id", token["id"]
            ).execute()