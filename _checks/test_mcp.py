# /// script
# requires-python = ">=3.11"
# dependencies = ["mcp==2.4.1"]
# ///
"""Run uv run _checks/test_mcp.py to test the MCP reader over stdio without site access."""
import asyncio
from pathlib import Path
import runpy
import sys
from unittest.mock import patch

from mcp import Client, StdioServerParameters

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "ai" / "montana2028.py"


def fixture():
    with patch("http.client.HTTPSConnection") as connection:
        response = connection.return_value.getresponse.return_value
        response.status = 200
        response.read.return_value = (ROOT / "llms-full.txt").read_bytes()
        runpy.run_path(str(SCRIPT), run_name="__main__")
        connection.assert_called_once_with("montana2028.com", timeout=10)
        connection.return_value.request.assert_called_once_with("GET", "/llms-full.txt")


async def check(mode, live):
    args = [str(SCRIPT)] if live else [str(Path(__file__).resolve()), "--fixture"]
    params = StdioServerParameters(command=sys.executable, args=args)
    async with Client(params, mode=mode, read_timeout_seconds=20) as client:
        tools = (await client.list_tools()).tools
        assert {t.name for t in tools} == {"list_proposals", "search_proposals", "read_proposal"}
        assert all(tool.annotations.read_only_hint for tool in tools)
        listing = await client.call_tool("list_proposals")
        assert not listing.is_error, listing
        source = (ROOT / "llms-full.txt").read_text(encoding="utf-8")
        entries = source.split("<!-- proposal: ")[1:]
        assert len(listing.content[0].text.splitlines()) == len(entries) > 1
        for entry in entries:
            slug, body = entry.split(" -->\n", 1)
            result = await client.call_tool("read_proposal", {"slug": slug})
            assert not result.is_error and result.content[0].text == body.strip(), slug
        for slug, query in [
            ("property-tax", "Long-Term Rentals"),
            ("montana-works-act", "Montana Works Act"),
            ("montana-transparency-act", "Montana Transparency Act"),
            ("voluntary-funding", "Voluntary Funding"),
            ("gig-economy", "Government can be a customer"),
            ("lifecare", "Montana Superior Health Care"),
            ("lifecare", "They Live."),
            ("training-academy", "graduate program"),
            ("public-safety", "citizen police force"),
            ("localalert", "One driveway"),
            ("public-shaming", "recording stays public permanently"),
            ("public-shaming", "justice budget"),
            ("montana-channel", "sell advertising"),
            ("montana-channel", "courtroom commentator"),
            ("montana-channel", "Your final exam is on the air"),
            ("education", "Aspiring filmmakers"),
            ("paying-down-debt", "industrial hemp"),
            ("housing", "interlocking hemp-lime blocks"),
        ]:
            search = await client.call_tool("search_proposals", {"query": query})
            assert f"{slug} | Source: https://montana2028.com/{slug}.html" in search.content[0].text
        assert (await client.call_tool("search_proposals", {"query": "  "})).is_error
        assert (await client.call_tool("read_proposal", {"slug": "https://invalid.example"})).is_error
        print(f"PASS {mode} stdio, {len(entries)} pages, search and invalid arguments")


if __name__ == "__main__":
    if "--fixture" in sys.argv:
        fixture()
    else:
        for mode in ("auto", "legacy"):
            asyncio.run(check(mode, "--live" in sys.argv))
