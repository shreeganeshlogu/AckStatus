from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db, async_session
from app.middleware.auth import require_owner
from app.models.broadcast import Broadcast
from app.models.customer import Customer
from app.schemas.broadcast import BroadcastCreate, BroadcastListResponse, BroadcastResponse
from app.services.feature_flags import require_feature
from app.services.messenger_client import messenger_client
from app.services.timezone import to_local

router = APIRouter(prefix="/broadcasts", tags=["broadcasts"])


async def _send_broadcast_background(broadcast_id: str, shop_id: str):
    """Background task to send broadcast messages."""
    import asyncio

    async with async_session() as db:
        result = await db.execute(select(Broadcast).where(Broadcast.id == broadcast_id))
        broadcast = result.scalar_one_or_none()
        if not broadcast:
            return

        broadcast.status = "sending"
        await db.commit()

        # Build audience query
        days = broadcast.audience_filter.get("days_since_last_order", 30)
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)

        cust_result = await db.execute(
            select(Customer).where(
                Customer.shop_id == shop_id,
                Customer.last_order_at >= cutoff,
                Customer.telegram_chat_id.isnot(None),
            )
        )
        customers = cust_result.scalars().all()

        broadcast.total_recipients = len(customers)
        await db.commit()

        sent = 0
        failed = 0
        for customer in customers:
            try:
                success = await messenger_client.send_message(
                    customer.telegram_chat_id,
                    broadcast.message,
                    channel="telegram",
                )
                if success:
                    sent += 1
                else:
                    failed += 1
            except Exception:
                failed += 1

            # Rate limit: 1 second between messages
            await asyncio.sleep(1)

        broadcast.sent_count = sent
        broadcast.failed_count = failed
        broadcast.status = "completed"
        await db.commit()


@router.post("", status_code=201)
async def create_broadcast(
    body: BroadcastCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "broadcasts")

    broadcast = Broadcast(
        shop_id=current_user["shop_id"],
        message=body.message,
        audience_filter=body.audience,
        created_by=current_user["sub"],
    )
    db.add(broadcast)
    await db.commit()
    await db.refresh(broadcast)

    # Send in background
    background_tasks.add_task(
        _send_broadcast_background,
        str(broadcast.id),
        current_user["shop_id"],
    )

    return BroadcastResponse(
        id=str(broadcast.id),
        message=broadcast.message,
        audience_filter=broadcast.audience_filter,
        total_recipients=0,
        sent_count=0,
        failed_count=0,
        status="pending",
        created_at=to_local(broadcast.created_at),
    )


@router.get("")
async def list_broadcasts(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "broadcasts")

    query = select(Broadcast).where(Broadcast.shop_id == current_user["shop_id"])
    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    query = query.order_by(Broadcast.created_at.desc())
    query = query.offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    broadcasts = result.scalars().all()

    items = [
        BroadcastResponse(
            id=str(b.id),
            message=b.message,
            audience_filter=b.audience_filter,
            total_recipients=b.total_recipients,
            sent_count=b.sent_count,
            failed_count=b.failed_count,
            status=b.status,
            created_at=to_local(b.created_at),
        )
        for b in broadcasts
    ]

    return BroadcastListResponse(items=items, total=total)


@router.get("/{broadcast_id}")
async def get_broadcast(
    broadcast_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    result = await db.execute(
        select(Broadcast).where(
            Broadcast.id == broadcast_id,
            Broadcast.shop_id == current_user["shop_id"],
        )
    )
    broadcast = result.scalar_one_or_none()
    if not broadcast:
        raise HTTPException(status_code=404, detail="Broadcast not found")

    return BroadcastResponse(
        id=str(broadcast.id),
        message=broadcast.message,
        audience_filter=broadcast.audience_filter,
        total_recipients=broadcast.total_recipients,
        sent_count=broadcast.sent_count,
        failed_count=broadcast.failed_count,
        status=broadcast.status,
        created_at=to_local(broadcast.created_at),
    )
