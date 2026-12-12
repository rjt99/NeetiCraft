"""Policies shown on the Explore Policies page (GET /policies).

Stores the current policy cards in backend/explore_policies.json (not SQLite).
Reads from the JSON file by default; only fetches fresh policy news from RSS
feeds and normalizes them via 1 micro LLM call (using the app's default model)
when the user explicitly triggers a refresh from the UI.
"""
import asyncio
import html
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, AsyncGenerator

import httpx
from langchain_core.messages import HumanMessage, SystemMessage

from ..config import BACKEND_ROOT, HTTP_USER_AGENT, openrouter_api_key

EXPLORE_CACHE_FILE: Path = BACKEND_ROOT / "explore_policies.json"

_RSS_FEEDS: tuple[str, ...] = (
    "https://government.economictimes.indiatimes.com/rss/policy",
    "https://government.economictimes.indiatimes.com/rss/governance",
    "https://news.google.com/rss/search?q=site:prsindia.org+OR+site:pib.gov.in+India+policy+OR+scheme+OR+bill&hl=en-IN&gl=IN&ceid=IN:en",
)

_POLICY_KEYWORDS: tuple[str, ...] = (
    "policy", "scheme", "yojana", "mission", "bill", "act", "cabinet",
    "subsidy", "outlay", "pli", "regulation", "regulatory", "framework",
    "guideline", "amendment", "budget", "approves", "approval", "launch",
    "notify", "notified", "committee", "mandate", "reform",
)

LANDING_POLICIES: list[dict[str, Any]] = [
    {
        "name": "Ethanol Blending Programme",
        "sector": "Energy",
        "news_points": ["15% average blend rate achieved across fuel retail networks."],
        "source_url": None,
    },
    {
        "name": "FAME II — Electric Vehicles",
        "sector": "Industrial",
        "news_points": ["1.6M+ EVs subsidised; charging infrastructure expansion remains key."],
        "source_url": None,
    },
    {
        "name": "National Green Hydrogen Mission",
        "sector": "Energy",
        "news_points": ["₹19,744 Cr outlay targeting 5 MMT annual green hydrogen output by 2030."],
        "source_url": None,
    },
    {
        "name": "PLI Scheme — Electronics",
        "sector": "Industrial",
        "news_points": ["Mobile exports crossed $15B while domestic component ecosystem scales."],
        "source_url": None,
    },
    {
        "name": "Jal Jeevan Mission",
        "sector": "Social",
        "news_points": ["Over 75% rural households connected with functional tap water supply."],
        "source_url": None,
    },
    {
        "name": "National Education Policy 2020",
        "sector": "Social",
        "news_points": ["Phased curriculum and higher-ed rollout progressing unevenly across states."],
        "source_url": None,
    },
]

_SECTOR_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("Energy", ("energy", "solar", "hydrogen", "power", "electricity", "renewable", "coal", "oil", "gas", "ethanol", "nuclear", "grid")),
    ("Industrial", ("industry", "industrial", "manufacturing", "pli", "semiconductor", "ev", "electric vehicle", "msme", "startup", "export", "textile", "steel")),
    ("Agriculture", ("agriculture", "farm", "farmer", "crop", "msp", "fertilizer", "irrigation", "kisan", "agri", "dairy", "food grain")),
    ("Finance", ("finance", "tax", "gst", "rbi", "budget", "banking", "fintech", "credit", "subsidy", "fiscal", "sebi", "bond")),
    ("Environment", ("environment", "climate", "carbon", "forest", "pollution", "emission", "water", "river", "waste", "green")),
    ("Social", ("health", "education", "housing", "pension", "employment", "welfare", "women", "rural", "skill", "nutrition", "ayushman", "mnrega")),
]


def _classify_sector(text: str) -> str:
    low = text.lower()
    for sector, keywords in _SECTOR_KEYWORDS:
        if any(kw in low for kw in keywords):
            return sector
    return "Governance"


def _strip_html(raw: str) -> str:
    text = html.unescape(raw or "")
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _clean_title(title: str) -> str:
    cleaned = re.split(r"\s+[|\-–—]\s+(?=[A-Z0-9])", title.strip())[0].strip()
    return cleaned[:110] if cleaned else title.strip()[:110]


def _extract_news_points(snippet: str) -> list[str]:
    text = _strip_html(snippet)
    if not text:
        return []
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if len(s.strip()) > 20]
    if not sentences:
        return [text[:180]]
    return [s[:200] for s in sentences[:2]]


def _read_cache() -> dict[str, Any] | None:
    if not EXPLORE_CACHE_FILE.exists():
        return None
    try:
        data = json.loads(EXPLORE_CACHE_FILE.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("policies"), list):
            return data
    except Exception:
        return None
    return None


def _write_cache(payload: dict[str, Any]) -> None:
    EXPLORE_CACHE_FILE.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


async def _fetch_rss_items(max_items: int = 20) -> list[dict[str, str]]:
    async def _get_feed(client: httpx.AsyncClient, url: str) -> list[dict[str, str]]:
        try:
            res = await client.get(url)
            if res.status_code >= 400:
                return []
            root = ET.fromstring(res.text)
            rows: list[dict[str, str]] = []
            for it in root.findall(".//item")[:12]:
                title = _strip_html(it.findtext("title") or "")
                link = (it.findtext("link") or "").strip()
                desc = _strip_html(it.findtext("description") or "")
                pub = (it.findtext("pubDate") or "").strip()
                if title and link:
                    rows.append({"title": title, "url": link, "description": desc[:320], "date": pub})
            return rows
        except Exception:
            return []

    async with httpx.AsyncClient(
        timeout=10.0,
        follow_redirects=True,
        headers={"User-Agent": HTTP_USER_AGENT},
    ) as client:
        batches = await asyncio.gather(*(_get_feed(client, u) for u in _RSS_FEEDS))

    seen_titles: set[str] = set()
    filtered: list[dict[str, str]] = []
    fallback: list[dict[str, str]] = []

    for batch in batches:
        for row in batch:
            norm = re.sub(r"[^a-z0-9]", "", row["title"].lower())[:60]
            if not norm or norm in seen_titles:
                continue
            seen_titles.add(norm)
            blob = f"{row['title']} {row['description']}".lower()
            if any(kw in blob for kw in _POLICY_KEYWORDS):
                filtered.append(row)
            else:
                fallback.append(row)

    combined = (filtered + fallback)[:max_items]
    return combined


async def _curate_with_micro_llm(items: list[dict[str, str]], limit: int = 6) -> list[dict[str, Any]]:
    """Run a single lightweight call on the app's default model to extract clean policy cards."""
    if not items or not openrouter_api_key():
        return []

    # Lazy import avoids circular import with agents.py
    from ..agents import _parse_json, build_model

    digest = "\n".join(
        f"{i + 1}. Title: {it['title']}\n   Summary: {it['description']}\n   URL: {it['url']}"
        for i, it in enumerate(items)
    )
    sys_msg = SystemMessage(
        content=(
            "You are a concise Indian public-policy news curator. "
            "Return ONLY a single valid JSON object with key \"policies\", no markdown or extra text."
        )
    )
    human_msg = HumanMessage(
        content=(
            f"From these recent Indian policy news items, select the top {limit} DISTINCT, "
            "non-similar national / Union-level government schemes, Cabinet approvals, Parliamentary "
            "bills, or central regulatory policies (avoid minor state-only items, duplicates, or two "
            "stories on the same topic — spread selections across different sectors).\n"
            "For each, extract:\n"
            '- "name": canonical Union/national policy, scheme, or bill name (e.g. "Khelo India Sports Goods Manufacturing Scheme", not a clickbait headline)\n'
            '- "sector": one of "Energy" | "Industrial" | "Agriculture" | "Finance" | "Environment" | "Social" | "Governance" (aim for sector diversity)\n'
            '- "news_points": array of 1-2 crisp, factual bullet points about the policy update (outlay, targets, changes)\n'
            '- "source_url": exact URL from the item\n\n'
            f"Items:\n{digest}\n\n"
            'Return JSON: {"policies": [{"name": str, "sector": str, "news_points": [str], "source_url": str}]}'
        )
    )

    try:
        model = build_model()  # Uses app's default model from model_config.json
        response = await model.ainvoke([sys_msg, human_msg])
        content = response.content if isinstance(response.content, str) else str(response.content)
        parsed = _parse_json(content)
        raw_list = parsed.get("policies") if isinstance(parsed, dict) else None
        if not isinstance(raw_list, list):
            return []
        curated: list[dict[str, Any]] = []
        for entry in raw_list[:limit]:
            if not isinstance(entry, dict):
                continue
            name = str(entry.get("name") or "").strip()
            points = [str(p).strip() for p in (entry.get("news_points") or []) if str(p).strip()]
            if not name or not points:
                continue
            curated.append({
                "name": name[:120],
                "sector": str(entry.get("sector") or "Governance").strip(),
                "news_points": points[:2],
                "source_url": entry.get("source_url"),
            })
        return curated
    except Exception:
        return []


def _heuristic_cards(items: list[dict[str, str]], limit: int = 6) -> list[dict[str, Any]]:
    cards: list[dict[str, Any]] = []
    for it in items[:limit]:
        points = _extract_news_points(it["description"]) or [it["title"]]
        cards.append({
            "name": _clean_title(it["title"]),
            "sector": _classify_sector(f"{it['title']} {it['description']}"),
            "news_points": points,
            "source_url": it["url"],
        })
    return cards


async def get_explore_policies(force_refresh: bool = False) -> dict[str, Any]:
    """Return policies from explore_policies.json; refresh via RSS + micro LLM only when requested."""
    cached = _read_cache()
    if not force_refresh:
        if cached and cached.get("policies"):
            return cached
        seed = {"last_fetched_at": None, "policies": LANDING_POLICIES}
        _write_cache(seed)
        return seed

    rss_items = await _fetch_rss_items(max_items=18)
    policies = await _curate_with_micro_llm(rss_items, limit=6)
    if not policies:
        policies = _heuristic_cards(rss_items, limit=6)
    if not policies:
        policies = (cached.get("policies") if cached and cached.get("policies") else LANDING_POLICIES)

    payload = {
        "last_fetched_at": datetime.now(timezone.utc).isoformat(),
        "policies": policies[:6],
    }
    _write_cache(payload)
    return payload


def _sse_event(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


async def stream_explore_policies() -> AsyncGenerator[str, None]:
    """Stream RSS fetch, micro-LLM thinking, token counts, and final policies via SSE."""
    cached = _read_cache()
    yield _sse_event({"type": "log", "kind": "status", "text": "Fetching Union & national policy RSS feeds..."})

    rss_items = await _fetch_rss_items(max_items=18)
    yield _sse_event({
        "type": "log",
        "kind": "status",
        "text": f"Collected {len(rss_items)} policy-relevant news items from {len(_RSS_FEEDS)} feeds.",
    })

    policies: list[dict[str, Any]] = []
    tokens = 0

    if rss_items and openrouter_api_key():
        from ..agents import _parse_json, build_model

        yield _sse_event({"type": "log", "kind": "status", "text": "Curating top 6 distinct national policies with default model..."})
        digest = "\n".join(
            f"{i + 1}. Title: {it['title']}\n   Summary: {it['description']}\n   URL: {it['url']}"
            for i, it in enumerate(rss_items)
        )
        sys_msg = SystemMessage(
            content=(
                "You are a concise Indian public-policy news curator. "
                "Return ONLY a single valid JSON object with key \"policies\", no markdown or extra text."
            )
        )
        human_msg = HumanMessage(
            content=(
                "From these recent Indian policy news items, select the top 6 DISTINCT, "
                "non-similar national / Union-level government schemes, Cabinet approvals, Parliamentary "
                "bills, or central regulatory policies (avoid minor state-only items, duplicates, or two "
                "stories on the same topic — spread selections across different sectors).\n"
                "For each, extract:\n"
                '- "name": canonical Union/national policy, scheme, or bill name\n'
                '- "sector": one of "Energy" | "Industrial" | "Agriculture" | "Finance" | "Environment" | "Social" | "Governance"\n'
                '- "news_points": array of 1-2 crisp, factual bullet points about the policy update (outlay, targets, changes)\n'
                '- "source_url": exact URL from the item\n\n'
                f"Items:\n{digest}\n\n"
                'Return JSON: {"policies": [{"name": str, "sector": str, "news_points": [str], "source_url": str}]}'
            )
        )
        try:
            model = build_model()
            content_parts: list[str] = []
            thought_buf = ""
            in_think = False
            announced_json = False

            async for chunk in model.astream([sys_msg, human_msg]):
                usage = getattr(chunk, "usage_metadata", None) or {}
                if usage.get("total_tokens"):
                    tokens = int(usage["total_tokens"])

                extra = getattr(chunk, "additional_kwargs", None) or {}
                reasoning = extra.get("reasoning_content") or extra.get("reasoning") or ""
                if isinstance(reasoning, str) and reasoning:
                    thought_buf += reasoning
                    while "\n" in thought_buf:
                        line, thought_buf = thought_buf.split("\n", 1)
                        if line.strip():
                            yield _sse_event({"type": "log", "kind": "thinking", "text": line.strip()})

                tok = chunk.content if isinstance(chunk.content, str) else ""
                if not tok:
                    continue
                content_parts.append(tok)

                if "<think>" in tok:
                    in_think = True
                    tok = tok.split("<think>", 1)[1]
                if in_think:
                    if "</think>" in tok:
                        part, tok = tok.split("</think>", 1)
                        thought_buf += part
                        for line in thought_buf.splitlines():
                            if line.strip():
                                yield _sse_event({"type": "log", "kind": "thinking", "text": line.strip()})
                        thought_buf = ""
                        in_think = False
                    else:
                        thought_buf += tok
                        continue

                if tok.strip() and not announced_json:
                    announced_json = True
                    if thought_buf.strip():
                        yield _sse_event({"type": "log", "kind": "thinking", "text": thought_buf.strip()})
                        thought_buf = ""
                    yield _sse_event({"type": "log", "kind": "status", "text": "Synthesizing policy cards JSON..."})

            if thought_buf.strip():
                yield _sse_event({"type": "log", "kind": "thinking", "text": thought_buf.strip()})

            parsed = _parse_json("".join(content_parts))
            raw_list = parsed.get("policies") if isinstance(parsed, dict) else None
            if isinstance(raw_list, list):
                for entry in raw_list[:6]:
                    if not isinstance(entry, dict):
                        continue
                    name = str(entry.get("name") or "").strip()
                    points = [str(p).strip() for p in (entry.get("news_points") or []) if str(p).strip()]
                    if name and points:
                        policies.append({
                            "name": name[:120],
                            "sector": str(entry.get("sector") or "Governance").strip(),
                            "news_points": points[:2],
                            "source_url": entry.get("source_url"),
                        })
        except Exception as exc:
            yield _sse_event({
                "type": "log",
                "kind": "status",
                "text": f"LLM curation fallback ({type(exc).__name__}); using heuristic extraction.",
            })

    if not policies:
        policies = _heuristic_cards(rss_items, limit=6)
    if not policies:
        policies = (cached.get("policies") if cached and cached.get("policies") else LANDING_POLICIES)

    payload = {
        "last_fetched_at": datetime.now(timezone.utc).isoformat(),
        "policies": policies[:6],
    }
    _write_cache(payload)

    yield _sse_event({
        "type": "log",
        "kind": "tokens",
        "tokens": tokens,
        "text": f"Updated {len(payload['policies'])} policy cards · {tokens} tokens",
    })
    yield _sse_event({"type": "done", "data": payload})
