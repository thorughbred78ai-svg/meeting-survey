---
name: meeting-survey
description: 會議調查管理 Meeting Survey — manage attendees, meeting rooms, meetings, surveys, responses and check-ins via local REST API. Use when asked to query or update meeting/survey data. 查詢或更新會議/調查資料時使用。
---

# 會議調查管理 Meeting Survey

本機 Rust axum 服務（127.0.0.1:8895，socket activation、閒置 600 秒自動停），後端為通用 store CRUD 持久化，業務邏輯在前端。MIT，創作者 HHHuang。
Local Rust service; backend is generic store CRUD, business logic runs in the frontend.

## 啟動 Start
```bash
cargo build --release && ./target/release/meeting-survey
# or download the v1.0.0 Release binary; PORT / MEETING_SURVEY_DATA / IDLE_TIMEOUT_SECS supported
curl http://127.0.0.1:8895/api/health
```

## API（詳見 docs/API.md）
Stores：`attendees`、`meetingRooms`、`contacts`、`meetings`、`surveys`、`responses`、`settings`、`checkins`
| Method | Path | 說明 |
|---|---|---|
| GET | `/api/health` | `{"ok":true,"service":"meeting-survey"}` |
| GET | `/api/stores/{store}` | 該 store 全部項目陣列 |
| GET | `/api/stores/{store}/{id}` | 單筆（依 `id` 欄位） |
| PUT | `/api/stores/{store}/{id}` | 新增/覆寫單筆（JSON 物件，`id` 以路徑為準） |
| DELETE | `/api/stores/{store}/{id}` | 刪除單筆 |
| DELETE | `/api/stores/{store}` | 清空整個 store（危險，需確認） |

```bash
curl http://127.0.0.1:8895/api/stores/meetings
```

## 限制與安全 Limits & safety
- 僅綁 127.0.0.1、無登入驗證（Email/登入為 stub）；寫入/刪除/清空前應取得使用者確認。
- id 限英數與 `-_`、長度 ≤200；body 上限 10 MiB；未知 store 回 404。
- 資料可能含出席者個資，勿外傳或公開。
- No built-in MCP server; see `mcp/README.md`.
