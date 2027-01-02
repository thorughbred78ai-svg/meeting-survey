# Taiwan Meeting Survey — Meetings, surveys and check-in in one system

> **Maintenance status: frozen / 維護狀態：凍結。** No new features; security/dependency fixes only. For active development see [taiwan-meetings-zh-tw](https://github.com/thorughbred78ai-svg/taiwan-meetings-zh-tw) (Traditional Chinese meetings app). 本專案已凍結新功能，僅修安全與依賴問題；現役開發請見 [taiwan-meetings-zh-tw](https://github.com/thorughbred78ai-svg/taiwan-meetings-zh-tw)。


> **Pain point:** Meeting admin spans forms, rooms and sign-in sheets. This manages meetings, surveys, check-in, rooms and statistics.

[English](#english) | [繁體中文](#zh-tw)

**One-line install:** `git clone https://github.com/thorughbred78ai-svg/meeting-survey && cd meeting-survey && cargo run --release → http://127.0.0.1:8895`

![screenshot](docs/screenshot.png)

**Ecosystem:** [Taiwan GIS AI](https://github.com/thorughbred78ai-svg/taiwan-gis-ai) · [Gov Data MCP](https://github.com/thorughbred78ai-svg/taiwan-gov-data-mcp) · [Showcase](https://thorughbred78ai-svg.github.io/)

---

<a id="zh-tw"></a>

# 會議調查管理系統 Meeting Survey System（Rust 版）

[![License: MIT OR Apache-2.0](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![Release](https://img.shields.io/github/v/release/thorughbred78ai-svg/meeting-survey)](https://github.com/thorughbred78ai-svg/meeting-survey/releases) [![Rust](https://img.shields.io/badge/Rust-axum-orange?logo=rust&logoColor=white)](https://www.rust-lang.org/)

![主畫面截圖 Screenshot](docs/screenshot.png)

**一行啟動 / Quick start：** `git clone https://github.com/thorughbred78ai-svg/meeting-survey.git && cd meeting-survey && cargo run --release`，然後開啟 <http://127.0.0.1:8895>。預編譯 binary（Linux x86_64）見 [Releases](https://github.com/thorughbred78ai-svg/meeting-survey/releases)。

[繁體中文](#繁體中文) | [English](#english)

## 繁體中文

會議調查管理系統：會議建立、出席者/會議窗口/會議室管理、調查問卷、出席者填答、現場 QRCode 簽到、統計報表與儀表板。

**創作者：HHHuang**，MIT OR Apache-2.0 雙授權（見 [LICENSE](LICENSE)）。

### 架構

- Rust axum 單一服務，前端靜態檔案（HTML/CSS/JS 模組）內嵌 binary
- 原純前端 IndexedDB 資料層改走後端 API，資料以 JSON 存於伺服器 `data/{store}.json`（原子寫入）
- 僅綁 `127.0.0.1:8895`，無登入驗證（原 auth 模組為 stub），僅供本機/內網使用；對外服務請自行加反向代理與驗證

```
src/main.rs     Rust axum 服務（靜態檔案 + /api/stores CRUD）
static/         前端（index.html、css/、js/（含 i18n.js 雙語切換）、modules/）
data/           執行期資料（gitignore，不入版控）
```

### 功能

- Dashboard 儀表板（統計卡、Chart.js 圖表、通知）
- 出席者管理、會議室管理、會議窗口：完整 CRUD + 搜尋
- 建立會議：CRUD，關聯會議室/窗口
- 調查管理：問卷 CRUD、題目編輯、回收統計
- 出席者填答頁（調查連結存取）、現場簽到頁（QRCode/連結存取）
- 統計報表、報表中心、系統設定、深色模式、RWD
- 繁體中文 / English 即時切換（右下角按鈕，偏好存於 localStorage；介面文字、placeholder、tooltip、結果表頭、錯誤/確認訊息、Chart.js 圖表標籤與 Excel 匯出表頭隨切換重繪；種子範例資料的人名、會議/調查標題、學經歷等專有名詞保留原文，產生的通知內容保留原文）
- 排程到期提醒檢查；Email/登入驗證為 stub（未串接實際寄信/驗證）

### 建置與執行

```bash
cargo build --release
./target/release/meeting-survey        # http://127.0.0.1:8895
PORT=9000 ./target/release/meeting-survey   # 自訂 port
MEETING_SURVEY_DATA=/path/to/data ./target/release/meeting-survey  # 自訂資料目錄
```

#### systemd socket activation（閒置自動停）

systemd user unit 範本見 `systemd/meeting-survey.service` 與
`systemd/meeting-survey.socket`。平時只有 socket 在監聽 `127.0.0.1:8895`，
第一個連線進來才啟動服務；閒置 `IDLE_TIMEOUT_SECS` 秒（預設 600）無請求，
程序自動退出釋放資源，下次連線再由 socket 喚醒（本機實測首次喚醒約 16ms）。

```bash
cp systemd/meeting-survey.service systemd/meeting-survey.socket ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user disable --now meeting-survey.service   # 不要 enable service 本身
systemctl --user enable --now meeting-survey.socket
curl http://127.0.0.1:8895/api/health                    # 觸發喚醒
```

- `IDLE_TIMEOUT_SECS=0` 可停用閒置退出；直接執行 binary（無 socket）時
  仍自行 bind `127.0.0.1:$PORT`，行為不變。
- 若要改回常駐：先 `systemctl --user disable --now meeting-survey.socket`，
  再 enable service，避免 socket 與服務同時 bind 同一 port。

### API

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/health` | 健康檢查 |
| GET | `/api/stores/{store}` | 該 store 全部資料 |
| GET | `/api/stores/{store}/{id}` | 單筆 |
| PUT | `/api/stores/{store}/{id}` | 新增/更新（JSON 物件，單筆上限 10MB） |
| DELETE | `/api/stores/{store}/{id}` | 刪除單筆 |
| DELETE | `/api/stores/{store}` | 清空 store |

store 白名單：`attendees`、`meetingRooms`、`contacts`、`meetings`、`surveys`、`responses`、`settings`、`checkins`；id 僅允許英數字與 `-_`（防路徑穿越）。

### 注意事項

- 前端 Bootstrap/Chart.js/FullCalendar/SheetJS 走 CDN，需網路；QRCode 元件為本機檔案
- 種子範例資料（出席者/窗口等）為示範用假資料（example.gov.tw），首次啟動自動寫入，可自行刪除
- 原機關標誌（LOGO）已移除，頁首改以文字標題呈現；本 repo 不含任何機關商標圖檔

### 記憶體分配器

全域分配器採 [mimalloc](https://github.com/microsoft/mimalloc)（feature `mimalloc`，預設啟用）；以 `cargo build --release --no-default-features` 可改回系統分配器。小型服務建議設定環境變數 `MIMALLOC_ARENA_EAGER_COMMIT=0` 降低閒置 RSS。

### Telegram 查詢與推播範例

Telegram 查詢與推播範例：[`telegram/`](telegram/) 內含 Python 標準函式庫 bot（指令查詢＋`/subscribe` 訂閱推播去重），token 只走環境變數、chat id 白名單，詳見 [telegram/README.md](telegram/README.md)。

## English

Meeting Survey Management System: meeting creation, attendee/meeting-contact/meeting-room management, survey questionnaires, attendee responses, on-site QR code check-in, statistics reports and dashboard.

**Creator: HHHuang**, MIT licensed (see [LICENSE](LICENSE)).

### Architecture

- A single Rust axum service; frontend static files (HTML/CSS/JS modules) are embedded in the binary
- The original pure-frontend IndexedDB data layer now goes through the backend API; data is stored as JSON in the server's `data/{store}.json` files (atomic writes)
- Binds only to `127.0.0.1:8895`, with no login authentication (the original auth module is a stub); for local/intranet use only — add your own reverse proxy and authentication for external service

```
src/main.rs     Rust axum service (static files + /api/stores CRUD)
static/         Frontend (index.html, css/, js/ (including i18n.js bilingual toggle), modules/)
data/           Runtime data (gitignored, not under version control)
```

### Features

- Dashboard (statistics cards, Chart.js charts, notifications)
- Attendee management, meeting room management, meeting contacts: full CRUD + search
- Create meetings: CRUD, linked to meeting rooms/contacts
- Survey management: questionnaire CRUD, question editing, response statistics
- Attendee response page (accessed via survey link), on-site check-in page (accessed via QR code/link)
- Statistics reports, report center, system settings, dark mode, responsive design
- Scheduled expiry-reminder checks; email/login authentication are stubs (not connected to real mail sending/authentication)
- Traditional Chinese / English instant toggle (button at bottom right; preference stored in localStorage; interface text, placeholders, tooltips, result table headers, error/confirmation messages, Chart.js chart labels and Excel export headers redraw on switching; proper nouns in the seed demo data such as personal names, meeting/survey titles and education/experience, and generated notice content, remain in the original language)

### Build and run

```bash
cargo build --release
./target/release/meeting-survey        # http://127.0.0.1:8895
PORT=9000 ./target/release/meeting-survey   # custom port
MEETING_SURVEY_DATA=/path/to/data ./target/release/meeting-survey  # custom data directory
```

#### systemd socket activation (idle auto-stop)

systemd user unit templates are in `systemd/meeting-survey.service` and
`systemd/meeting-survey.socket`. Normally only the socket listens on `127.0.0.1:8895`;
the service starts on the first connection; after `IDLE_TIMEOUT_SECS` seconds
(default 600) with no requests, the process exits automatically to release
resources, and the next connection wakes it via the socket (measured first
wake-up about 16ms locally).

```bash
cp systemd/meeting-survey.service systemd/meeting-survey.socket ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user disable --now meeting-survey.service   # do not enable the service itself
systemctl --user enable --now meeting-survey.socket
curl http://127.0.0.1:8895/api/health                    # trigger wake-up
```

- `IDLE_TIMEOUT_SECS=0` disables idle exit; when running the binary directly
  (without a socket) it still binds `127.0.0.1:$PORT` itself, unchanged.
- To return to always-on: first `systemctl --user disable --now meeting-survey.socket`,
  then enable the service, to avoid the socket and service binding the same port.

### API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/stores/{store}` | All data in that store |
| GET | `/api/stores/{store}/{id}` | Single record |
| PUT | `/api/stores/{store}/{id}` | Create/update (JSON object, single record max 10MB) |
| DELETE | `/api/stores/{store}/{id}` | Delete a single record |
| DELETE | `/api/stores/{store}` | Clear the store |

Store allowlist: `attendees`, `meetingRooms`, `contacts`, `meetings`,
`surveys`, `responses`, `settings`, `checkins`; ids may contain only
alphanumerics and `-_` (path-traversal prevention).

### Notes

- Frontend Bootstrap/Chart.js/FullCalendar/SheetJS load from CDN and need network access; the QRCode component is a local file
- Seed demo data (attendees/contacts, etc.) is fictitious demo data (example.gov.tw), written automatically on first start and deletable
- The original agency logo has been removed; the header now uses a text title; this repo contains no agency trademark images

### Memory allocator

The global allocator is [mimalloc](https://github.com/microsoft/mimalloc) (feature `mimalloc`, enabled by default); build with `cargo build --release --no-default-features` to return to the system allocator. For small services, setting the environment variable `MIMALLOC_ARENA_EAGER_COMMIT=0` is recommended to reduce idle RSS.

### Telegram query & push example

Telegram query & push example: [`telegram/`](telegram/) contains a standard-library Python bot (command queries plus `/subscribe` subscription pushes with dedup); token via environment only, chat-ID allow-list — see [telegram/README.md](telegram/README.md).

<!-- related-projects -->
## AI Agent / Skill / MCP

AI agent 可依 [`SKILL.md`](SKILL.md) 調用本專案 REST API（詳見 [`docs/API.md`](docs/API.md)）；MCP 映射說明見 [`mcp/README.md`](mcp/README.md)（未內建 MCP server）。
AI agents can use this project via [`SKILL.md`](SKILL.md) and its REST API ([`docs/API.md`](docs/API.md)); see [`mcp/README.md`](mcp/README.md) for MCP mapping (no built-in MCP server).

## 相關專案 / Related projects

- 台灣水資源開放系列入口 / Taiwan Water Open Series portal: https://github.com/thorughbred78ai-svg/taiwan-water-open-series
- 全部公開專案 / All public projects: https://github.com/thorughbred78ai-svg?tab=repositories
- 創作者 / Creator: HHHuang（MIT License）

## Bind address / 綁定位址

By default the server binds `127.0.0.1` on its default port. Set `PORT` to change the port, or `BIND_ADDR=host:port` to override the full bind address (e.g. `BIND_ADDR=127.0.0.1:9000`). If the address is already in use, the program prints an error and exits non-zero. Binding a non-loopback address exposes the service to your network — do so only intentionally.

預設綁定 `127.0.0.1` 與預設埠。可用 `PORT` 改埠，或以 `BIND_ADDR=host:port` 覆寫完整綁定位址（例如 `BIND_ADDR=127.0.0.1:9000`）。位址已被占用時，程式會印出錯誤並以非零狀態退出。綁定非 loopback 位址會將服務暴露於網路，請僅在有意為之時使用。

---

## Offline behaviour / 離線行為

- 繁體中文：本機服務與本機資料可離線使用，但前端 CDN 資源（函式庫/字型）需連網，離線時版面或部分前端功能可能降級；需查詢上游資料的功能在斷網時無法更新，不得把舊資料視為即時狀態。本套未提供 service worker 離線快取。
- English: The local service and local data work offline, but front-end CDN assets (libraries/fonts) need connectivity, so layout or some front-end features may degrade offline; features that query upstream data cannot update while disconnected, and stale data must not be treated as live. No service-worker offline cache is provided.

## Batch C flagship parity / 旗艦比照改版 (2026-12-31, unreleased / 未發布)

- 日夜主題：Primer 色票 + Linear 字體/圓角/陰影，右下角切換鈕（附加 CSS/JS，
  不改原版面結構與操作），localStorage `hhhuang-theme`，預設跟隨系統。
  Day/night Primer+Linear theme via additive CSS/JS; original layout/operations unchanged.
- 六語 UI（部分翻譯）：繁體中文/English/日本語/한국어/Français/Deutsch，
  僅 AI 狀態卡與主要文案；未譯內容維持繁中/英文並如實標示。README 另有
  ja/ko/fr/de 摘要存根（非全文）。Six-language UI is partial, labelled honestly.
- 本機 AI 狀態卡：`GET /api/ai/status`、`POST /api/ai/start|stop`（僅切換本服務
  AI 閘門，不啟停共用 Ollama）；負載/溫度自動降載（≥85°C 小模型、≥90°C 延後
  推論且不升級雲端）；讀不到負載/溫度 = `cannot_judge`，不代表閒置/安全。
  AI 輸出需專家最終判斷，不取代專業判斷。
- 證據/PMTiles 標示：`GET /api/evidence` 公布證據類別（observed/satellite/
  model/registry/statistics/cannot_judge）；本套非 GIS 圖磚服務，PMTiles 不適用，明示 cannot_judge，不假造。
- 離線行為：本機服務（127.0.0.1:8895）可離線啟動；CDN/圖磚/上游即時資料
  需連網，斷網時可能空白、缺漏或過期，不得視為即時或安全結論
  （cannot_judge ≠ 安全）。未提供 service worker（除非本套另有說明）。
  Offline: local service starts offline; CDN/tiles/upstream data need connectivity.
- 截圖：docs/screenshot.png（本批以本機 headless Chromium 重拍，見 FLAGSHIP-PARITY）。
- 授權/作者：MIT · HHHuang。無密鑰、無個資；金鑰一律由使用者本機填入。
