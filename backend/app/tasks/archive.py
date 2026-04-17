import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update

from app.config import settings
from app.db import async_session
from app.models.order import Order

logger = logging.getLogger(__name__)


async def archive_old_orders():
    """Archive orders older than AUTO_ARCHIVE_DAYS."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=settings.AUTO_ARCHIVE_DAYS)

    async with async_session() as db:
        result = await db.execute(
            update(Order)
            .where(
                Order.status.in_(["active", "completed"]),
                Order.created_at < cutoff,
            )
            .values(status="archived", archived_at=datetime.now(timezone.utc))
            .returning(Order.id)
        )
        archived = result.fetchall()
        await db.commit()

    if archived:
        logger.info("Archived %d old orders", len(archived))
