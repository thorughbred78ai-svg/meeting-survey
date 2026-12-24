/* ============================================================
   statistics.js - 統計報表模組
   功能：調查回收率分佈、會議室使用率（皆串接真實資料計算）、
        明細資料表（可搜尋）、匯出 Excel（SheetJS）
   ============================================================ */

(function () {
  const {dbGetAll} = window.MS.DB;
  const {STORE_NAMES, MEETING_STATUS_LABEL} = window.MS.Config;
  const {showToast, filterByKeyword, formatDateTime, formatDate, statusBadge, debounce} = window.MS.Utils;

class StatisticsModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.chartInstances = {}; // 存放多個 Chart.js 實例，供 refresh 銷毀重建
    this.surveyList = [];
    this.meetingList = [];
    this.roomList = [];
    this.keyword = '';
    this.filteredSurveyList = [];
  }

  /**
   * 初始化：載入調查、會議、會議室資料，供統計計算使用
   */
  async init() {
    [this.surveyList, this.meetingList, this.roomList] = await Promise.all([
      dbGetAll(STORE_NAMES.SURVEYS),
      dbGetAll(STORE_NAMES.MEETINGS),
      dbGetAll(STORE_NAMES.MEETING_ROOMS),
    ]);
    this.filteredSurveyList = filterByKeyword(this.surveyList, this.keyword, ['title', 'meetingTitle', 'roomName', 'contactName']);
  }

  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-bar-chart-line"></i> 統計報表</h4>
          <nav class="breadcrumb">首頁 / 統計報表</nav>
        </div>
        <button class="btn btn-outline-success btn-sm" id="statsExportBtn">
          <i class="bi bi-file-earmark-excel"></i> 匯出 Excel
        </button>
      </div>

      <div class="row g-3">
        <div class="col-12">
          <div class="card">
            <div class="card-header"><i class="bi bi-table"></i> 調查明細資料表</div>
            <div class="card-body">
              <div class="input-group input-group-sm mb-3" style="max-width:320px;">
                <span class="input-group-text"><i class="bi bi-search"></i></span>
                <input type="text" class="form-control" id="statsSearchInput" placeholder="搜尋調查名稱 / 會議 / 會議室 / 窗口" value="${this.keyword}">
              </div>
              <div class="table-responsive">
                <table class="table table-sm table-hover align-middle">
                  <thead>
                    <tr>
                      <th>調查名稱</th>
                      <th>對應會議</th>
                      <th>會議室</th>
                      <th>窗口</th>
                      <th>回收進度</th>
                      <th>截止日</th>
                      <th>狀態</th>
                    </tr>
                  </thead>
                  <tbody id="statsDetailTableBody">${this.renderDetailRows()}</tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="row g-3 mt-1">
        <div class="col-lg-6">
          <div class="card h-100">
            <div class="card-header"><i class="bi bi-pie-chart"></i> 調查回收率分佈</div>
            <div class="card-body">
              ${this.surveyList.some((s) => s.sentCount > 0)
                ? '<canvas id="statsPieChart" height="180"></canvas>'
                : '<div class="empty-state py-4"><i class="bi bi-inbox"></i>尚無已發送的調查</div>'}
            </div>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="card h-100">
            <div class="card-header"><i class="bi bi-bar-chart"></i> 會議室使用率</div>
            <div class="card-body">
              ${this.roomList.length > 0
                ? '<canvas id="statsBarChart" height="180"></canvas>'
                : '<div class="empty-state py-4"><i class="bi bi-inbox"></i>尚無會議室資料</div>'}
            </div>
          </div>
        </div>
      </div>
    `;

    this.renderCharts();
  }

  /**
   * 渲染明細資料表列
   * @returns {string}
   */
  renderDetailRows() {
    if (this.filteredSurveyList.length === 0) {
      return `<tr><td colspan="7"><div class="empty-state py-3"><i class="bi bi-inbox"></i>查無資料</div></td></tr>`;
    }
    return this.filteredSurveyList.map((s) => {
      const rate = s.sentCount > 0 ? Math.round((s.respondedCount / s.sentCount) * 100) : 0;
      return `
        <tr>
          <td>${s.title}</td>
          <td>${s.meetingTitle ?? '-'}</td>
          <td>${s.roomName || '-'}</td>
          <td>${s.contactName || '-'}</td>
          <td style="min-width:130px;">
            <div class="d-flex justify-content-between small mb-1">
              <span>${s.respondedCount ?? 0}/${s.sentCount ?? 0}</span><span>${rate}%</span>
            </div>
            <div class="progress" style="height:6px;"><div class="progress-bar" style="width:${rate}%"></div></div>
          </td>
          <td>${formatDateTime(s.deadline)}</td>
          <td>${statusBadge(s.status, MEETING_STATUS_LABEL[s.status] ?? s.status)}</td>
        </tr>
      `;
    }).join('');
  }

  /**
   * 計算「調查回收率分佈」：加總所有調查的發送人數／已回覆人數
   * @returns {{responded: number, pending: number}}
   */
  computeRecoveryStats() {
    const totalSent = this.surveyList.reduce((sum, s) => sum + (s.sentCount || 0), 0);
    const totalResponded = this.surveyList.reduce((sum, s) => sum + (s.respondedCount || 0), 0);
    const pending = Math.max(totalSent - totalResponded, 0);
    return { responded: totalResponded, pending };
  }

  /**
   * 計算「會議室使用率」：統計每間會議室被幾筆會議使用（依會議室名稱分組）
   * 未被任何會議使用的會議室也會列出（次數為 0），以完整反映使用狀況
   * @returns {{labels: Array<string>, counts: Array<number>}}
   */
  computeRoomUsageStats() {
    const countMap = new Map(this.roomList.map((r) => [r.name, 0]));
    this.meetingList.forEach((m) => {
      if (m.roomName && countMap.has(m.roomName)) {
        countMap.set(m.roomName, countMap.get(m.roomName) + 1);
      }
    });
    return { labels: [...countMap.keys()], counts: [...countMap.values()] };
  }

  /**
   * 繪製統計圖表（真實資料：調查回收率分佈、會議室使用率）
   */
  renderCharts() {
    if (typeof Chart === 'undefined') return;

    const pieCtx = document.getElementById('statsPieChart');
    if (pieCtx) {
      const { responded, pending } = this.computeRecoveryStats();
      this.chartInstances.pie?.destroy();
      this.chartInstances.pie = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
          labels: ['已回覆', '未回覆'],
          datasets: [{ data: [responded, pending], backgroundColor: ['#2563eb', '#e2e8f0'] }],
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
      });
    }

    const barCtx = document.getElementById('statsBarChart');
    if (barCtx) {
      const { labels, counts } = this.computeRoomUsageStats();
      this.chartInstances.bar?.destroy();
      this.chartInstances.bar = new Chart(barCtx, {
        type: 'bar',
        data: {
          labels,
          datasets: [{ label: '使用次數', data: counts, backgroundColor: '#2563eb' }],
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } },
      });
    }
  }

  bindEvents() {
    document.getElementById('statsExportBtn')?.addEventListener('click', () => this.exportExcel());
    document.getElementById('statsSearchInput')?.addEventListener('input', debounce((e) => this.search(e.target.value)));
  }

  /**
   * 將調查明細資料表匯出為 Excel（.xlsx），使用 SheetJS
   */
  exportExcel() {
    if (typeof XLSX === 'undefined') {
      showToast('Excel 匯出元件載入失敗，請確認網路連線後重新整理頁面', 'danger');
      return;
    }
    if (this.surveyList.length === 0) {
      showToast('目前尚無調查資料可匯出', 'warning');
      return;
    }

    const rows = this.surveyList.map((s) => {
      const rate = s.sentCount > 0 ? Math.round((s.respondedCount / s.sentCount) * 100) : 0;
      return {
        調查名稱: s.title,
        對應會議: s.meetingTitle || '-',
        會議室: s.roomName || '-',
        會議窗口: s.contactName || '-',
        發送人數: s.sentCount || 0,
        回覆人數: s.respondedCount || 0,
        回收率: `${rate}%`,
        截止日: s.deadline ? formatDateTime(s.deadline) : '-',
        狀態: MEETING_STATUS_LABEL[s.status] ?? s.status,
      };
    });

    try {
      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, '調查統計');
      XLSX.writeFile(workbook, `調查統計_${formatDate(Date.now())}.xlsx`);
      showToast('已匯出 Excel 檔案');
    } catch (err) {
      console.error(err);
      showToast('匯出失敗，請稍後再試', 'danger');
    }
  }

  /**
   * 依關鍵字搜尋調查明細（調查名稱／會議名稱／會議室／窗口）
   * @param {string} keyword
   */
  search(keyword) {
    this.keyword = keyword;
    this.filteredSurveyList = filterByKeyword(this.surveyList, keyword, ['title', 'meetingTitle', 'roomName', 'contactName']);
    document.getElementById('statsDetailTableBody').innerHTML = this.renderDetailRows();
  }

  async refresh() {
    await this.init();
    this.render();
    this.bindEvents();
  }

  save() {
    // TODO: 統計報表模組無新增功能，保留介面一致性
  }

  delete() {
    // TODO: 統計報表模組無刪除功能，保留介面一致性
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.statistics = StatisticsModule;
})();
