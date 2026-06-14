from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from api.routes import claims, health
from config.settings import settings
import structlog

logger = structlog.get_logger()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Handles API server startup and shutdown lifecycle events.
    """
    logger.info("Healthcare Claims API Server starting up", port=settings.api_port)
    yield
    logger.info("Healthcare Claims API Server shutting down")

app = FastAPI(
    title="Healthcare Claims RAG API",
    description="Production-ready API for automated medical document processing and ICD-10 coding recommendations.",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for all routes (important for web apps and cross-origin clients)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(claims.router, prefix="/api/v1")
app.include_router(health.router, prefix="/api/v1")

@app.get("/")
async def root():
    return {
        "app": "Healthcare Claims RAG System",
        "version": "1.0.0",
        "documentation": "/docs"
    }
