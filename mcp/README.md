# MCP — meeting-survey

本專案未內建 MCP server。AI agent 目前以 `SKILL.md` + REST API（`docs/API.md`）調用。
No built-in MCP server; use SKILL.md + REST API, or map endpoints with a generic HTTP-to-MCP wrapper (example below, not shipped/tested with this project).

建議 tool 映射 Suggested mapping:
- `meeting_survey_health` → GET `/api/health`
- `meeting_survey_list(store)` → GET `/api/stores/{store}`
- `meeting_survey_get(store, id)` → GET `/api/stores/{store}/{id}`
- `meeting_survey_put(store, id, item)` → PUT 同上（寫入前需使用者確認）
- `meeting_survey_delete(store, id)` → DELETE 同上（需使用者確認；不建議映射清空 store）

Wrapper 設定範例（依所用 wrapper 文件調整）：
```json
{"mcpServers":{"meeting-survey":{"command":"<http-to-mcp-wrapper>","args":["--base-url","http://127.0.0.1:8895"]}}}
```
服務僅綁 127.0.0.1 且無登入，勿將 wrapper 對外暴露；資料含個資時勿外傳。
