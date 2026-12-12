"""Centralized configuration for the NeetiCraft backend.

Every value that is environment-dependent or might reasonably change
between deployments — paths, external API settings, auth parameters,
CORS origins, defaults — is defined here. Other modules import from this
file rather than reading os.environ or hardcoding these values directly.
"""
from contextvars import ContextVar, Token
import json
import os
from pathlib import Path

from dotenv import load_dotenv


BACKEND_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_ROOT / ".env")
load_dotenv(BACKEND_ROOT.parent / ".env")


OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
DEFAULT_FALLBACK_MODEL = "nvidia/nemotron-3-super-120b-a12b:free"


OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"  # langchain_openai.ChatOpenAI wants the base, not the full endpoint
OPENROUTER_TIMEOUT_SECONDS = 90
AGENT_TEMPERATURE = 0.4

# Reasoning-capable free models (e.g. nemotron-nano) spend a large chunk of
# their output budget on hidden "reasoning" tokens before the real answer,
# and the runtime prompts (prompts/runtime/*.txt) now ask for full prose per
# field with no length caps — leave generous room so neither the reasoning
# trace nor the richer JSON answer gets truncated.
AGENT_MAX_TOKENS = 16384

# Agent output streamed to the UI is flushed into "lines" (newline, or this many
# characters, whichever comes first) — see run_pipeline() in app/agents.py.
STREAM_LINE_FLUSH_CHARS = 48

# ---------- web research (app/websearch.py) ----------

# Search provider, best first. Both are optional: with neither key set the
# tools fall back to keyless DuckDuckGo, so research works out of the box.
TAVILY_API_KEY = os.environ.get("TAVILY_API_KEY", "")
BRAVE_API_KEY = os.environ.get("BRAVE_SEARCH_API_KEY", "")

SEARCH_MAX_RESULTS = 6
SEARCH_TIMEOUT_SECONDS = 20
FETCH_TIMEOUT_SECONDS = 20
FETCH_MAX_BYTES = 2_000_000
FETCH_MAX_CHARS = 12_000
HTTP_USER_AGENT = "Policy360Research/0.3 (public-web policy research agent)"

# Publicly *reachable* but not publicly *readable*: paywalls and login walls.
# Citing these would point a reader at something they cannot open, so they're
# dropped from results and refused on fetch.
BLOCKED_DOMAINS = frozenset({
    "wsj.com", "ft.com", "economist.com", "nytimes.com", "bloomberg.com",
    "washingtonpost.com", "thehindubusinessline.com", "livemint.com",
    "jstor.org", "sciencedirect.com", "springer.com", "tandfonline.com",
    "scribd.com", "academia.edu", "researchgate.net",
    "facebook.com", "instagram.com", "twitter.com", "x.com", "linkedin.com",
    "quora.com", "pinterest.com", "reddit.com",
})

# ---------- paths ----------

DB_PATH = BACKEND_ROOT / "policy360.db"
DATABASE_URL = f"sqlite:///{DB_PATH}"
JOBS_ROOT = BACKEND_ROOT / "jobs"

# job folder layout (see app/job_store.py)
JOB_STATE_FILE = "state.json"
JOB_LOG_FILE = "job.log"  # single log file per job — every stage appends here
JOB_SUBDIRS = ("raw", "outputs", "report")

# Prompt text lives on disk, not in .py source — see prompts/*.md
# and read_prompt() below. app/agents.py loads and $-substitutes these.
PROMPTS_DIR = BACKEND_ROOT / "prompts"

# ---------- auth ----------

SECRET_KEY = os.environ.get("POLICY360_SECRET", "dev-secret-key-change-in-production-min-32b")
JWT_ALGORITHM = "HS256"
TOKEN_TTL_HOURS = 12
PBKDF2_ITERATIONS = 200_000

DEFAULT_ADMIN_USERNAME = "admin"
DEFAULT_ADMIN_PASSWORD = os.environ.get("POLICY360_ADMIN_PASSWORD", "admin")

# ---------- CORS ----------

CORS_ALLOW_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


_session_openrouter_key: ContextVar[str] = ContextVar("session_openrouter_key", default="")


def set_session_openrouter_key(token: str | None) -> Token[str]:
    """Bind an ephemeral per-request OpenRouter API key (never persisted)."""
    return _session_openrouter_key.set((token or "").strip())


def reset_session_openrouter_key(tok: Token[str]) -> None:
    _session_openrouter_key.reset(tok)


def openrouter_api_key() -> str:
    override = _session_openrouter_key.get("").strip()
    return override if override else OPENROUTER_API_KEY


def read_prompt(filename: str) -> str:
    """Read a prompt template from prompts/<filename>."""
    return (PROMPTS_DIR / filename).read_text(encoding="utf-8").strip()


# ---------- selectable models (model_config.json) ----------

MODEL_CONFIG_FILE = BACKEND_ROOT / "model_config.json"


def load_model_config() -> dict:
    """The list of OpenRouter models the user can pick from, plus the default id.
    Shape: {"default": str, "models": [{"id","label","provider","note"}, ...]}.
    Falls back to the built-in OpenRouter model if the file is missing."""
    try:
        data = json.loads(MODEL_CONFIG_FILE.read_text(encoding="utf-8"))
        models = [m for m in data.get("models", []) if m.get("provider", "openrouter") == "openrouter"]
        if models:
            default_id = data.get("default")
            if not any(m["id"] == default_id for m in models):
                default_id = models[0]["id"]
            return {"default": default_id, "models": models}
    except (OSError, ValueError):
        pass
    return {
        "default": DEFAULT_FALLBACK_MODEL,
        "models": [
            {
                "id": DEFAULT_FALLBACK_MODEL,
                "label": "Nemotron Super 120B",
                "provider": "openrouter",
                "note": "Primary policy reasoning",
            },
        ],
    }


def save_model_config(data: dict) -> dict:
    """Persist model configuration to model_config.json."""
    MODEL_CONFIG_FILE.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return data


def add_model_entry(model_id: str, label: str, note: str = "", set_default: bool = False) -> dict:
    """Add a new OpenRouter model to model_config.json (or update if id exists)."""
    model_id = model_id.strip()
    label = label.strip() or model_id
    note = note.strip()
    config = load_model_config()
    models = config["models"]

    existing = next((m for m in models if m["id"] == model_id), None)
    if existing:
        existing["label"] = label
        existing["note"] = note
        existing["provider"] = "openrouter"
    else:
        models.append({
            "id": model_id,
            "label": label,
            "provider": "openrouter",
            "note": note,
        })

    if set_default or not config.get("default"):
        config["default"] = model_id

    return save_model_config(config)


def add_models_batch(entries: list[dict]) -> dict:
    """Add multiple OpenRouter models to model_config.json while preserving default."""
    config = load_model_config()
    models = config["models"]
    by_id = {m["id"]: m for m in models}

    for item in entries:
        model_id = (item.get("id") or "").strip()
        if not model_id:
            continue
        label = (item.get("label") or "").strip() or model_id
        note = (item.get("note") or "").strip()
        if model_id in by_id:
            by_id[model_id]["label"] = label
            if note:
                by_id[model_id]["note"] = note
            by_id[model_id]["provider"] = "openrouter"
        else:
            entry = {
                "id": model_id,
                "label": label,
                "provider": "openrouter",
                "note": note,
            }
            models.append(entry)
            by_id[model_id] = entry

    return save_model_config(config)


def set_default_model_entry(model_id: str) -> dict:
    """Set the main/default OpenRouter model in model_config.json."""
    config = load_model_config()
    if not any(m["id"] == model_id for m in config["models"]):
        raise ValueError(f"Model '{model_id}' not found")
    config["default"] = model_id
    return save_model_config(config)


def delete_model_entry(model_id: str) -> dict:
    """Remove a model from model_config.json. At least one model must remain."""
    config = load_model_config()
    models = config["models"]
    remaining = [m for m in models if m["id"] != model_id]
    if len(remaining) == len(models):
        raise ValueError(f"Model '{model_id}' not found")
    if not remaining:
        raise ValueError("Cannot delete the last remaining model")
    config["models"] = remaining
    if config.get("default") == model_id:
        config["default"] = remaining[0]["id"]
    return save_model_config(config)


def resolve_model_entry(model_id: str | None) -> dict:
    """Look up a model entry by id, falling back to the configured default."""
    config = load_model_config()
    models = config["models"]
    if model_id:
        for entry in models:
            if entry["id"] == model_id:
                return entry
    default_id = config.get("default")
    for entry in models:
        if entry["id"] == default_id:
            return entry
    return models[0]
