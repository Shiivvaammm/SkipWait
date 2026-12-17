"""Dynamic wait-time estimation using a rolling average of recent service times."""

from datetime import datetime


def calculate_avg_service_minutes(
    completed_tokens: list[dict],
    default_mins: int = 5,
) -> float:
    """Compute rolling average service duration (in minutes) from completed tokens."""
    durations: list[float] = []

    for token in completed_tokens:
        called_raw = token.get("called_at")
        completed_raw = token.get("completed_at")
        if not called_raw or not completed_raw:
            continue

        called_at = datetime.fromisoformat(called_raw.replace("Z", "+00:00"))
        completed_at = datetime.fromisoformat(completed_raw.replace("Z", "+00:00"))
        mins = (completed_at - called_at).total_seconds() / 60.0

        if 0.5 <= mins <= 120.0:
            durations.append(mins)

    if not durations:
        return float(default_mins)

    return sum(durations) / len(durations)


def estimate_wait_minutes(people_ahead: int, avg_service_mins: float) -> int:
    """Estimate total wait time in minutes for a waiting customer."""
    if people_ahead <= 0:
        return 0
    return max(1, round(people_ahead * avg_service_mins))