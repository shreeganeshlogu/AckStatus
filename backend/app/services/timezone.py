from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from app.config import settings

_tz = ZoneInfo(settings.TIMEZONE)


def to_local(dt: datetime | None) -> datetime | None:
    """Convert a UTC datetime to the shop's local timezone."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(_tz)


def format_local(dt: datetime | None, fmt: str = "%d %b %Y, %I:%M %p") -> str | None:
    """Convert a UTC datetime to a formatted local time string."""
    local = to_local(dt)
    if local is None:
        return None
    return local.strftime(fmt)


def now_local() -> datetime:
    """Get current time in shop's timezone."""
    return datetime.now(_tz)
