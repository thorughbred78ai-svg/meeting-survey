# Telegram 查詢與推播範例 / Telegram query & push example

以 Python 標準函式庫（免安裝套件）串接本機 `meeting-survey` REST API（`http://127.0.0.1:8895`），提供 Telegram 指令查詢與訂閱推播。聯絡人、參加者與設定明細刻意不經 Telegram 顯示，僅回筆數；會議／調查僅顯示標題與日期欄位。

A standard-library-only Python example that connects this platform's local REST API (`http://127.0.0.1:8895`) to Telegram for command queries and subscription pushes. Contacts, attendees and settings are never shown via Telegram (counts only); meetings/surveys show title/date fields only.

## 安全 / Security

- Bot token 只從環境變數 `TELEGRAM_BOT_TOKEN` 讀取，**不要寫入 repo、不要貼到公開聊天室**。
- 只有 `TELEGRAM_ALLOWED_CHAT_IDS` 白名單內的 chat 可查詢與訂閱；未授權者僅能用 `/id` 取得自己的 chat id。
- 訂閱狀態存於本機 `telegram_subscriptions.json`（已列入 `telegram/.gitignore`），不含 token。
- 本範例僅做唯讀查詢，不經 Telegram 寫入或刪除資料。

The token is read only from `TELEGRAM_BOT_TOKEN`; never commit it. Only allow-listed chat IDs can query or subscribe; others can only use `/id`. Queries are read-only.

## 啟動 / Run

先啟動平台（`http://127.0.0.1:8895`），向 BotFather 建立自己的 bot，然後：

```bash
export TELEGRAM_BOT_TOKEN=<your-botfather-token>  # 勿寫入 repo
export TELEGRAM_ALLOWED_CHAT_IDS=<your-chat-id>  # 多個以逗號分隔
python3 telegram/bot.py
```

不知道 chat id 時，先只設 token 啟動，對 bot 傳 `/id`，再把回覆值加入白名單並重新啟動。

可選環境變數：`MEETING_SURVEY_API_BASE`（預設 `http://127.0.0.1:8895`）、`TELEGRAM_PUSH_INTERVAL_SECS`（推播檢查間隔，預設 1800 秒）、`TELEGRAM_STATE_PATH`。

## 指令 / Commands

| 指令 | 說明 |
|---|---|
| `/status` | 健康檢查與各 store 筆數 |
| `/meetings [關鍵字]` | 會議清單（標題／日期） |
| `/surveys [關鍵字]` | 調查清單 |
| `/counts` | 各 store 筆數（不列個人明細） |
| `/subscribe [關鍵字]` | 訂閱新會議／調查／回覆推播（不補推舊資料） |
| `/unsubscribe、/subscriptions` | 取消／查看訂閱 |
| `/id` | 顯示 chat id |

## 測試 / Test

```bash
python3 telegram/bot.py --self-test          # 離線邏輯測試
python3 -m unittest discover -s telegram -v  # 單元測試（含 mock 推播去重）
python3 telegram/bot.py --dry-run            # 查詢本機 API 並印出，不連 Telegram
```

## 限制 / Limitations

- 範例採 long polling、單機 JSON 狀態，適合個人／小規模使用；多人正式服務請改 webhook、資料庫與權限控管。
- 推播以資料 id（或 key＋雜湊）去重，訂閱當下資料為基準、不補推舊資料；平台未啟動時不會推播。
- 聯絡人、參加者與設定明細刻意不經 Telegram 顯示，僅回筆數；會議／調查僅顯示標題與日期欄位。
