"""Effective retrieval and output depth for agentic chat."""

from __future__ import annotations

from typing import Literal

from chat.desired_output import DesiredOutput

OutputDepth = Literal["brief", "standard", "expansive"]
SearchDepth = Literal["standard", "deep"]

# Absolute cap on parallel sub-queries after purifier (latency guard).
SUB_QUERY_HARD_CAP = 9


def scaled_top_k_for_search_depth(
    baseline_combined: int,
    depth: SearchDepth,
) -> int:
    if depth == "standard":
        return baseline_combined

    return min(100, int(baseline_combined * 1.6))


def boost_top_k_deep(top_k_combined: int) -> int:
    return min(120, max(top_k_combined, 90))


def purifier_sub_query_bounds(depth: SearchDepth) -> tuple[int, int]:
    if depth == "standard":
        return (1, 5)

    return (5, SUB_QUERY_HARD_CAP)


def draft_max_tokens_for_search_depth(depth: SearchDepth) -> int:
    if depth == "deep":
        return 512

    return 256


def clamp_sub_queries(
    sub_queries: list[str],
    max_n: int,
    fallback: str,
) -> list[str]:
    cleaned = [q.strip() for q in sub_queries if q.strip()]

    if not cleaned:
        return [fallback]

    return cleaned[: min(max_n, SUB_QUERY_HARD_CAP)]


def synthesis_max_tokens_and_length_clause(
    output_depth: OutputDepth,
    desired: DesiredOutput,
) -> tuple[int, str]:
    if output_depth == "brief":
        max_tokens = 1024
        clause = (
            "Keep your total response to roughly 600 tokens or fewer unless "
            "the user clearly needs a bit more room for citations or a compact table."
        )
    elif output_depth == "standard":
        max_tokens = 2048
        clause = (
            "Keep your total response to roughly 1500 tokens or fewer unless "
            "the question clearly needs more for structure and citations."
        )
    else:
        max_tokens = 4096
        clause = (
            "You may write a thorough, well-organized answer. Stay within roughly "
            "3500 tokens unless the user asked for exceptional detail across many sections."
        )

    if desired in ("table", "graph"):
        max_tokens = max(max_tokens, 2048)
    elif desired == "summary" and output_depth != "expansive":
        max_tokens = min(max_tokens, 1536)

    return max_tokens, clause


def direct_max_tokens_and_length_clause(
    output_depth: OutputDepth,
    desired: DesiredOutput,
) -> tuple[int, str]:
    """max_tokens and output-length lines for generate_chat_node."""
    if output_depth == "brief":
        max_tokens = 512
        clause = (
            "Keep responses concise for quick action. Aim for roughly 400 tokens total "
            "unless a minimal list or tiny table is requested."
        )
    elif output_depth == "standard":
        max_tokens = 1536
        clause = (
            "Answer with enough detail to be useful. Aim for roughly 1200 tokens or fewer "
            "unless the user asked for more structure or enumeration."
        )
    else:
        max_tokens = 4096
        clause = (
            "You may give a longer, well-structured answer when helpful. "
            "Stay within roughly 3500 tokens unless the user asked for exhaustive detail."
        )

    if desired in ("table", "graph"):
        max_tokens = max(max_tokens, 2048)
    elif desired == "summary" and output_depth != "expansive":
        max_tokens = min(max_tokens, 1536)

    return max_tokens, clause


def direct_primary_behavior_clause(output_depth: OutputDepth) -> str:
    if output_depth == "brief":
        return "- Keep responses concise and short for quick action.\n"

    if output_depth == "standard":
        return "- Prefer clear, complete answers; avoid unnecessary repetition.\n"

    return "- You may give fuller explanations and structured sections when they help the user.\n"
