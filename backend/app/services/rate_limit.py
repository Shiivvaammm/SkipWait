"""Lightweight in-memory IP rate limiter for public QR check-in."""

from collections import defaultdict, deque
import time
from fastapi import HTTPException, status

_REQUEST_LOG: dict[str, deque[float]] = defaultdict(deque)


def enforce_rate_limit(
    client_ip: str,
    max_requests: int = 10,
    window_seconds: int = 600,
) -> None:
    """Allow at most `max_requests` per IP within `window_seconds`."""
    now = time.monotonic()
    bucket = _REQUEST_LOG[client_ip]

    while bucket and (now - bucket[0]) > window_seconds:
        bucket.popleft()

    if len(bucket) >= max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many check-ins from this device. Please wait a few minutes.",
        )

    bucket.append(now)