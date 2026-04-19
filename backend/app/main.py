import logging
from contextlib import asynccontextmanager

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import engine, async_session
from app.models import Base, Shop, TenantSettings, User
from app.models.tenant_settings import DEFAULT_FEATURES
from app.routes import api_router
from app.services.auth import hash_password
from app.tasks.archive import archive_old_orders

from sqlalchemy import select

logging.basicConfig(level=logging.DEBUG if settings.DEBUG else logging.INFO)
logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def seed_default_data():
    """Create default shop, tenant settings, and admin user on first run."""
    async with async_session() as db:
        result = await db.execute(select(Shop))
        shop = result.scalar_one_or_none()

        if not shop:
            shop = Shop(
                name=settings.SHOP_NAME,
                phone=settings.SHOP_PHONE,
                address=settings.SHOP_ADDRESS,
                steps=settings.shop_steps_list,
            )
            db.add(shop)
            await db.flush()

            # Create tenant settings
            ts = TenantSettings(
                shop_id=shop.id,
                plan="standard",
                features_enabled=DEFAULT_FEATURES,
            )
            db.add(ts)

            # Create admin/owner
            admin = User(
                shop_id=shop.id,
                username=settings.DEFAULT_ADMIN_USERNAME,
                password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
                role="owner",
            )
            db.add(admin)
            await db.commit()
            logger.info("Seeded default shop '%s', tenant settings, and admin user", shop.name)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    await seed_default_data()

    scheduler.add_job(archive_old_orders, "cron", hour=2, minute=0)
    scheduler.start()
    logger.info("AckStatus backend started")

    yield

    # Shutdown
    scheduler.shutdown()
    await engine.dispose()


app = FastAPI(title="AckStatus", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
