import json
import time
from collections.abc import Iterator

from enlaye_core.analytics.posthog import capture_llm_invocation
from enlaye_core.bedrock import bedrock_runtime_client


def invoke_model(
    model: str,
    body: dict,
    region_name: str | None = None,
) -> dict:
    runtime = bedrock_runtime_client(region_name)

    start = time.perf_counter()
    response = runtime.invoke_model(
        modelId=model,
        body=json.dumps(body),
        contentType="application/json",
        accept="application/json",
    )
    result = json.loads(response["body"].read())
    usage = result.get("usage", {})

    capture_llm_invocation(
        model_id=model,
        input_tokens=usage.get("input_tokens", 0),
        output_tokens=usage.get("output_tokens", 0),
        latency_ms=int((time.perf_counter() - start) * 1000),
        aws_region=runtime.meta.region_name,
    )

    return result


def anthropic_response_text(result: dict) -> str:
    """Concatenate text blocks from a Bedrock Messages API invoke response."""
    return "".join(
        block.get("text", "")
        for block in result.get("content", [])
        if block.get("type") == "text"
    )


def invoke_model_stream(
    model: str,
    body: dict,
    region_name: str | None = None,
) -> Iterator[dict]:
    runtime = bedrock_runtime_client(region_name)

    start = time.perf_counter()

    response = runtime.invoke_model_with_response_stream(
        modelId=model,
        body=json.dumps(body),
        contentType="application/json",
        accept="application/json",
    )

    input_tokens = 0
    output_tokens = 0

    # Token extraction below assumes Anthropic Claude's streaming event schema:
    #   - a leading `message_start` event carries input_tokens in
    #     parsed["message"]["usage"]
    #   - later events (e.g. `message_delta`) carry output_tokens in
    #     parsed["usage"]
    # Other Bedrock model families (Titan, Llama, Mistral, …) use a different
    # chunk structure and would leave both counters at 0.  This is intentional:
    # the codebase only invokes Claude models via Bedrock.  If a non-Anthropic
    # model is ever added, extend this section to handle its event format.
    for event in response["body"]:
        chunk = event.get("chunk")
        if not chunk:
            continue
        raw_bytes = chunk.get("bytes")
        if not raw_bytes:
            continue
        try:
            parsed = json.loads(raw_bytes.decode("utf-8"))
        except Exception:
            continue

        if parsed.get("type") == "message_start":
            usage = parsed.get("message", {}).get("usage", {})
            input_tokens = usage.get("input_tokens", input_tokens)

        if "usage" in parsed:
            usage = parsed["usage"]
            input_tokens = usage.get("input_tokens", input_tokens)
            output_tokens = usage.get("output_tokens", output_tokens)

        yield parsed

    capture_llm_invocation(
        model_id=model,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        latency_ms=int((time.perf_counter() - start) * 1000),
        aws_region=runtime.meta.region_name,
        stream=True,
    )
