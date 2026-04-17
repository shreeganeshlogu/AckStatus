from fastapi import APIRouter

from app.routes.auth import router as auth_router
from app.routes.orders import router as orders_router
from app.routes.shop import router as shop_router
from app.routes.internal import router as internal_router

api_router = APIRouter(prefix="/api")
api_router.include_router(auth_router)
api_router.include_router(orders_router)
api_router.include_router(shop_router)
api_router.include_router(internal_router)
