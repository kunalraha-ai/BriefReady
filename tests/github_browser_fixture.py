"""Offline external transport for the browser suite only; never loaded by the app."""
import json

import httpx

from backend.github_mcp import ENDPOINT, TOOL


def reply(request):
    assert str(request.url) == ENDPOINT
    assert request.headers["X-MCP-Readonly"] == "true"
    assert request.headers["X-MCP-Tools"] == TOOL
    assert request.headers["Authorization"] == "Bearer " + "github_pat_" + "syntheticbrowserfixture"
    rpc = json.loads(request.content)
    if rpc["method"] == "initialize":
        result = {"protocolVersion": "2025-11-25", "capabilities": {"tools": {}},
                  "serverInfo": {"name": "test-only", "version": "1"}}
    elif rpc["method"] == "notifications/initialized":
        return httpx.Response(202)
    else:
        assert rpc["method"] == "tools/call" and rpc["params"]["name"] == TOOL
        args = rpc["params"]["arguments"]
        assert args == {"owner":"fixture", "repo":"studio", "sha":"a"*40, "path":"src/title.ts"}
        path = f"repo://fixture/studio/sha/{args['sha']}/contents/{args['path']}"
        result = {"content": [{"type":"resource", "resource":{"uri":path, "mimeType":"text/plain",
                            "text":"export function revisedProjectTitle() { return 'round3-offline-mcp'; }"}}]}
    return httpx.Response(200, json={"jsonrpc":"2.0", "id":rpc["id"], "result":result})


async def get_test_client():
    async with httpx.AsyncClient(transport=httpx.MockTransport(reply)) as client:
        yield client
