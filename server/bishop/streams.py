"""Long jobs answer as one JSON object per line, with blank lines to stop idle connections from being cut."""
import asyncio
import json
from collections.abc import AsyncIterator, Awaitable, Callable

from fastapi.responses import StreamingResponse

KEEP_ALIVE_SECONDS = 10
_background: set[asyncio.Task] = set()


def in_background(work: Awaitable) -> None:
    """Finishes even if the person has gone, which is when recording what happened matters most."""
    task = asyncio.ensure_future(work)
    _background.add(task)
    task.add_done_callback(_background.discard)


async def settle() -> None:
    if _background:
        await asyncio.wait(set(_background), timeout=10)


Emit = Callable[[dict], None]


def stream(work: Callable[[Emit], Awaitable[None]], stop_when_left: bool = True) -> StreamingResponse:
    """Runs `work`, sending on whatever it emits. If the person leaves, `work` is cancelled so engines aren't kept busy."""

    async def lines() -> AsyncIterator[str]:
        queue: asyncio.Queue[dict | None] = asyncio.Queue()

        async def run():
            try:
                await work(queue.put_nowait)
            finally:
                queue.put_nowait(None)

        task = asyncio.create_task(run())
        _background.add(task)
        task.add_done_callback(_background.discard)
        try:
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), KEEP_ALIVE_SECONDS)
                except TimeoutError:
                    yield "\n"
                    continue
                if event is None:
                    break
                yield json.dumps(event, default=str) + "\n"
        finally:
            if stop_when_left:
                task.cancel()

    return StreamingResponse(lines(), media_type="application/x-ndjson", headers={"X-Accel-Buffering": "no"})
