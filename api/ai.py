"""ASGI entry point for the /api/ai Vercel Function and local Uvicorn."""

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.exceptions import HTTPException
from starlette.requests import ClientDisconnect

from backend.github_mcp import router as github_scan_router
from backend.gnani import GnaniConfig
from backend.intelligence import match
from backend.projects import InvalidBrief, create_project
from backend.schemas import CreateRequest, ai_request

MAX_BODY = 1024 * 1024
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(github_scan_router)


def reply(body: dict, status: int = 200) -> JSONResponse:
    return JSONResponse(
        body,
        status,
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


@app.exception_handler(HTTPException)
async def handle_http_error(request: Request, error: HTTPException):
    if error.status_code == 405 and request.url.path == "/api/ai":
        response = reply({"error": "Use POST."}, 405)
        response.headers["Allow"] = "POST"
        return response
    return await http_exception_handler(request, error)


@app.exception_handler(Exception)
async def handle_server_error(_request: Request, _error: Exception):
    return reply({"error": "Could not complete analysis. Try again."}, 500)


@app.post("/api/ai")
async def analyze(request: Request) -> JSONResponse:
    origin = request.headers.get("origin")
    if request.headers.get("sec-fetch-site") == "cross-site" or (
        origin and origin != f"{request.url.scheme}://{request.url.netloc}"
    ):
        return reply({"error": "Open BriefReady directly."}, 403)
    mime_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if mime_type != "application/json":
        return reply({"error": "Use a JSON request body."}, 415)
    try:
        body = bytearray()
        async for chunk in request.stream():
            if len(body) + len(chunk) > MAX_BODY:
                return reply({"error": "The request is too large."}, 413)
            body.extend(chunk)
        data = ai_request.validate_json(body)
        config = GnaniConfig.from_environment()
        if isinstance(data, CreateRequest):
            return reply({"project": await create_project(data.brief, config)}, 201)
        result = await match(data.text, data.questions, config)
        return reply(result.model_dump())
    except ClientDisconnect:
        return reply({"error": "The request was cancelled."}, 499)
    except InvalidBrief as error:
        return reply({"error": str(error)}, 422)
    except ValidationError:
        return reply({"error": "Check the required fields and their values."}, 422)
