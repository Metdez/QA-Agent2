import logging
from typing import Callable, ParamSpec, TypeVar

from config import settings
from joblib.memory import Memory

memory = Memory("~/Desktop/document-processing-cache")

# Type variables for preserving function signatures
P = ParamSpec("P")
R = TypeVar("R")

logger = logging.getLogger(__name__)


def cache(func: Callable[P, R]) -> Callable[P, R]:
    """Memoizes the function to disk, if config.cache is True."""
    if settings.cache:
        logger.info(f"Caching function {func.__name__}")
        return memory.cache(func)
    return func
