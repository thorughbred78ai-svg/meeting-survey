/* ============================================================
   reports.js - 報表模組
   功能：報表清單顯示、產生報表（骨架，假資料）
   TODO：報表產生演算法、PDF/Excel 匯出、範本設計
   ============================================================ */

(function () {
  const {dbGetAll, dbPut, dbDelete} = window.MS.DB;
  const {STORE_NAMES} = window.MS.Config;
  const {showToast, generateId, filterByKeyword, confirmAction, formatDateTime, todoBadge, debounce} = window.MS.Utils;

// 報表暫存於 settings store 中以 type='report' 區分（骨架階段簡化處理）
// TODO: 未來可視需求另建 reports 專屬 store
const STORE = STORE_NAMES.SETTINGS;

class ReportsModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.dataList = [];
    this.filteredList = [];
    this.keyword = '';

    // ---- 假資料（尚未寫入 DB，僅供畫面展示） ----
    this.mockReports = [
      { id: generateId(), name: '114年第一季會議調查總覽', type: '季報', createdAt: Date.now() - 86400000 * 10 },
      { id: generateId(), name: '再生水推動會議滿意度分析', type: '專案報表', createdAt: Date.now() - 86400000 * 3 },
    ];
  }

  /**
   * 初始化：目前直接使用假資料，未來改為從 DB 載入實際報表紀錄
   */
  async init() {
    // TODO: 改為從專屬 store 讀取已產生之報表清單
    this.dataList = this.mockReports;
    this.filteredList = this.dataList;
  }

  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-file-earmark-bar-graph"></i> 報表中心</h4>
          <nav class="breadcrumb">首頁 / 報表</nav>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="table-toolbar">
            <div class="input-group" style="max-width:320px;">
              <span class="input-group-text"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control" id="reportSearchInput" placeholder="搜尋報表名稱 / 類型" value="${this.keyword}">
            </div>
            <button class="btn btn-primary" id="reportGenerateBtn">
              <i class="bi bi-plus-lg"></i> 產生新報表 ${todoBadge('演算法待實作')}
            </button>
          </div>

          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>報表名稱</th>
                  <th>類型</th>
                  <th>建立時間</th>
                  <th class="text-end">操作</th>
                </tr>
              </thead>
              <tbody id="reportTableBody">${this.renderRows()}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  renderRows() {
    if (this.filteredList.length === 0) {
      return `<tr><td colspan="4"><div class="empty-state"><i class="bi bi-inbox"></i>尚無報表</div></td></tr>`;
    }
    return this.filteredList.map((item) => `
      <tr data-id="${item.id}">
        <td>${item.name}</td>
        <td><span class="badge bg-secondary">${item.type}</span></td>
        <td>${formatDateTime(item.createdAt)}</td>
        <td class="text-end row-actions">
          <button class="btn btn-sm btn-outline-secondary report-view-btn" title="檢視（TODO）"><i class="bi bi-eye"></i></button>
          <button class="btn btn-sm btn-outline-success report-export-btn" title="匯出（TODO）"><i class="bi bi-download"></i></button>
          <button class="btn btn-sm btn-outline-danger report-delete-btn"><i class="bi bi-trash"></i></button>
        </td>
      </tr>
    `).join('');
  }

  bindEvents() {
    document.getElementById('reportSearchInput')?.addEventListener('input', debounce((e) => this.search(e.target.value)));
    document.getElementById('reportGenerateBtn')?.addEventListener('click', () => this.save());

    document.getElementById('reportTableBody')?.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.report-view-btn')) {
        showToast('報表檢視功能尚未實作 (TODO)', 'warning');
      } else if (e.target.closest('.report-export-btn')) {
        showToast('報表匯出功能尚未實作 (TODO)', 'warning');
      } else if (e.target.closest('.report-delete-btn')) {
        this.delete(id);
      }
    });
  }

  /**
   * 產生新報表（TODO：實際報表產生演算法，目前僅示意）
   */
  save() {
    // TODO: 依選定的統計條件（時間區間/會議類型等）產生報表資料
    showToast('報表產生功能尚未實作 (TODO)', 'warning');
  }

  /**
   * 刪除報表
   * @param {string} id
   */
  delete(id) {
    if (!confirmAction('確定要刪除此報表嗎？')) return;
    // TODO: 串接實際刪除邏輯（目前僅操作前端假資料陣列）
    this.dataList = this.dataList.filter((d) => d.id !== id);
    this.filteredList = this.filteredList.filter((d) => d.id !== id);
    showToast('報表已刪除', 'warning');
    document.getElementById('reportTableBody').innerHTML = this.renderRows();
  }

  search(keyword) {
    this.keyword = keyword;
    this.filteredList = filterByKeyword(this.dataList, keyword, ['name', 'type']);
    document.getElementById('reportTableBody').innerHTML = this.renderRows();
  }

  async refresh() {
    await this.init();
    this.render();
    this.bindEvents();
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.reports = ReportsModule;
})();
