/* ============================================================
   db.js - 資料存取層（Rust 後端 API 版）
   原 IndexedDB 通用 CRUD 改走 Rust axum 後端：
     GET    /api/stores/{store}        全部資料
     GET    /api/stores/{store}/{id}   單筆
     PUT    /api/stores/{store}/{id}   新增/更新（body 為 JSON 物件）
     DELETE /api/stores/{store}/{id}   刪除
     DELETE /api/stores/{store}        清空
   介面與原 IndexedDB 版相同，模組不需修改。
   資料存於伺服器 data/{store}.json。
   ============================================================ */

(function () {
  window.MS = window.MS || {};

  async function api(method, path, body) {
    const res = await fetch(path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (res.status === 404) return undefined;
    if (!res.ok) throw new Error(`[DB] ${method} ${path} 失敗: HTTP ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : undefined;
  }

  /** 初始化：確認後端可用 */
  async function openDatabase() {
    await api('GET', '/api/health');
    return true;
  }

  /** 新增或更新一筆資料（需含 id 欄位） */
  async function dbPut(storeName, data) {
    await api('PUT', `/api/stores/${encodeURIComponent(storeName)}/${encodeURIComponent(data.id)}`, data);
    return data;
  }

  /** 依 ID 取得單筆資料 */
  async function dbGet(storeName, id) {
    return api('GET', `/api/stores/${encodeURIComponent(storeName)}/${encodeURIComponent(id)}`);
  }

  /** 取得該 Store 全部資料 */
  async function dbGetAll(storeName) {
    return (await api('GET', `/api/stores/${encodeURIComponent(storeName)}`)) || [];
  }

  /** 依 ID 刪除資料 */
  async function dbDelete(storeName, id) {
    await api('DELETE', `/api/stores/${encodeURIComponent(storeName)}/${encodeURIComponent(id)}`);
  }

  /** 清空指定 Store */
  async function dbClear(storeName) {
    await api('DELETE', `/api/stores/${encodeURIComponent(storeName)}`);
  }

  /** 若 Store 為空，寫入種子資料 */
  async function dbSeedIfEmpty(storeName, seedData) {
    const existing = await dbGetAll(storeName);
    if (existing.length === 0 && seedData.length > 0) {
      for (const item of seedData) await dbPut(storeName, item);
    }
  }

  window.MS.DB = {
    openDatabase, dbPut, dbGet, dbGetAll, dbDelete, dbClear, dbSeedIfEmpty,
  };
})();
