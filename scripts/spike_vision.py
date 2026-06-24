"""Step-0 de-risk spike. NOT a test. Proves, against real OpenRouter/gpt-5.5:
  A. the vision model actually receives an image content-block and describes it,
  B. response_format=QAReport coexists with an image content-block in history,
  C. (manual) LangSmith records the calls when LANGSMITH_API_KEY is set.

Run: cd qa-agent && PYTHONPATH=src .venv/bin/python scripts/spike_vision.py
Needs OPENROUTER in the workspace .env. Costs a few cents.
"""
import asyncio
import base64
from pathlib import Path

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from playwright.async_api import async_playwright

from qa_agent.config import Settings
from qa_agent.model import build_model
from qa_agent.obs import enable_tracing
from qa_agent.report.schema import QAReport

FIXTURE = (Path(__file__).resolve().parents[1] / "fixtures" / "sample_app.html").as_uri()


async def grab_image_b64() -> str:
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        page = await (await browser.new_context()).new_page()
        await page.goto(FIXTURE, wait_until="domcontentloaded")
        raw = await page.screenshot(type="jpeg", quality=70)
        await browser.close()
    return base64.b64encode(raw).decode("ascii")


async def main() -> None:
    settings = Settings()
    enable_tracing(settings)  # Check C: traces appear iff LANGSMITH_API_KEY is set
    model = build_model(settings)
    b64 = await grab_image_b64()
    img_block = {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}

    print("=== Check A: vision ===")
    resp = await model.ainvoke([
        HumanMessage(content=[
            {"type": "text", "text": "List every button label and heading you can see in this screenshot."},
            img_block,
        ])
    ])
    print(resp.content)
    print("EXPECT: mentions 'Sample App', 'Create automation', 'Trigger error'\n")

    print("=== Check B: response_format + image in history ===")
    structured = model.with_structured_output(QAReport)
    report = await structured.ainvoke([
        SystemMessage(content="You are a QA agent. Return a QAReport."),
        HumanMessage(content="Test the sample app. A snapshot tool result follows."),
        AIMessage(content="", tool_calls=[{"name": "snapshot", "args": {}, "id": "call_1"}]),
        ToolMessage(content=[{"type": "text", "text": "URL: about:blank"}, img_block], tool_call_id="call_1"),
        HumanMessage(content="Now emit the QAReport."),
    ])
    print(type(report).__name__, "url=", report.url)
    print("EXPECT: a QAReport instance, no API error about image content\n")


if __name__ == "__main__":
    asyncio.run(main())
