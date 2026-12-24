/* ============================================================
   settings.js - 系統設定模組
   功能：系統基本設定表單（骨架），實際儲存邏輯已接 IndexedDB
   ============================================================ */

(function () {
  const {dbGetAll, dbPut} = window.MS.DB;
  const {STORE_NAMES} = window.MS.Config;
  const {showToast, todoBadge} = window.MS.Utils;

const STORE = STORE_NAMES.SETTINGS;
const SETTINGS_ID = 'system-settings'; // 系統設定固定使用單一筆資料

class SettingsModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.settings = {
      id: SETTINGS_ID,
      orgName: '○○縣政府水利處',
      orgAddress: '',
      orgPhone: '',
      adminName: '',
      adminTitle: '',
      adminExt: '',
      adminEmail: '',
      defaultReminderDays: 3,
      enableDarkModeDefault: false,
      surveyDeadlineDays: 7,
    };
  }

  /**
   * 初始化：載入既有設定（若無則使用預設值）
   */
  async init() {
    const all = await dbGetAll(STORE);
    const saved = all.find((s) => s.id === SETTINGS_ID);
    if (saved) {
      this.settings = { ...this.settings, ...saved };
    }
  }

  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-gear"></i> 系統設定</h4>
          <nav class="breadcrumb">首頁 / 系統設定</nav>
        </div>
      </div>

      <div class="row g-3">
        <div class="col-lg-7">
          <div class="card">
            <div class="card-header"><i class="bi bi-sliders"></i> 基本設定</div>
            <div class="card-body">
              <form id="settingsForm" class="row g-3">
                <div class="col-12">
                  <label class="form-label">機關名稱</label>
                  <input type="text" class="form-control" name="orgName" value="${this.settings.orgName}">
                </div>
                <div class="col-md-8">
                  <label class="form-label">機關地址</label>
                  <input type="text" class="form-control" name="orgAddress" value="${this.settings.orgAddress ?? ''}">
                </div>
                <div class="col-md-4">
                  <label class="form-label">機關總機</label>
                  <input type="text" class="form-control" name="orgPhone" value="${this.settings.orgPhone ?? ''}">
                </div>
                <div class="col-12"><hr class="my-1"></div>
                <div class="col-12">
                  <label class="form-label fw-bold mb-0">系統管理員窗口</label>
                </div>
                <div class="col-md-3">
                  <label class="form-label">姓名</label>
                  <input type="text" class="form-control" name="adminName" value="${this.settings.adminName ?? ''}">
                </div>
                <div class="col-md-3">
                  <label class="form-label">職稱</label>
                  <input type="text" class="form-control" name="adminTitle" value="${this.settings.adminTitle ?? ''}">
                </div>
                <div class="col-md-2">
                  <label class="form-label">分機</label>
                  <input type="text" class="form-control" name="adminExt" value="${this.settings.adminExt ?? ''}">
                </div>
                <div class="col-md-4">
                  <label class="form-label">Email</label>
                  <input type="email" class="form-control" name="adminEmail" value="${this.settings.adminEmail ?? ''}">
                </div>
                <div class="col-12"><hr class="my-1"></div>
                <div class="col-md-6">
                  <label class="form-label">調查預設期限（天）</label>
                  <input type="number" min="1" class="form-control" name="surveyDeadlineDays" value="${this.settings.surveyDeadlineDays}">
                </div>
                <div class="col-md-6">
                  <label class="form-label">到期提醒提前天數</label>
                  <input type="number" min="0" class="form-control" name="defaultReminderDays" value="${this.settings.defaultReminderDays}">
                  <div class="form-text">系統啟動時會自動檢查即將到期（未全數回覆）的調查，並跳出提醒。</div>
                </div>
                <div class="col-12 form-check form-switch">
                  <input class="form-check-input" type="checkbox" role="switch" name="enableDarkModeDefault" id="enableDarkModeDefault" ${this.settings.enableDarkModeDefault ? 'checked' : ''}>
                  <label class="form-check-label" for="enableDarkModeDefault">預設啟用深色模式</label>
                </div>
                <div class="col-12">
                  <button type="submit" class="btn btn-primary"><i class="bi bi-save"></i> 儲存設定</button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="card">
            <div class="card-header"><i class="bi bi-database"></i> 資料管理 ${todoBadge('進階功能待實作')}</div>
            <div class="card-body d-grid gap-2">
              <button class="btn btn-outline-secondary" id="exportDataBtn"><i class="bi bi-box-arrow-up"></i> 匯出所有資料（TODO）</button>
              <button class="btn btn-outline-secondary" id="importDataBtn"><i class="bi bi-box-arrow-in-down"></i> 匯入資料（TODO）</button>
              <button class="btn btn-outline-danger" id="resetDataBtn"><i class="bi bi-exclamation-triangle"></i> 清空所有資料（TODO）</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    document.getElementById('settingsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.save(e.target);
    });

    document.getElementById('exportDataBtn')?.addEventListener('click', () => {
      // TODO: 使用 SheetJS 匯出全部 Object Store 資料為 Excel/JSON
      showToast('匯出資料功能尚未實作 (TODO)', 'warning');
    });
    document.getElementById('importDataBtn')?.addEventListener('click', () => {
      // TODO: 讀取檔案並寫回對應 Object Store
      showToast('匯入資料功能尚未實作 (TODO)', 'warning');
    });
    document.getElementById('resetDataBtn')?.addEventListener('click', () => {
      // TODO: 清空所有 Object Store 前需二次確認並提醒風險
      showToast('清空資料功能尚未實作 (TODO)', 'danger');
    });
  }

  /**
   * 儲存系統設定至 IndexedDB
   * @param {HTMLFormElement} form
   */
  async save(form) {
    const formData = new FormData(form);
    this.settings = {
      id: SETTINGS_ID,
      orgName: formData.get('orgName')?.trim(),
      orgAddress: formData.get('orgAddress')?.trim(),
      orgPhone: formData.get('orgPhone')?.trim(),
      adminName: formData.get('adminName')?.trim(),
      adminTitle: formData.get('adminTitle')?.trim(),
      adminExt: formData.get('adminExt')?.trim(),
      adminEmail: formData.get('adminEmail')?.trim(),
      surveyDeadlineDays: Number(formData.get('surveyDeadlineDays')) || 7,
      defaultReminderDays: Number(formData.get('defaultReminderDays')) || 0,
      enableDarkModeDefault: formData.get('enableDarkModeDefault') === 'on',
    };

    try {
      await dbPut(STORE, this.settings);
      showToast('系統設定已儲存');
      // 設定變更（尤其到期提醒提前天數）後，立即重新檢查一次排程提醒
      window.MS.Modules.scheduler && new window.MS.Modules.scheduler().runDueJobsCheck();
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }

  delete() {
    // TODO: 系統設定模組無刪除功能，保留介面一致性
  }

  search() {
    // TODO: 系統設定模組無搜尋功能，保留介面一致性
  }

  async refresh() {
    await this.init();
    this.render();
    this.bindEvents();
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.settings = SettingsModule;
})();
