"""Vercel entry point; local development registers this same router on api.ai."""
from fastapi import FastAPI

from backend.github_mcp import router

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(router)
