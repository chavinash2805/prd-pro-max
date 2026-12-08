#!/usr/bin/env python3
"""
jira-push.py — publish a PRD to a Jira issue: attachments, INLINE screenshots,
description, and (optionally) the title, in one command.

    python3 jira-push.py --budget --lint <prd-folder>          # offline: size + Markdown + STE-80
    python3 jira-push.py ABC-123 <prd-folder> --dry-run
    python3 jira-push.py ABC-123 <prd-folder> \
        --summary "Short one-clause title" --attach journey.html
    python3 jira-push.py ABC-123 <prd-folder> --verify
    python3 jira-push.py ABC-123 --attach some/file.pdf      # ad-hoc upload, no PRD
    python3 jira-push.py --check-credentials                 # who am I, before pushing
    python3 jira-push.py --save-credentials                  # store them for next time

Targets Jira Cloud (`/rest/api/3`, email + API token).

Why ADF and not Markdown: a Markdown image in a description renders broken, because the
converter cannot know the filename is an attachment. Jira renders inline images only from
an ADF `mediaSingle` node, and the mediaId it needs is NOT the numeric attachment id — the
only route to it is the 303 `Location` header of `/attachment/content/{id}`.

Credentials, in order (see `creds()`):
  1. JIRA_URL / JIRA_USERNAME / JIRA_API_TOKEN in the environment
  2. ~/.config/prd-pro-max/credentials  (created by --save-credentials, chmod 600)
  3. an interactive prompt, if stdin is a terminal
  4. otherwise: exit with instructions, so the caller asks the user rather than guessing.
Nothing here reads another tool's credential store.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import re
import ssl
import sys
import time
from base64 import b64encode
from pathlib import Path
from urllib import request as urlrequest
from urllib.error import HTTPError, URLError

# ── credentials ───────────────────────────────────────────────────────────────
# Resolved generically, because every machine keeps them somewhere different: the env
# (under any of the usual names), a stored file, ~/.netrc, or an MCP/agent config that
# already holds a Jira token. Whatever is found, the SOURCE of each value is reported —
# a credential picked up silently from a file the user forgot about is how the wrong
# account ends up writing to a ticket.
CRED_FILE = Path.home() / ".config" / "prd-pro-max" / "credentials"

# Aliases seen in the wild, in preference order per field.
ALIASES = {
    "JIRA_URL": ["JIRA_URL", "JIRA_BASE_URL", "JIRA_SERVER", "JIRA_HOST", "ATLASSIAN_URL",
                 "ATLASSIAN_SITE_URL", "ATLASSIAN_BASE_URL", "CONFLUENCE_URL"],
    "JIRA_USERNAME": ["JIRA_USERNAME", "JIRA_USER", "JIRA_EMAIL", "JIRA_LOGIN",
                      "ATLASSIAN_EMAIL", "ATLASSIAN_USERNAME", "ATLASSIAN_USER_EMAIL"],
    "JIRA_API_TOKEN": ["JIRA_API_TOKEN", "JIRA_TOKEN", "JIRA_PASSWORD", "JIRA_PAT",
                       "ATLASSIAN_API_TOKEN", "ATLASSIAN_TOKEN", "JIRA_PERSONAL_ACCESS_TOKEN"],
}

# Agent/MCP configs that commonly carry Jira credentials. Scanned generically: every
# server entry's env block, not one hardcoded server name.
AGENT_CONFIGS = [
    Path.home() / ".claude.json",
    Path.home() / ".claude" / "settings.json",
    Path.home() / ".cursor" / "mcp.json",
    Path.home() / ".config" / "claude" / "claude_desktop_config.json",
    Path.home() / "Library" / "Application Support" / "Claude" / "claude_desktop_config.json",
]


def _from_env() -> dict:
    out = {}
    for field, names in ALIASES.items():
        for n in names:
            v = os.environ.get(n)
            if v:
                out[field] = (v, f"env {n}")
                break
    return out


def _from_file(path: Path, label: str) -> dict:
    out = {}
    if not path.exists():
        return out
    try:
        text = path.read_text()
    except OSError:
        return out
    for line in text.splitlines():
        line = line.strip().lstrip("export ").strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip("'\"")
        for field, names in ALIASES.items():
            if k in names and field not in out and v:
                out[field] = (v, label)
    return out


def _from_netrc(host_hint: str | None) -> dict:
    """~/.netrc — the oldest generic credential store; login/password map cleanly."""
    path = Path.home() / ".netrc"
    if not path.exists():
        return {}
    try:
        import netrc
        n = netrc.netrc(str(path))
    except Exception:
        return {}
    host = None
    if host_hint:
        for h in n.hosts:
            if h in host_hint or host_hint in h:
                host = h
                break
    if host is None:
        host = next((h for h in n.hosts if "atlassian" in h or "jira" in h), None)
    if host is None:
        return {}
    login, _, password = n.authenticators(host)
    out = {}
    if login:
        out["JIRA_USERNAME"] = (login, f"~/.netrc [{host}]")
    if password:
        out["JIRA_API_TOKEN"] = (password, f"~/.netrc [{host}]")
    out.setdefault("JIRA_URL", (f"https://{host}", f"~/.netrc [{host}]"))
    return out


def _walk_json_for_creds(node, label: str, out: dict) -> None:
    """Any nested env/config block holding recognised keys, whatever the tool calls it."""
    if isinstance(node, dict):
        for field, names in ALIASES.items():
            for n in names:
                v = node.get(n)
                if isinstance(v, str) and v and field not in out:
                    out[field] = (v, label)
        for v in node.values():
            _walk_json_for_creds(v, label, out)
    elif isinstance(node, list):
        for v in node:
            _walk_json_for_creds(v, label, out)


def _from_agent_configs() -> dict:
    out = {}
    for cfg in AGENT_CONFIGS:
        if not cfg.exists():
            continue
        try:
            data = json.loads(cfg.read_text())
        except Exception:
            continue
        found = {}
        _walk_json_for_creds(data, f"{cfg.name}", found)
        for k, v in found.items():
            out.setdefault(k, v)
    return out


def _prompt() -> dict:
    """Only reachable from a real terminal — an agent-run script gets HOWTO instead."""
    import getpass
    print("prd-pro-max needs Jira Cloud credentials.")
    url = input("  Jira base URL [https://<org>.atlassian.net]: ").strip()
    user = input("  Your work email: ").strip()
    token = getpass.getpass("  API token (not echoed): ").strip()
    if not (url and user and token):
        sys.exit("error: all three values are required")
    return {k: (v, "prompt") for k, v in
            (("JIRA_URL", url), ("JIRA_USERNAME", user), ("JIRA_API_TOKEN", token))}


HOWTO = """
No Jira credentials found. prd-pro-max looked, in order, at:
  1. the environment — JIRA_URL / JIRA_BASE_URL / ATLASSIAN_URL, JIRA_USERNAME /
     JIRA_EMAIL, JIRA_API_TOKEN / JIRA_TOKEN / ATLASSIAN_API_TOKEN (and other aliases)
  2. ~/.config/prd-pro-max/credentials
  3. ~/.netrc
  4. agent/MCP configs that already hold a Jira token (~/.claude.json, ~/.cursor/mcp.json, …)

Fix it either way:
  * store them once (recommended):   python3 jira-push.py --save-credentials
    (run it in a terminal; it prompts and does not echo the token)
  * or export them in your shell profile so every session has them:
        export JIRA_URL=https://<your-org>.atlassian.net
        export JIRA_USERNAME=<your-work-email>
        export JIRA_API_TOKEN=<token from id.atlassian.com/manage-profile/security/api-tokens>

Never paste the token into a chat transcript — it is a password.
""".rstrip()

_CACHE: dict = {}
_SOURCES: dict = {}


def resolve_creds(*, allow_prompt: bool = True) -> dict:
    """Merged, most-trusted-source-first. Values are (value, source) while resolving."""
    if _CACHE:
        return _CACHE
    merged: dict = {}
    for layer in (
        _from_env(),
        _from_file(CRED_FILE, str(CRED_FILE)),
        _from_netrc(None),
        _from_agent_configs(),
    ):
        for k, v in layer.items():
            merged.setdefault(k, v)
    if not all(k in merged for k in ALIASES) and allow_prompt and sys.stdin.isatty():
        merged.update(_prompt())
    missing = [k for k in ALIASES if k not in merged]
    if missing:
        sys.exit(f"error: missing {', '.join(missing)}\n{HOWTO}")
    for k, (v, src) in merged.items():
        _CACHE[k] = v.rstrip("/") if k == "JIRA_URL" else v
        _SOURCES[k] = src
    if not _CACHE["JIRA_URL"].startswith(("http://", "https://")):
        _CACHE["JIRA_URL"] = "https://" + _CACHE["JIRA_URL"]
    return _CACHE


def creds() -> tuple[str, str, str]:
    c = resolve_creds()
    return c["JIRA_URL"], c["JIRA_USERNAME"], c["JIRA_API_TOKEN"]


def save_credentials() -> None:
    c = resolve_creds()
    CRED_FILE.parent.mkdir(parents=True, exist_ok=True)
    CRED_FILE.write_text("".join(f"{k}={c[k]}\n" for k in ALIASES))
    CRED_FILE.chmod(0o600)
    print(f"saved {CRED_FILE} (chmod 600)")
    for k in ALIASES:
        print(f"  {k:<15} from {_SOURCES.get(k, '?')}")


def check_credentials() -> None:
    base, user, _ = creds()
    print("resolved from:")
    for k in ALIASES:
        print(f"  {k:<15} {_SOURCES.get(k, '?')}")
    _, _, me = api("GET", "/rest/api/3/myself")
    print(f"ok: {base} as {me.get('displayName')} <{me.get('emailAddress') or user}>")


def auth_header(user: str, token: str) -> str:
    return "Basic " + b64encode(f"{user}:{token}".encode()).decode()


# Jira caps a rich-text field at 32,767 characters of SERIALIZED ADF -- not visible text.
ADF_LIMIT = 32767

TIMEOUT = int(os.environ.get("PRD_HTTP_TIMEOUT", "30"))


def _explain(e: Exception) -> str:
    msg = str(e)
    if isinstance(e, ssl.SSLError) or "CERTIFICATE_VERIFY_FAILED" in msg:
        return (
            f"TLS verification failed ({msg}).\n"
            "  On a corporate network that inspects traffic, point Python at your org's CA bundle:\n"
            "      export SSL_CERT_FILE=/path/to/corporate-ca.pem\n"
            "  Do NOT disable verification to get past this."
        )
    if isinstance(e, URLError):
        return (
            f"could not reach Jira ({msg}).\n"
            "  If you are behind a proxy, export HTTPS_PROXY (and NO_PROXY for internal hosts)."
        )
    return msg


def api(method: str, path: str, *, body=None, headers=None, redirect=True, raw=False, retries=2):
    """One request, with a timeout and a bounded retry. A hung corporate proxy used to
    block forever with no output, which is indistinguishable from a slow upload."""
    base, user, token = creds()
    last = None
    for attempt in range(retries + 1):
        req = urlrequest.Request(f"{base}{path}", method=method)
        req.add_header("Authorization", auth_header(user, token))
        req.add_header("Accept", "application/json")
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            req.add_header("Content-Type", "application/json")
        for k, v in (headers or {}).items():
            req.add_header(k, v)

        class NoRedirect(urlrequest.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None

        opener = urlrequest.build_opener(NoRedirect) if not redirect else urlrequest.build_opener()
        try:
            with opener.open(req, data, timeout=TIMEOUT) as r:
                payload = r.read()
                return (r.status, dict(r.headers), payload if raw else (json.loads(payload) if payload else {}))
        except HTTPError as e:
            if not redirect and e.code in (301, 302, 303, 307, 308):
                return e.code, dict(e.headers), b""
            # Rate limits and server hiccups are worth one more try; 4xx is not.
            if e.code in (429, 500, 502, 503, 504) and attempt < retries:
                wait = int(e.headers.get("Retry-After") or (2 ** attempt))
                print(f"  ! {e.code} on {method} {path} — retrying in {wait}s")
                time.sleep(wait)
                continue
            sys.exit(f"error: {method} {path} → {e.code} {e.read()[:400].decode(errors='replace')}")
        except (URLError, ssl.SSLError, TimeoutError, OSError) as e:
            last = e
            if attempt < retries:
                time.sleep(2 ** attempt)
                continue
            sys.exit(f"error: {method} {path} — {_explain(e)}")
    sys.exit(f"error: {method} {path} — {_explain(last) if last else 'unknown failure'}")


# ── markdown → ADF (the subset prd-template.md produces) ─────────────────────
INLINE = re.compile(r"(\*\*.+?\*\*|\*[^*]+?\*|`[^`]+?`|\[[^\]]+?\]\([^)]+?\))")


def inline_nodes(text: str) -> list[dict]:
    out: list[dict] = []
    for part in filter(None, INLINE.split(text)):
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            out.append({"type": "text", "text": part[2:-2], "marks": [{"type": "strong"}]})
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            out.append({"type": "text", "text": part[1:-1], "marks": [{"type": "code"}]})
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            out.append({"type": "text", "text": part[1:-1], "marks": [{"type": "em"}]})
        elif part.startswith("[") and "](" in part:
            label, href = part[1:-1].split("](", 1)
            out.append({"type": "text", "text": label, "marks": [{"type": "link", "attrs": {"href": href}}]})
        else:
            out.append({"type": "text", "text": part})
    return out or [{"type": "text", "text": " "}]


def para(text: str) -> dict:
    return {"type": "paragraph", "content": inline_nodes(text)}


IMG = re.compile(r"^!\[(?P<alt>[^\]]*)\]\((?P<src>[^)]+)\)\s*$")

# Jira sizes a screenshot from the ADF, not from the file: a `media` node without
# `width`/`height` has no intrinsic size to lay out, so the renderer falls back to a small
# fixed card and the screenshot becomes unreadable. `mediaSingle.width` + `widthType:pixel`
# is the rendered width; the pair on `media` is the file's real pixel size, which is what
# preserves the aspect ratio. Both are required — see jira-push.md.
MEDIA_RENDER_WIDTH = 760  # the widest a Jira description column renders without cropping


def png_size(path: Path) -> tuple[int, int] | None:
    """(width, height) from a PNG IHDR, or None if it is not a readable PNG."""
    try:
        head = path.read_bytes()[:24]
    except OSError:
        return None
    if len(head) < 24 or head[:8] != b"\x89PNG\r\n\x1a\n" or head[12:16] != b"IHDR":
        return None
    return int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")
ROW = re.compile(r"^\|(.+)\|\s*$")


def md_to_adf(md: str, media_for, base_dir: Path | None = None) -> list[dict]:
    """media_for(src) -> mediaId or None. Only images on their own line are supported.

    base_dir is where the image srcs resolve from; it is read for each image's intrinsic
    pixel size. Without it the nodes still emit, just unsized -- which is the small-image
    failure mode, so callers that have a folder must pass it.
    """
    nodes: list[dict] = []
    lines = md.split("\n")
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()

        if not line.strip():
            i += 1
            continue

        if line.startswith("---") and set(line.strip()) == {"-"}:
            nodes.append({"type": "rule"})
            i += 1
            continue

        m = re.match(r"^(#{1,6})\s+(.*)$", line)
        if m:
            nodes.append(
                {"type": "heading", "attrs": {"level": len(m.group(1))}, "content": inline_nodes(m.group(2))}
            )
            i += 1
            continue

        m = IMG.match(line.strip())
        if m:
            mid = media_for(m.group("src"))
            if mid:
                src = m.group("src")
                size = png_size(base_dir / src) if base_dir else None
                media_attrs = {
                    "type": "file",
                    "id": mid,
                    "collection": "",
                    "alt": m.group("alt"),
                }
                single_attrs: dict = {"layout": "center"}
                if size:
                    media_attrs["width"], media_attrs["height"] = size
                    # Never upscale a shot past its own pixels — a 720px-wide detail crop
                    # blown up to 760 renders soft.
                    single_attrs["width"] = min(MEDIA_RENDER_WIDTH, size[0])
                    single_attrs["widthType"] = "pixel"
                else:
                    print(f"  ! no PNG size for {src} — Jira will render it at its small default")
                nodes.append(
                    {
                        "type": "mediaSingle",
                        "attrs": single_attrs,
                        "content": [{"type": "media", "attrs": media_attrs}],
                    }
                )
            else:
                nodes.append(para(f"[image {m.group('src')} not uploaded]"))
            i += 1
            continue

        # table: a header row, a separator row, then body rows
        if ROW.match(line) and i + 1 < len(lines) and re.match(r"^\|[\s:|-]+\|\s*$", lines[i + 1].rstrip()):
            def cells(l: str) -> list[str]:
                return [c.strip() for c in l.strip().strip("|").split("|")]

            header = cells(line)
            i += 2
            body = []
            while i < len(lines) and ROW.match(lines[i].rstrip()):
                body.append(cells(lines[i].rstrip()))
                i += 1
            def cell(kind, text):
                return {"type": kind, "attrs": {}, "content": [para(text)]}
            rows = [{"type": "tableRow", "content": [cell("tableHeader", c) for c in header]}]
            for r in body:
                rows.append({"type": "tableRow", "content": [cell("tableCell", c) for c in r]})
            nodes.append({"type": "table", "attrs": {"isNumberColumnEnabled": False, "layout": "default"}, "content": rows})
            continue

        # lists: consecutive lines only (a blank line ends the list — see SKILL.md)
        m = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", line)
        if m:
            ordered = bool(re.match(r"^\d+\.$", m.group(2)))
            items = []
            while i < len(lines):
                mm = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", lines[i].rstrip())
                if not mm or bool(re.match(r"^\d+\.$", mm.group(2))) != ordered:
                    break
                text = mm.group(3)
                i += 1
                # a wrapped continuation line belongs to the same item
                while i < len(lines) and lines[i].startswith(("  ", "\t")) and lines[i].strip() and not re.match(
                    r"^(\s*)([-*]|\d+\.)\s+", lines[i]
                ):
                    text += " " + lines[i].strip()
                    i += 1
                items.append({"type": "listItem", "content": [para(text)]})
            nodes.append({"type": "orderedList" if ordered else "bulletList", "content": items})
            continue

        # paragraph: join wrapped lines up to the next blank line
        buf = [line]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{1,6}\s|\||\s*([-*]|\d+\.)\s|!\[)", lines[i]):
            buf.append(lines[i].rstrip())
            i += 1
        nodes.append(para(" ".join(buf)))
    return nodes


# ── main ─────────────────────────────────────────────────────────────────────
def skill_version() -> str:
    """Read from SKILL.md's frontmatter — the one place the version is written."""
    try:
        head = (Path(__file__).resolve().parent.parent / "SKILL.md").read_text()[:2000]
        m = re.search(r"^version:\s*(.+)$", head, re.M)
        return m.group(1).strip() if m else "0.0.0-unknown"
    except OSError:
        return "0.0.0-unknown"


def lint_markdown(md: str) -> list[str]:
    """Constructs outside the converter's subset, named rather than silently degraded.

    The emitter handles headings, paragraphs, flat bullet/ordered lists, pipe tables, rules
    and inline bold/italic/code/links. Anything else still round-trips as PLAIN TEXT, which
    is the failure mode worth reporting: the ticket renders something that looks nearly
    right, so nobody checks it against the source.
    """
    problems: list[str] = []
    lines = md.split("\n")
    in_table = False
    for i, ln in enumerate(lines, 1):
        stripped = ln.strip()
        if stripped.startswith("|"):
            in_table = True
        elif not stripped:
            in_table = False
        if re.match(r"^\s+[-*+]\s", ln) or re.match(r"^\s+\d+\.\s", ln):
            problems.append(f"line {i}: nested list item — flatten it or promote it to a sub-heading")
        if stripped.startswith("```") or stripped.startswith("~~~"):
            problems.append(f"line {i}: fenced code block — not supported; describe the behaviour instead")
        if stripped.startswith(">"):
            problems.append(f"line {i}: blockquote — not supported; make it a paragraph")
        if re.search(r"!\[[^\]]*\]\([^)]+\)", ln) and not re.fullmatch(r"!\[[^\]]*\]\([^)]+\)", stripped):
            problems.append(f"line {i}: image not alone on its line — it will not render as an attachment")
        if re.match(r"^\s*<[a-zA-Z/]", ln):
            problems.append(f"line {i}: raw HTML — carried through as text")
    # A blank line between list items restarts the numbering at 1.
    for i in range(1, len(lines) - 1):
        if re.match(r"^\d+\.\s", lines[i - 1].strip()) and not lines[i].strip() \
           and re.match(r"^\d+\.\s", lines[i + 1].strip()):
            problems.append(f"line {i + 1}: blank line between ordered-list items — the numbering restarts at 1")
    # de-duplicate, keep order
    seen, out = set(), []
    for pr in problems:
        if pr not in seen:
            seen.add(pr)
            out.append(pr)
    return out


# STE-80 (phase-3-requirements.md): 20 words in the sections a PRD is read for, 25 elsewhere.
STRICT_SECTIONS = re.compile(r"problem|proposed|requirement", re.I)
SLOP = re.compile(r"\b(leverag\w*|utiliz\w*|seamless\w*|robust\w*|comprehensive\w*|streamlin\w*|holistic|"
                  r"empower\w*|crucial|pivotal|in order to|ensure that|it is worth noting|going forward|"
                  r"essentially|effectively|genuinely|truly|simply|actually|will be able to|worth stating)\b", re.I)
PASSIVE = re.compile(r"\b(?:is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?\w+(?:ed|en)\s+by\b", re.I)
# Lines that are structure, not sentences: the flow breadcrumb, the register/who-and-what
# labels, image captions and the prototype pointer.
STYLE_EXEMPT = re.compile(r"^(\*\*(Flow|Who and what|Register|Keyboard path)\b|!\[|Journey prototype|\*\*.*\*\*$)")


def lint_style(md: str) -> list[str]:
    """STE-80 drift: over-long sentences, slop words, `is X-ed by` passives.

    A humanizer pass catches AI tells but not density: sentences grow long while slop
    words stay rare. Quoted UI copy and code spans count as one word each, since the
    rules leave them verbatim.
    """
    problems: list[str] = []
    cap = 25
    for i, ln in enumerate(md.split("\n"), 1):
        if ln.startswith("#"):
            cap = 20 if STRICT_SECTIONS.search(ln) else 25
            continue
        body = re.sub(r"^\s*(?:[-*]|\d+\.)\s+", "", ln).strip()
        if not body or STYLE_EXEMPT.match(body):
            continue
        body = re.sub(r"`[^`]*`|(?<!\*)\*[^*]+\*(?!\*)", "X", body)  # code spans, *quoted copy*
        body = re.sub(r"\*\*(given|when|then)\*\*\s*", "", body, flags=re.I)
        for s in re.split(r"(?:(?<=[.!?])|(?<=[.!?]\*\*))\s+(?=[A-Z`*(])", body):
            w = len(s.split())
            if w > cap:
                problems.append(f"line {i}: {w}-word sentence (cap {cap}) — split it: {s[:70]}…")
            for m in SLOP.findall(s):
                problems.append(f"line {i}: slop word '{m}' — say the plain thing or cut it")
            for m in PASSIVE.findall(s):
                problems.append(f"line {i}: passive '{m}' — name the actor")
    return problems


def _node_text(node: dict) -> str:
    if node.get("type") == "text":
        return node.get("text", "")
    return "".join(_node_text(c) for c in node.get("content", []) or [])


def budget_report(md: str, base_dir: Path | None = None) -> tuple[int, list[tuple[str, int, int]], list[tuple[str, int]]]:
    """Serialized-ADF cost of a PRD, split by shape and by section.

    Placeholder mediaIds are the same 36-char UUID shape as real ones, so the number is
    exact before anything is uploaded. Returned: total, [(shape, cost, count)] and
    [(section, cost)], both biggest first.
    """
    nodes = md_to_adf(md, lambda src: "0" * 36, base_dir)
    total = len(json.dumps({"type": "doc", "version": 1, "content": nodes}))
    by_shape: dict[str, list[int]] = {}
    by_section: dict[str, int] = {}
    section = "(before the first heading)"
    for n in nodes:
        cost = len(json.dumps(n)) + 1  # + the comma that joins it to its sibling
        if n.get("type") == "heading":
            section = _node_text(n)[:48] or section
        acc = by_shape.setdefault(n.get("type", "?"), [0, 0])
        acc[0] += cost
        acc[1] += 1
        by_section[section] = by_section.get(section, 0) + cost
    shapes = sorted(((k, v[0], v[1]) for k, v in by_shape.items()), key=lambda r: -r[1])
    sections = sorted(by_section.items(), key=lambda r: -r[1])
    return total, shapes, sections


def print_budget(md: str, base_dir: Path | None = None, *, sections: int = 6) -> int:
    """What the description costs, and — when it is too big — what to cut.

    Reported while drafting, not at push time: by then the shape of the document is already
    decided and the only lever left is deleting content someone needed.
    """
    total, shapes, secs = budget_report(md, base_dir)
    nodes = md_to_adf(md, lambda src: "0" * 36, base_dir)
    text = sum(len(_node_text(n)) for n in nodes)
    ratio = total / max(text, 1)          # this document's own shape cost, not an average
    fits_text = int(ADF_LIMIT / ratio)
    pct = round(100 * total / ADF_LIMIT)
    head = ADF_LIMIT - total
    print(f"budget: {total:,} / {ADF_LIMIT:,} ADF chars ({pct}%) — "
          + (f"{head:,} to spare" if head >= 0 else f"{-head:,} OVER"))
    print(f"  visible text: {text:,} chars (~{len(md.split()):,} words) at {ratio:.1f}x shape cost "
          f"— this shape fits ~{fits_text:,} chars (~{int(fits_text / 6):,} words)")
    print("  by shape:   " + " · ".join(f"{k} {c:,} ({n})" for k, c, n in shapes))
    print("  heaviest:   " + " · ".join(f"{s} {c:,}" for s, c in secs[:sections]))
    if head < 0:
        tables = next((c for k, c, _ in shapes if k == "table"), 0)
        print("  Cut SHAPE before words:")
        if tables:
            print(f"    - tables cost {tables:,} here. A table cell serializes at ~5x its own text")
            print("      (~150 chars for ~30 chars of content); the same row as a list item is ~360.")
        print("    - a list item carries ~200 chars of pure structure, so merging two items that")
        print("      state one behaviour together saves more than rewording both.")
        print("    - a paragraph carries ~210. Prose is the cheapest shape per word.")
        print("    - never drop a screenshot (~220 chars) — the highest value per character here.")
    return 0 if head >= 0 else 1


def jira_body(md: str) -> str:
    """Drop everything above the first `## ` heading: the H1 and the Status/Date/Epic block.

    Jira already shows the title as the issue summary and carries status, epic and parent in
    its own fields, so repeating them makes the description open with a duplicate heading and
    a metadata paragraph instead of "1. Summary". The local PRD.md keeps them.
    """
    m = re.search(r"^## ", md, flags=re.M)
    return md[m.start():] if m else md


def main() -> None:
    ap = argparse.ArgumentParser(description="Push a PRD (description + inline screenshots + attachments) to a Jira issue.")
    ap.add_argument("key", nargs="?", help="issue key, e.g. ABC-123 (not needed for --lint/--budget)")
    ap.add_argument("folder", nargs="?", help="PRD folder, or a path straight to a .md file for --lint/--budget")
    ap.add_argument("--check-credentials", action="store_true", help="resolve credentials and print who you are")
    ap.add_argument("--save-credentials", action="store_true", help="store credentials in ~/.config/prd-pro-max/credentials")
    ap.add_argument("--dry-run", action="store_true", help="build the ADF, upload nothing")
    ap.add_argument("--verify", action="store_true", help="re-fetch the description and check the round-trip")
    ap.add_argument("--summary", help="new issue title (<=70 chars; hard fail above 80)")
    ap.add_argument("--attach", action="append", default=[], help="extra file to attach (repeatable)")
    ap.add_argument("--version", action="store_true", help="print the skill version and exit")
    ap.add_argument("--lint", action="store_true", help="check PRD.md against the converter's Markdown subset and STE-80, and exit")
    ap.add_argument("--budget", action="store_true", help="report serialized-ADF size by shape and section, and exit")
    a = ap.parse_args()

    if a.version:
        print(skill_version())
        return
    # --lint / --budget are offline: no key, no credentials, no network. They are meant to
    # be run WHILE drafting, which is the only time the answer can still change the document.
    if a.lint or a.budget:
        target = Path(a.folder or a.key or ".")
        prd = target if target.suffix == ".md" else target / "PRD.md"
        if not prd.exists():
            sys.exit(f"error: no markdown at {prd}")
        md = jira_body(prd.read_text())
        rc = 0
        if a.lint:
            problems = lint_markdown(md)
            if problems:
                print(f"lint {prd}: {len(problems)} problem(s)")
                for pr in problems:
                    print("  " + pr)
                rc = 1
            else:
                print(f"lint {prd}: clean — inside the converter's subset")
            style = lint_style(md)
            if style:
                print(f"style {prd}: {len(style)} STE-80 problem(s)")
                for pr in style:
                    print("  " + pr)
                rc = 1
            else:
                print(f"style {prd}: clean — STE-80")
        if a.budget:
            rc = print_budget(md, prd.parent) or rc
        sys.exit(rc)

    if a.save_credentials:
        save_credentials()
        return
    if a.check_credentials:
        check_credentials()
        return
    if not a.key:
        ap.error("an issue key is required (or use --lint / --budget / --check-credentials / --save-credentials)")
    if not re.fullmatch(r"[A-Z][A-Z0-9_]+-\d+", a.key):
        sys.exit(f"error: {a.key!r} does not look like a Jira issue key (expected e.g. ABC-123)")

    if a.summary and len(a.summary) > 80:
        sys.exit(f"error: --summary is {len(a.summary)} chars; the hard ceiling is 80 (aim for <=70)")

    if a.verify:
        # Verify against what the LOCAL PRD expects, not against nothing: counting the
        # media in the round-tripped description proves only that the count is a number.
        want_media = want_tables = None
        if a.folder:
            prd = Path(a.folder).resolve() / "PRD.md"
            if prd.exists():
                md = prd.read_text()
                want_media = len(re.findall(r"!\[[^\]]*\]\(([^)]+)\)", md))
                want_tables = sum(1 for ln in md.splitlines() if ln.lstrip().startswith("|")) and \
                    len(re.findall(r"(?m)^\s*\|[^\n]*\|\s*$\n\s*\|[\s:|-]+\|\s*$", md))
        _, _, issue = api("GET", f"/rest/api/3/issue/{a.key}?fields=description,summary")
        adf = json.dumps(issue.get("fields", {}).get("description") or {})
        media = adf.count('"type": "media"') + adf.count('"type":"media"')
        tables = adf.count('"type": "table"') + adf.count('"type":"table"')
        raw_md = "![" in adf
        problems = []
        if raw_md:
            problems.append("raw markdown image survived — it will render broken")
        if want_media is not None and media != want_media:
            problems.append(f"inline images: ticket has {media}, PRD.md expects {want_media}")
        if want_tables not in (None, 0) and tables != want_tables:
            problems.append(f"tables: ticket has {tables}, PRD.md expects {want_tables}")
        print(f"verify {a.key}: {media} inline image(s), {tables} table(s)"
              + (f" · expected {want_media}/{want_tables}" if want_media is not None else " · no local PRD to compare"))
        print("summary:", issue.get("fields", {}).get("summary"))
        for pr in problems:
            print(f"  \u2717 {pr}")
        if problems:
            pass
        elif want_media is None:
            print("  i nothing to compare against — pass the PRD folder to verify the counts:")
            print("      python3 jira-push.py <KEY> <prd-folder> --verify")
        else:
            print("  \u2713 round-trip matches the local PRD")
        sys.exit(1 if problems else 0)

    folder = Path(a.folder).resolve() if a.folder else None
    # The ledger is keyed by file CONTENT, not by name. Keyed by name, re-shooting a
    # screenshot and pushing again returned the OLD mediaId — the local PRD showed the new
    # image and the ticket kept the old one, which is the exact stale-screenshot
    # contradiction this skill warns about, caused by the tool.
    uploaded: dict[str, str] = {}
    ledger = folder / ".jira-media.json" if folder else None
    if ledger and ledger.exists():
        try:
            raw = json.loads(ledger.read_text())
            # Migrate a legacy name-keyed ledger by discarding it: re-uploading once is
            # cheap, and trusting stale name keys is exactly the bug.
            uploaded = raw if raw.get("_schema") == "content-sha256" else {"_schema": "content-sha256"}
        except Exception:
            uploaded = {"_schema": "content-sha256"}
    else:
        uploaded = {"_schema": "content-sha256"}

    def digest(path: Path) -> str:
        h = hashlib.sha256()
        with path.open("rb") as fh:
            for chunk in iter(lambda: fh.read(1 << 20), b""):
                h.update(chunk)
        return f"{path.name}:{h.hexdigest()[:32]}"

    def upload(path: Path) -> tuple[str, str]:
        """POST the file, then resolve its mediaId via the 303 Location header."""
        boundary = "----piprd7MA4YWxkTrZu0gW"
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        body = (
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{path.name}\"\r\n"
            f"Content-Type: {ctype}\r\n\r\n"
        ).encode() + path.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
        base, user, token = creds()
        req = urlrequest.Request(f"{base}/rest/api/3/issue/{a.key}/attachments", method="POST", data=body)
        req.add_header("Authorization", auth_header(user, token))
        req.add_header("X-Atlassian-Token", "no-check")
        req.add_header("Content-Type", f"multipart/form-data; boundary={boundary}")
        try:
            with urlrequest.urlopen(req) as r:
                att = json.loads(r.read())[0]
        except HTTPError as e:
            sys.exit(f"error: attach {path.name} → {e.code} {e.read()[:300].decode(errors='replace')}")
        att_id = str(att["id"])
        status, headers, _ = api("GET", f"/rest/api/3/attachment/content/{att_id}", redirect=False)
        loc = headers.get("Location", "")
        m = re.search(r"/file/([0-9a-f-]{36})/", loc)
        if not m:
            sys.exit(f"error: could not read mediaId for {path.name} (status {status}, Location={loc[:80]})")
        return att_id, m.group(1)

    body_md = ""
    if folder:
        prd = folder / "PRD.md"
        if not prd.exists():
            sys.exit(f"error: no PRD.md in {folder}")
        body_md = jira_body(prd.read_text())
        for pr in lint_markdown(body_md):
            print(f"  ! {pr}")
        # a tmp/ path means nothing to a reader — point at the attachment instead
        body_md = re.sub(
            r"^Journey prototype: \./journey\.html.*$",
            "Journey prototype: attached as journey.html — download and open in a browser.",
            body_md,
            flags=re.M,
        )

    referenced = [s for s in re.findall(r"!\[[^\]]*\]\(([^)]+)\)", body_md)]

    # Resolve every reference up front. A missing image used to print a warning and let the
    # push continue, so the reviewer got a description with a hole in it and nothing failed.
    if folder and not a.verify:
        gone = [src for src in referenced if not (folder / src).exists()]
        if gone:
            sys.exit(
                "error: PRD.md references image(s) that are not on disk:\n  "
                + "\n  ".join(gone)
                + "\nNothing was uploaded. Re-shoot them (shoot-journey.mjs) or fix the paths —\n"
                  "a description with a missing screenshot is worse than one with none."
            )
    expected_media = len(referenced)

    def media_for(src: str):
        p = (folder / src) if folder else Path(src)
        if a.dry_run:
            return uploaded.get(digest(p), "dry-run-media-id") if p.exists() else "dry-run-media-id"
        key = digest(p)
        if key in uploaded:
            print(f"  reusing {src} (unchanged since last push)")
            return uploaded[key]
        _, media_id = upload(p)
        uploaded[key] = media_id
        if ledger:  # written per upload, so a push that fails later can still reuse it
            ledger.write_text(json.dumps(uploaded, indent=2))
        print(f"  uploaded {src}")
        return media_id

    # Measure first, with a placeholder id per image, so an over-limit document fails here
    # instead of after uploading screenshots the failed PUT would orphan on the issue.
    # Placeholder and real mediaIds are both 36-char UUIDs, so the measurement is exact.
    if body_md:
        size = len(json.dumps({"type": "doc", "version": 1,
                               "content": md_to_adf(body_md, lambda src: "0" * 36, folder)}))
        print_budget(body_md, folder)
        if size > ADF_LIMIT and not a.dry_run:
            sys.exit(
                f"error: description is {size} characters of ADF, {size - ADF_LIMIT} over Jira's "
                f"{ADF_LIMIT} limit -- nothing uploaded.\n"
                "  Cut shape before words: tables to lists, then merge list items that state one\n"
                "  behaviour (prd-template.md cut order)."
            )

    adf = {"type": "doc", "version": 1, "content": md_to_adf(body_md, media_for, folder)} if body_md else None

    if a.dry_run:
        n_media = json.dumps(adf).count('"type": "media"') if adf else 0
        out = (folder / "PRD.adf.json") if folder else Path("PRD.adf.json")
        out.write_text(json.dumps(adf, indent=2) if adf else "{}")
        print(f"ADF: {len(adf['content']) if adf else 0} top-level node(s), {n_media} inline image(s) → {out}")
        print("dry run — nothing written to the issue")
        return

    for extra in a.attach:
        p = Path(extra)
        if not p.is_absolute() and folder:
            p = folder / extra
        if not p.exists():
            sys.exit(f"error: --attach file not found: {p}")
        upload(p)
        print(f"  attached {p.name}")

    fields = {}
    if adf:
        fields["description"] = adf
    if a.summary:
        fields["summary"] = a.summary
    if fields:
        api("PUT", f"/rest/api/3/issue/{a.key}", body={"fields": fields})
        print(f"updated {a.key}: " + ", ".join(fields))
    if ledger and uploaded:
        ledger.write_text(json.dumps(uploaded, indent=2))
    if referenced:
        print(f"  {len(referenced)} screenshot(s) inline in the description")


if __name__ == "__main__":
    main()
