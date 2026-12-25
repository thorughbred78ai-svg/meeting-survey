#!/usr/bin/env python3
"""Telegram query/push example for meeting-survey.

Standard library only, read-only queries against the local API. The bot
token is read from the environment and is never stored in this repository.
Only chat IDs listed in TELEGRAM_ALLOWED_CHAT_IDS may query or subscribe;
unauthorized chats can only use /id.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

API_BASE = os.environ.get("MEETING_SURVEY_API_BASE", "http://127.0.0.1:8895").rstrip("/")
STATE_PATH = Path(os.environ.get("TELEGRAM_STATE_PATH", "telegram_subscriptions.json"))
PUSH_INTERVAL_SECS = int(os.environ.get("TELEGRAM_PUSH_INTERVAL_SECS", "1800"))
MAX_MESSAGE = 3900
PUSH_HEADING = "🔔 新會議／調查／回覆"

HELP = """會議調查查詢 / Meeting survey
/status - 健康檢查與各 store 筆數
/meetings [關鍵字] - 會議清單（標題／日期）
/surveys [關鍵字] - 調查清單
/counts - 各 store 筆數（不列聯絡人／參加者明細）
/subscribe [關鍵字] - 訂閱新會議／調查／回覆推播
/unsubscribe、/subscriptions - 取消／查看訂閱
/id - 顯示 chat id（設定白名單用）
也可直接輸入：狀態、會議、調查
唯讀查詢；聯絡人、參加者、設定明細不經 Telegram 顯示。"""


def allowed_chat_ids() -> set[str]:
    raw = os.environ.get("TELEGRAM_ALLOWED_CHAT_IDS", "")
    return {part.strip() for part in raw.split(",") if part.strip()}


def is_authorized(chat_id: Any) -> bool:
    return str(chat_id) in allowed_chat_ids()


def api_get(path: str, params: dict[str, Any] | None = None) -> Any:
    url = API_BASE + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        body = resp.read().decode("utf-8")
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        return body.strip()


def clip(text: str) -> str:
    return text if len(text) <= MAX_MESSAGE else text[: MAX_MESSAGE - 20] + "\n…（已截斷）"


def item_id(item: dict[str, Any]) -> str:
    if item.get("_push_id"):
        return str(item["_push_id"])
    if item.get("id") is not None:
        return str(item["id"])
    raw = json.dumps(item, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def load_state() -> dict[str, Any]:
    if not STATE_PATH.exists():
        return {"subscriptions": {}}
    try:
        data = json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"subscriptions": {}}
    if not isinstance(data.get("subscriptions"), dict):
        data["subscriptions"] = {}
    return data


def save_state(state: dict[str, Any]) -> None:
    tmp = STATE_PATH.with_suffix(STATE_PATH.suffix + ".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(STATE_PATH)


def subscribe(chat_id: Any, keyword: str, state: dict[str, Any]) -> str:
    items = matching_items(keyword)
    state["subscriptions"][str(chat_id)] = {
        "keyword": keyword,
        "seen_ids": [item_id(item) for item in items],
    }
    save_state(state)
    scope = keyword or "全部"
    return f"已訂閱「{scope}」推播（目前 {len(items)} 筆作為基準，不補推舊資料）。"


def new_push_messages(state: dict[str, Any]) -> list[tuple[str, str]]:
    """Return (chat_id, text) for newly seen items; updates state (dedup)."""
    messages: list[tuple[str, str]] = []
    changed = False
    for chat_id, sub in list(state.get("subscriptions", {}).items()):
        keyword = str(sub.get("keyword") or "")
        items = matching_items(keyword)
        seen = set(sub.get("seen_ids") or [])
        fresh = [item for item in items if item_id(item) not in seen]
        if fresh:
            messages.append((chat_id, format_push(fresh, keyword)))
        sub["seen_ids"] = [item_id(item) for item in items]
        changed = True
    if changed:
        save_state(state)
    return messages


def handle_text(chat_id: Any, text: str, state: dict[str, Any]) -> str:
    text = (text or "").strip()
    if text in {"/id", "id"}:
        return f"chat id: {chat_id}\n請將此值加入 TELEGRAM_ALLOWED_CHAT_IDS 後重新啟動。"
    if not is_authorized(chat_id):
        return "未授權的 chat。請先傳 /id，並由管理者加入白名單。"
    if text in ALIASES:
        text = ALIASES[text]
    parts = text.split(maxsplit=1)
    command = parts[0].split("@", 1)[0].lower() if parts else ""
    arg = parts[1].strip() if len(parts) > 1 else ""
    try:
        if command in {"/start", "/help"}:
            return HELP
        if command == "/subscribe":
            return subscribe(chat_id, arg, state)
        if command == "/unsubscribe":
            existed = state["subscriptions"].pop(str(chat_id), None) is not None
            save_state(state)
            return "已取消訂閱。" if existed else "目前沒有訂閱。"
        if command == "/subscriptions":
            sub = state["subscriptions"].get(str(chat_id))
            return f"目前訂閱：{sub.get('keyword') or '全部'}" if sub else "目前沒有訂閱。"
        result = handle_command(command, arg)
        if result is not None:
            return result
    except Exception as exc:  # keep bot alive; never echo token-bearing URLs
        return f"查詢失敗：{type(exc).__name__}。請確認本機平台已啟動（{API_BASE}）。"
    return HELP


class Telegram:
    def __init__(self, token: str):
        self.base = f"https://api.telegram.org/bot{token}"

    def call(self, method: str, payload: dict[str, Any]) -> dict[str, Any]:
        req = urllib.request.Request(
            f"{self.base}/{method}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=40) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def send(self, chat_id: Any, text: str) -> None:
        self.call("sendMessage", {"chat_id": chat_id, "text": clip(text),
                                  "disable_web_page_preview": True})


def run_bot() -> int:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    if not token:
        print("TELEGRAM_BOT_TOKEN is required", file=sys.stderr)
        return 2
    if not allowed_chat_ids():
        print("TELEGRAM_ALLOWED_CHAT_IDS is empty; only /id will answer", file=sys.stderr)
    tg = Telegram(token)
    state = load_state()
    offset = 0
    next_push = time.monotonic() + PUSH_INTERVAL_SECS
    while True:
        try:
            data = tg.call("getUpdates", {"offset": offset, "timeout": 5})
            for update in data.get("result", []):
                offset = max(offset, int(update.get("update_id", 0)) + 1)
                message = update.get("message") or {}
                chat_id = (message.get("chat") or {}).get("id")
                if chat_id is not None and message.get("text"):
                    tg.send(chat_id, handle_text(chat_id, message["text"], state))
            if time.monotonic() >= next_push:
                for chat_id, text in new_push_messages(state):
                    if is_authorized(chat_id):
                        tg.send(chat_id, text)
                next_push = time.monotonic() + PUSH_INTERVAL_SECS
        except KeyboardInterrupt:
            return 0
        except Exception as exc:
            print(f"polling error: {type(exc).__name__}", file=sys.stderr)
            time.sleep(5)

STORES = ["attendees", "meetingRooms", "contacts", "meetings",
          "surveys", "responses", "settings", "checkins"]
ALIASES = {"狀態": "/status", "會議": "/meetings", "調查": "/surveys"}


def store_items(store: str) -> list[dict[str, Any]]:
    data = api_get(f"/api/stores/{store}")
    return data if isinstance(data, list) else []


def title_of(item: dict[str, Any]) -> str:
    for key in ("title", "name", "topic", "subject"):
        if item.get(key):
            return str(item[key])
    return f"#{item.get('id', '?')}"


def format_item(store: str, item: dict[str, Any]) -> str:
    when = item.get("date") or item.get("startTime") or item.get("start") or ""
    return f"• [{store}] {title_of(item)}" + (f"｜{when}" if when else "")


def format_list(store: str, items: list[dict[str, Any]], heading: str) -> str:
    if not items:
        return f"{heading}\n查無資料。"
    body = "\n".join(format_item(store, i) for i in items[:10])
    return clip(f"{heading}（共 {len(items)} 筆，顯示 {min(10, len(items))} 筆）\n{body}")


def format_counts(counts: dict[str, int]) -> str:
    lines = ["📊 各 store 筆數（不列個人明細）"]
    lines += [f"{name}：{counts.get(name, 0)}" for name in STORES]
    return "\n".join(lines)


def matching_items(keyword: str = "") -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for store in ("meetings", "surveys", "responses"):
        for item in store_items(store):
            if keyword and keyword not in title_of(item) and store != "responses":
                continue
            if keyword and store == "responses":
                continue
            entry = dict(item)
            entry["_store"] = store
            entry["_push_id"] = f"{store}:{item_id(item)}"
            out.append(entry)
    return out


def format_push(items: list[dict[str, Any]], keyword: str) -> str:
    body = "\n".join(format_item(str(i.get("_store", "")), i) for i in items[:10])
    return clip(f"{PUSH_HEADING}（{keyword or '全部'}，共 {len(items)} 筆）\n{body}")


def handle_command(command: str, arg: str) -> str | None:
    if command in {"/status", "/counts"}:
        health = api_get("/api/health")
        counts = {name: len(store_items(name)) for name in STORES}
        head = f"✅ {health.get('service', 'meeting-survey')} ok\n" if isinstance(health, dict) and health.get("ok") else ""
        return head + format_counts(counts)
    if command in {"/meetings", "/surveys"}:
        store = command[1:]
        items = store_items(store)
        if arg:
            items = [i for i in items if arg in title_of(i)]
        return format_list(store, items, "🗓 會議" if store == "meetings" else "📝 調查")
    return None


def self_test() -> int:
    os.environ["TELEGRAM_ALLOWED_CHAT_IDS"] = "123"
    state: dict[str, Any] = {"subscriptions": {}}
    assert "未授權" in handle_text(999, "/status", state)
    assert "123" in handle_text(123, "/id", state)
    assert "示範會議" in format_list("meetings", [{"id": 1, "title": "示範會議", "date": "2026-12-26"}], "會議")
    assert "meetings：2" in format_counts({"meetings": 2})
    print("self-test ok")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true", help="offline logic test")
    parser.add_argument("--dry-run", action="store_true",
                        help="query local API and print, no Telegram")
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    if args.dry_run:
        print(handle_command("/status", "") or HELP)
        return 0
    return run_bot()


if __name__ == "__main__":
    raise SystemExit(main())
