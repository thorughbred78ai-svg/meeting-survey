# API — meeting-survey

Base: `http://127.0.0.1:8895`（`PORT` 可改）。無驗證，僅本機。No auth; localhost only.

Stores: `attendees`, `meetingRooms`, `contacts`, `meetings`, `surveys`, `responses`, `settings`, `checkins`

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/` 及靜態路徑 | — | 前端頁面/靜態檔 |
| GET | `/api/health` | — | `{"ok":true,"service":"meeting-survey"}` |
| GET | `/api/stores/{store}` | — | 項目 JSON 陣列；未知 store 404 |
| GET | `/api/stores/{store}/{id}` | — | 單筆物件；不存在 404 |
| PUT | `/api/stores/{store}/{id}` | JSON 物件 | 存入後物件（`id` 強制為路徑 id）；非物件/非法 id 400 |
| DELETE | `/api/stores/{store}/{id}` | — | `{"ok":true}`（不存在亦回 ok） |
| DELETE | `/api/stores/{store}` | — | 清空 store，`{"ok":true}` |

範例 Example:
```bash
curl -X PUT http://127.0.0.1:8895/api/stores/meetings/m1 \
  -H 'Content-Type: application/json' -d '{"title":"範例會議"}'
curl http://127.0.0.1:8895/api/stores/meetings/m1
```
id 限 `[A-Za-z0-9_-]` 且 ≤200 字元；body 上限 10 MiB。資料存於 `MEETING_SURVEY_DATA`（預設 `data/`）下 `{store}.json`，原子寫入。
