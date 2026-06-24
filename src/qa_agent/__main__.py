import os

import uvicorn


def main() -> None:
    # Bind 0.0.0.0 + $PORT so it works in a container (Railway injects PORT); falls back to 8000 locally.
    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("qa_agent.server.app:app", host="0.0.0.0", port=port, reload=False, timeout_graceful_shutdown=30)


if __name__ == "__main__":
    main()
