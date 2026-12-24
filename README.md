# 會議調查管理系統 Meeting Survey System（Rust 版）

會議調查管理系統：會議建立、出席者/會議窗口/會議室管理、調查問卷、出席者填答、現場 QRCode 簽到、統計報表與儀表板。

**創作者：HHHuang**，MIT 授權（見 [LICENSE](LICENSE)）。

## 架構

- Rust axum 單一服務，前端靜態檔案（HTML/CSS/JS 模組）內嵌 binary
- 原純前端 IndexedDB 資料層改走後端 API，資料以 JSON 存於伺服器 `data/{store}.json`（原子寫入）
- 僅綁 `127.0.0.1:8895`，無登入驗證（原 auth 模組為 stub），僅供本機/內網使用；對外服務請自行加反向代理與驗證

```
src/main.rs     Rust axum 服務（靜態檔案 + /api/stores CRUD）
static/         前端（index.html、css/、js/、modules/、assets/）
data/           執行期資料（gitignore，不入版控）
```

## 功能

- Dashboard 儀表板（統計卡、Chart.js 圖表、通知）
- 出席者管理、會議室管理、會議窗口：完整 CRUD + 搜尋
- 建立會議：CRUD，關聯會議室/窗口
- 調查管理：問卷 CRUD、題目編輯、回收統計
- 出席者填答頁（調查連結存取）、現場簽到頁（QRCode/連結存取）
- 統計報表、報表中心、系統設定、深色模式、RWD
- 排程到期提醒檢查；Email/登入驗證為 stub（未串接實際寄信/驗證）

## 建置與執行

```bash
cargo build --release
./target/release/meeting-survey        # http://127.0.0.1:8895
PORT=9000 ./target/release/meeting-survey   # 自訂 port
MEETING_SURVEY_DATA=/path/to/data ./target/release/meeting-survey  # 自訂資料目錄
```

systemd user service 範例：

```ini
[Unit]
Description=Meeting Survey System (Rust)
After=network.target

[Service]
WorkingDirectory=%h/projects/meeting-survey
ExecStart=%h/projects/meeting-survey/target/release/meeting-survey
Restart=on-failure

[Install]
WantedBy=default.target
```

## API

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/health` | 健康檢查 |
| GET | `/api/stores/{store}` | 該 store 全部資料 |
| GET | `/api/stores/{store}/{id}` | 單筆 |
| PUT | `/api/stores/{store}/{id}` | 新增/更新（JSON 物件，單筆上限 10MB） |
| DELETE | `/api/stores/{store}/{id}` | 刪除單筆 |
| DELETE | `/api/stores/{store}` | 清空 store |

store 白名單：`attendees`、`meetingRooms`、`contacts`、`meetings`、`surveys`、`responses`、`settings`、`checkins`；id 僅允許英數字與 `-_`（防路徑穿越）。

## 注意事項

- 前端 Bootstrap/Chart.js/FullCalendar/SheetJS 走 CDN，需網路；QRCode 元件為本機檔案
- 種子範例資料（出席者/窗口等）為示範用假資料（example.gov.tw），首次啟動自動寫入，可自行刪除
- `static/assets/` 機關 logo 商標歸原機關（桃園市政府/水務局）所有，程式碼 MIT 授權不及於商標；再散布請自行評估移除或取得授權
