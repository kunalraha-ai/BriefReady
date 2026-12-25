"""One-shot scan of explicit source files through GitHub's official remote MCP server.

The client cannot choose an endpoint, method or tool. There is no service credential.
This module neither logs nor persists tokens, files or results.
"""
import asyncio
import json
import re
from collections import Counter
from pathlib import PurePosixPath

import httpx
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from starlette.requests import ClientDisconnect

router = APIRouter()
ENDPOINT = "https://api.githubcopilot.com/mcp/"
TOOL = "get_file_contents"
PROTOCOLS = ("2025-11-25", "2025-06-18", "2025-03-26")
MAX_PATHS = 8
MAX_FILE_BYTES = 64 * 1024
MAX_RPC_BYTES = 256 * 1024
MAX_LINES = 600
MAX_CHARS = 48_000
PATH_EXTS = set("py js jsx ts tsx mjs cjs mts cts go rs java kt kts cs c h cpp hpp rb swift php scala vue svelte html css scss sql sh".split())
BLOCKED = {"node_modules", "vendor", "dist", "build", "coverage", "secrets", "credentials", "private", "__pycache__"}
SECRETS = re.compile(r"(?i)(?:-----BEGIN [^-]*(?:PRIVATE KEY|CERTIFICATE)|github_pat_|gh[pousr]_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9_-]{16,}|AKIA[A-Z0-9]{16}|(?:password|api[_-]?key|client[_-]?secret|private[_-]?key|access[_-]?token|secret)\s*[:=]\s*['\"][^'\"]{5,}|://[^/\s:]+:[^/\s@]+@)")
REQUEST_BUDGET = asyncio.Semaphore(8)


class ScanError(Exception):
    def __init__(self, status: int, message: str):
        self.status, self.message = status, message


class OmitFile(Exception):
    pass


def _safe_path(path):
    if not isinstance(path, str) or not 0 < len(path) <= 220:
        return False
    parts = path.split("/")
    return (len(parts) <= 20 and all(re.fullmatch(r"[a-zA-Z0-9_@-][a-zA-Z0-9._@-]*", p)
                                     and p.lower() not in BLOCKED for p in parts)
            and PurePosixPath(path).suffix[1:].lower() in PATH_EXTS
            and not re.search(r"(?:^|[./_-])(?:credentials?|secrets?|tokens?|private[-_]?keys?|id_(?:rsa|ed25519))(?:[./_-]|$)", path, re.I))


def _validate(data):
    if not isinstance(data, dict) or set(data) != {"repository", "sha", "paths"}:
        raise ScanError(422, "Specify only a repository, commit SHA and source file paths.")
    repo, sha, paths = data["repository"], data["sha"], data["paths"]
    if not isinstance(repo, str) or not re.fullmatch(r"[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?/[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}", repo):
        raise ScanError(422, "Use one GitHub repository in owner/repo format.")
    if not isinstance(sha, str) or not re.fullmatch("[a-fA-F0-9]{40}", sha):
        raise ScanError(422, "Choose an immutable, full 40-character commit SHA.")
    if not isinstance(paths, list) or not 1 <= len(paths) <= MAX_PATHS or not all(_safe_path(p) for p in paths) or len(set(paths)) != len(paths):
        raise ScanError(422, "Choose 1–8 distinct source files; directories, hidden files, credentials and unsupported file types are excluded.")
    return repo, sha.lower(), paths


async def get_http_client():
    # Honors no HTTP proxy or host supplied by the browser. Never follows a redirect with a PAT.
    async with httpx.AsyncClient(follow_redirects=False, trust_env=False, timeout=5) as client:
        yield client


def _message(data, message_id):
    if not isinstance(data, dict) or data.get("jsonrpc") != "2.0" or data.get("id") != message_id:
        return None
    if "error" in data or not isinstance(data.get("result"), dict):
        raise ScanError(502, "GitHub MCP could not complete this read.")
    return data["result"]


class GitHubReader:
    def __init__(self, client, auth):
        self.client = client
        self.headers = {"Authorization": auth, "X-MCP-Readonly": "true", "X-MCP-Tools": TOOL,
                        "Accept": "application/json, text/event-stream", "Accept-Encoding": "identity"}

    async def call(self, method, params, message_id=None):
        payload = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            payload["params"] = params
        if message_id is not None:
            payload["id"] = message_id
        async with self.client.stream("POST", ENDPOINT, headers=self.headers, json=payload) as resp:
            if resp.status_code in (401, 403):
                raise ScanError(resp.status_code, "GitHub denied access. Check the token, its expiry and the selected repository.")
            if resp.status_code == 429:
                raise ScanError(429, "GitHub rate-limited this read. Try again later.")
            if resp.status_code not in (200, 202) or (message_id is not None and resp.status_code != 200):
                raise ScanError(502, "GitHub MCP is unavailable or declined this request.")
            if method == "initialize" and resp.headers.get("mcp-session-id"):
                sid = resp.headers["mcp-session-id"]
                if not re.fullmatch(r"[!-~]{1,256}", sid):
                    raise ScanError(502, "Invalid GitHub MCP session.")
                self.headers["Mcp-Session-Id"] = sid
            if message_id is None:
                return None
            mime = resp.headers.get("content-type", "").split(";")[0].strip().lower()
            if mime not in ("application/json", "text/event-stream"):
                raise ScanError(502, "GitHub returned an unexpected message format.")
            body, seen = bytearray(), 0
            async for chunk in resp.aiter_bytes(chunk_size=8192 if mime == "application/json" else None):
                seen += len(chunk)
                if seen > MAX_RPC_BYTES:
                    if method == "tools/call":
                        raise OmitFile("oversized response")
                    raise ScanError(502, "Oversized GitHub MCP response.")
                body.extend(chunk)
                if mime == "text/event-stream":
                    while (boundary := re.search(rb"\r?\n\r?\n", body)):
                        frame = bytes(body[:boundary.start()])
                        del body[:boundary.end()]
                        packet = b"\n".join(line[5:].lstrip(b" ") for line in frame.splitlines() if line.startswith(b"data:"))
                        if packet:
                            msg = _message(json.loads(packet), message_id)
                            if msg is not None:
                                return msg
            if mime == "application/json":
                msg = _message(json.loads(body), message_id)
                if msg is not None:
                    return msg
            raise ScanError(502, "GitHub MCP did not return the requested result.")

    async def begin(self):
        init = await self.call("initialize", {"protocolVersion": PROTOCOLS[0], "capabilities": {},
                                             "clientInfo": {"name": "briefready-readonly", "version": "1.0"}}, 1)
        if init.get("protocolVersion") not in PROTOCOLS or not isinstance(init.get("capabilities", {}).get("tools"), dict):
            raise ScanError(502, "GitHub did not negotiate a supported MCP tools protocol.")
        self.headers["MCP-Protocol-Version"] = init["protocolVersion"]
        await self.call("notifications/initialized", None)

    async def read(self, repo, sha, path, req_id):
        owner, name = repo.split("/")
        result = await self.call("tools/call", {"name": TOOL, "arguments": {"owner": owner, "repo": name,
                                    "sha": sha, "path": path}}, req_id)
        items = result.get("content")
        if result.get("isError") or not isinstance(items, list):
            raise OmitFile("missing or inaccessible")
        # Do not follow fuzzy matches, links, symlink targets or download URLs from the tool.
        status = "\n".join(x.get("text", "") for x in items if isinstance(x, dict) and x.get("type") == "text" and isinstance(x.get("text"), str))
        if re.search(r"symlink|dereferenced target|fallback|default branch.*used", status, re.I):
            raise OmitFile("indirect file")
        resources = [x.get("resource") for x in items if isinstance(x, dict) and x.get("type") == "resource"]
        if len(resources) != 1 or not isinstance(resources[0], dict):
            raise OmitFile("no verifiable embedded source file (try a ZIP instead)")
        res = resources[0]
        if res.get("uri") != f"repo://{repo}/sha/{sha}/contents/{path}":
            raise OmitFile("resource identity mismatch")
        content = res.get("text")
        if not isinstance(content, str) or "\x00" in content or "blob" in res:
            raise OmitFile("not a text file")
        if len(content.encode("utf-8")) > MAX_FILE_BYTES:
            raise OmitFile("oversized file")
        if SECRETS.search(content):
            raise OmitFile("possible credential")
        return content

    async def end(self):
        if "Mcp-Session-Id" in self.headers:
            try:
                async with asyncio.timeout(1):
                    async with self.client.stream("DELETE", ENDPOINT, headers=self.headers):
                        pass
            except (httpx.HTTPError, TimeoutError):
                pass


def _reply(body, status=200):
    return JSONResponse(body, status_code=status, headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})


@router.post("/api/github_scan")
async def github_scan(request: Request, client: httpx.AsyncClient = Depends(get_http_client)):
    """Bounded same-origin endpoint; never accepts arbitrary GitHub operations or URLs."""
    try:
        origin = request.headers.get("origin")
        if request.url.scheme != "https" and request.url.hostname not in ("localhost", "127.0.0.1", "::1"):
            raise ScanError(403, "Use HTTPS or local loopback for repository scans.")
        if request.headers.get("sec-fetch-site") == "cross-site" or (origin and origin != f"{request.url.scheme}://{request.url.netloc}"):
            raise ScanError(403, "Open this tool directly on BriefReady.")
        auth = request.headers.get("authorization", "")
        if not re.fullmatch(r"Bearer github_pat_[a-zA-Z0-9_]{16,244}", auth):
            raise ScanError(401, "A one-time fine-grained GitHub token is required.")
        if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
            raise ScanError(415, "Use a JSON request.")
        body = bytearray()
        async for chunk in request.stream():
            if len(chunk) + len(body) > 4096:
                raise ScanError(413, "Request too large.")
            body.extend(chunk)
        try:
            selected, sha, paths = _validate(json.loads(body))
        except (ValueError, RecursionError):
            raise ScanError(422, "Invalid scan request.") from None
        if REQUEST_BUDGET.locked():
            raise ScanError(429, "Scans are busy. Try again shortly.")
        evidence, skipped = [], Counter()
        read, chars, truncated = 0, 0, False
        async with REQUEST_BUDGET:
            reader = GitHubReader(client, auth)
            try:
                async with asyncio.timeout(22):
                    await reader.begin()
                    for i, path in enumerate(paths):
                        try:
                            lines = (await reader.read(selected, sha, path, i + 2)).splitlines()
                        except OmitFile as err:
                            skipped[str(err)] += 1
                            continue
                        read += 1
                        for number, line in enumerate(lines, 1):
                            if not line.strip():
                                continue
                            if len(evidence) >= MAX_LINES or chars >= MAX_CHARS:
                                truncated = True
                                break
                            snippet = line.strip()[:min(200, MAX_CHARS - chars)]
                            truncated |= len(snippet) < len(line.strip())
                            evidence.append({"path": path, "line": number, "text": snippet})
                            chars += len(snippet)
                        if len(evidence) >= MAX_LINES or chars >= MAX_CHARS:
                            if i+1 < len(paths):
                                skipped["evidence budget reached"] += len(paths)-i-1
                                truncated = True
                            break
            finally:
                await reader.end()
        limits = ["Only the selected files at this commit were read; this is not a full repository scan."]
        if skipped:
            limits.append("Skipped: " + ", ".join(f"{count} {reason}" for reason, count in sorted(skipped.items())) + ".")
        if truncated:
            limits.append("Some evidence was shortened to fit the scan budget.")
        return _reply({"evidence": evidence, "summary": {"source": "github", "label": f"{selected}@{sha[:8]}",
                       "filesScanned": read, "filesSkipped": sum(skipped.values()), "truncated": truncated,
                       "limitations": limits}})
    except ScanError as exc:
        return _reply({"error": exc.message}, exc.status)
    except ClientDisconnect:
        return _reply({"error": "The request was cancelled."}, 499)
    except (TimeoutError, httpx.TimeoutException):
        return _reply({"error": "GitHub timed out. Retry with fewer or smaller files."}, 504)
    except (httpx.HTTPError, ValueError, UnicodeError, AttributeError, RecursionError):
        return _reply({"error": "GitHub MCP returned an unreadable response. No result was imported."}, 502)
