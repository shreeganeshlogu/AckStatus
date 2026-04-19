from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import extract, func, select, cast, Date
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.middleware.auth import require_owner
from app.models.order import Order
from app.models.order_status_log import OrderStatusLog
from app.services.feature_flags import require_feature
from app.services.timezone import to_local

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _get_date_range(range_str: str) -> datetime:
    now = datetime.now(timezone.utc)
    if range_str == "today":
        return now.replace(hour=0, minute=0, second=0, microsecond=0)
    elif range_str == "week":
        return now - timedelta(days=7)
    elif range_str == "month":
        return now - timedelta(days=30)
    elif range_str == "quarter":
        return now - timedelta(days=90)
    return now - timedelta(days=30)


@router.get("/orders")
async def orders_analytics(
    range: str = Query("month"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "analytics")
    since = _get_date_range(range)

    result = await db.execute(
        select(
            cast(Order.created_at, Date).label("date"),
            func.count().label("count"),
        )
        .where(Order.shop_id == current_user["shop_id"], Order.created_at >= since)
        .group_by(cast(Order.created_at, Date))
        .order_by(cast(Order.created_at, Date))
    )

    return {"data": [{"date": str(r.date), "count": r.count} for r in result.all()]}


@router.get("/revenue")
async def revenue_analytics(
    range: str = Query("month"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "analytics")
    since = _get_date_range(range)

    result = await db.execute(
        select(
            cast(Order.created_at, Date).label("date"),
            func.sum(Order.total).label("revenue"),
            func.count().label("count"),
        )
        .where(
            Order.shop_id == current_user["shop_id"],
            Order.created_at >= since,
            Order.payment_status == "paid",
        )
        .group_by(cast(Order.created_at, Date))
        .order_by(cast(Order.created_at, Date))
    )

    return {
        "data": [
            {"date": str(r.date), "revenue": float(r.revenue or 0), "count": r.count}
            for r in result.all()
        ]
    }


@router.get("/items")
async def items_analytics(
    range: str = Query("month"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "analytics")
    since = _get_date_range(range)

    result = await db.execute(
        select(Order.items)
        .where(
            Order.shop_id == current_user["shop_id"],
            Order.created_at >= since,
            Order.items.isnot(None),
        )
    )

    item_counts: dict[str, int] = {}
    for (items,) in result.all():
        if items:
            for item in items:
                name = item.get("type", "Unknown")
                item_counts[name] = item_counts.get(name, 0) + item.get("qty", 0)

    sorted_items = sorted(item_counts.items(), key=lambda x: x[1], reverse=True)
    return {"data": [{"item": k, "count": v} for k, v in sorted_items[:15]]}


@router.get("/hours")
async def hours_analytics(
    range: str = Query("month"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "analytics")
    since = _get_date_range(range)

    result = await db.execute(
        select(
            extract("hour", Order.created_at).label("hour"),
            func.count().label("count"),
        )
        .where(Order.shop_id == current_user["shop_id"], Order.created_at >= since)
        .group_by(extract("hour", Order.created_at))
        .order_by(extract("hour", Order.created_at))
    )

    return {"data": [{"hour": int(r.hour), "count": r.count} for r in result.all()]}


@router.get("/agents")
async def agents_analytics(
    range: str = Query("month"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "analytics")
    since = _get_date_range(range)

    from app.models.user import User

    result = await db.execute(
        select(
            Order.created_by,
            func.count().label("count"),
        )
        .where(
            Order.shop_id == current_user["shop_id"],
            Order.created_at >= since,
            Order.created_by.isnot(None),
        )
        .group_by(Order.created_by)
    )

    agent_data = []
    for r in result.all():
        user_result = await db.execute(select(User).where(User.id == r.created_by))
        user = user_result.scalar_one_or_none()
        agent_data.append({
            "agent": user.username if user else "Unknown",
            "orders": r.count,
        })

    return {"data": sorted(agent_data, key=lambda x: x["orders"], reverse=True)}
