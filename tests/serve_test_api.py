"""Start a disposable rules-only FastAPI instance for the browser suite."""

import os
import socket

import uvicorn


if __name__ == "__main__":
    os.environ["BRIEFREADY_LLM_PROVIDER"] = "rules"
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        print(listener.getsockname()[1], flush=True)
        server = uvicorn.Server(uvicorn.Config("api.ai:app", log_level="error"))
        server.run(sockets=[listener])
