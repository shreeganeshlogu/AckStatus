from fastapi import APIRouter

from app.routes.auth import router as auth_router
from app.routes.orders import router as orders_router
from app.routes.shop import router as shop_router
from app.routes.internal import router as internal_router
from app.routes.customers import router as customers_router
from app.routes.agents import router as agents_router
from app.routes.analytics import router as analytics_router
from app.routes.broadcasts import router as broadcasts_router
from app.routes.receipts import router as receipts_router
from app.routes.superadmin import router as superadmin_router

api_router = APIRouter(prefix="/api")
api_router.include_router(auth_router)
api_router.include_router(orders_router)
api_router.include_router(shop_router)
api_router.include_router(internal_router)
api_router.include_router(customers_router)
api_router.include_router(agents_router)
api_router.include_router(analytics_router)
api_router.include_router(broadcasts_router)
api_router.include_router(receipts_router)
api_router.include_router(superadmin_router)
