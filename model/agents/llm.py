"""
Tiny Ollama client (stdlib only). Every agent uses this and falls back to
rule-based logic when Ollama is offline, so the pipeline never hard-fails.

Env vars:
  OLLAMA_URL    default http://127.0.0.1:11434
  OLLAMA_MODEL  default llama3.2:3b   (try qwen2.5:7b for better quality)
  LLM_ENABLED   set to "0" to force rule-based mode
"""

import json
import os
import re
import urllib.request
from typing import Any, Optional

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2:3b")
LLM_ENABLED = os.environ.get("LLM_ENABLED", "1") != "0"
SEED = int(os.environ.get("LLM_SEED", "42"))

_available: Optional[bool] = None


def llm_available(force_check: bool = False) -> bool:
    """True if Ollama is reachable and the model is pulled."""
    global _available
    if not LLM_ENABLED:
        return False
    if _available is not None and not force_check:
        return _available
    try:
        with urllib.request.urlopen(f"{OLLAMA_URL}/api/tags", timeout=2) as r:
            tags = json.loads(r.read().decode())
        names = [m.get("name", "") for m in tags.get("models", [])]
        base = OLLAMA_MODEL.split(":")[0]
        _available = any(n == OLLAMA_MODEL or n.startswith(base) for n in names)
    except Exception:
        _available = False
    return _available


def _extract_json(text: str) -> Optional[Any]:
    try:
        return json.loads(text)
    except Exception:
        m = re.search(r"\{.*\}", text, re.DOTALL)
        if m:
            try:
                return json.loads(m.group(0))
            except Exception:
                return None
    return None


def ask_json(system: str, user: str, temperature: float = 0.0, timeout: int = 60) -> Optional[dict]:
    """Ask the LLM for a JSON object. Returns None on any failure."""
    if not llm_available():
        return None
    payload = {
        "model": OLLAMA_MODEL,
        "stream": False,
        "format": "json",
        # fixed seed: the same query must give the same answer every time (important for demos and evaluation)
        "options": {"temperature": temperature, "seed": SEED},
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    try:
        req = urllib.request.Request(
            f"{OLLAMA_URL}/api/chat",
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = json.loads(r.read().decode())
        return _extract_json(body.get("message", {}).get("content", ""))
    except Exception:
        return None
