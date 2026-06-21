import asyncio
import functools
import logging
import time
from collections.abc import Callable
from typing import ParamSpec, TypeVar

logger = logging.getLogger(__name__)

P = ParamSpec("P")
R = TypeVar("R")


def timed(func: Callable[P, R]) -> Callable[P, R]:
    """Decorator to log execution time of sync or async functions."""

    if asyncio.iscoroutinefunction(func):

        @functools.wraps(func)
        async def async_wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
            start_time = time.perf_counter()
            try:
                result = await func(*args, **kwargs)  # type: ignore[misc]
                logger.info(
                    "Function '%s' executed in %.4f seconds",
                    func.__name__,
                    time.perf_counter() - start_time,
                )
                return result
            except Exception as e:
                logger.error(
                    "Function '%s' failed after %.4f seconds: %s",
                    func.__name__,
                    time.perf_counter() - start_time,
                    e,
                )
                raise

        return async_wrapper  # type: ignore[return-value]

    @functools.wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        start_time = time.perf_counter()
        try:
            result = func(*args, **kwargs)
            logger.info(
                "Function '%s' executed in %.4f seconds",
                func.__name__,
                time.perf_counter() - start_time,
            )
            return result
        except Exception as e:
            logger.error(
                "Function '%s' failed after %.4f seconds: %s",
                func.__name__,
                time.perf_counter() - start_time,
                e,
            )
            raise

    return wrapper
