"""QueueZero FastAPI application entrypoint."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.routers import orgs, public, queues

settings = get_settings()

app = FastAPI(
    title="QueueZero API",
    description="Multi-tenant live QR queue & appointment tracker backend",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(orgs.router)
app.include_router(queues.router)
app.include_router(public.router)


@app.get("/health")
def health_check():
    """Lightweight health check endpoint for uptime monitoring."""
    return {"status": "ok", "service": "queuezero-api"}