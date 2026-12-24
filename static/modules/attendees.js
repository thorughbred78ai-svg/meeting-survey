/* ============================================================
   attendees.js - 出席者管理模組
   功能：清單顯示、搜尋、新增、修改、刪除（IndexedDB 實際存取）
   ============================================================ */

(function () {
  const {dbGetAll, dbPut, dbDelete, dbSeedIfEmpty} = window.MS.DB;
  const {STORE_NAMES} = window.MS.Config;
  const {showToast, generateId, filterByKeyword, confirmAction, todoBadge, debounce} = window.MS.Utils;

const STORE = STORE_NAMES.ATTENDEES;

class AttendeesModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.dataList = [];      // 完整資料
    this.filteredList = [];  // 搜尋後顯示用資料
    this.keyword = '';
    this.editingId = null;   // 目前編輯中的資料 id（null = 新增模式）
  }

  /**
   * 初始化：寫入假資料（若空）並載入清單
   */
  async init() {
    await dbSeedIfEmpty(STORE, [
      { id: generateId(), name: '王小明', dept: '水利工程科', title: '科長', email: 'ming@example.gov.tw', phone: '02-12345678',
        expertise: '地下水補注、伏流水工程', resume: '國立台灣大學土木工程博士，曾任水利署技正 8 年',
        plateNumber: 'ABC-1234', mealPref: '葷食', drinkPref: '無糖綠茶' },
      { id: generateId(), name: '陳美玲', dept: '下水道工程科', title: '技正', email: 'mei@example.gov.tw', phone: '02-12345679',
        expertise: '下水道系統規劃設計', resume: '國立成功大學環境工程碩士',
        plateNumber: 'DEF-5678', mealPref: '素食', drinkPref: '無糖豆漿' },
      { id: generateId(), name: '林大衛', dept: '資訊室', title: '專員', email: 'david@example.gov.tw', phone: '02-12345680',
        expertise: '物聯網監測系統、資料視覺化', resume: '國立清華大學資訊工程碩士',
        plateNumber: 'GHI-9012', mealPref: '不拘', drinkPref: '黑咖啡' },
    ]);
    await this.loadData();
  }

  /**
   * 從 IndexedDB 載入資料
   */
  async loadData() {
    this.dataList = await dbGetAll(STORE);
    this.filteredList = filterByKeyword(this.dataList, this.keyword, ['name', 'dept', 'title', 'email', 'expertise']);
  }

  /**
   * 渲染整體畫面（頁首 + 工具列 + 表格）
   */
  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-people"></i> 出席者管理</h4>
          <nav class="breadcrumb">首頁 / 出席者管理</nav>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="table-toolbar">
            <div class="input-group" style="max-width:320px;">
              <span class="input-group-text"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control" id="attendeeSearchInput" placeholder="搜尋姓名 / 單位 / 職稱" value="${this.keyword}">
            </div>
            <button class="btn btn-primary" id="attendeeAddBtn">
              <i class="bi bi-plus-lg"></i> 新增出席者
            </button>
          </div>

          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>單位</th>
                  <th>職稱</th>
                  <th>專長</th>
                  <th>Email</th>
                  <th>電話</th>
                  <th class="text-end">操作</th>
                </tr>
              </thead>
              <tbody id="attendeeTableBody">
                ${this.renderRows()}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 渲染表格資料列 HTML
   * @returns {string}
   */
  renderRows() {
    if (this.filteredList.length === 0) {
      return `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-inbox"></i>查無資料</div></td></tr>`;
    }
    return this.filteredList.map((item) => `
      <tr data-id="${item.id}">
        <td>${item.name}</td>
        <td>${item.dept ?? '-'}</td>
        <td>${item.title ?? '-'}</td>
        <td>${item.expertise ?? '-'}</td>
        <td>${item.email ?? '-'}</td>
        <td>${item.phone ?? '-'}</td>
        <td class="text-end row-actions">
          <button class="btn btn-sm btn-outline-secondary attendee-edit-btn"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger attendee-delete-btn"><i class="bi bi-trash"></i></button>
        </td>
      </tr>
    `).join('');
  }

  /**
   * 綁定畫面事件：搜尋、新增、編輯、刪除
   */
  bindEvents() {
    document.getElementById('attendeeSearchInput')?.addEventListener('input', debounce((e) => {
      this.search(e.target.value);
    }));

    document.getElementById('attendeeAddBtn')?.addEventListener('click', () => {
      this.openForm(null);
    });

    document.getElementById('attendeeTableBody')?.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.dataset.id;

      if (e.target.closest('.attendee-edit-btn')) {
        this.openForm(id);
      } else if (e.target.closest('.attendee-delete-btn')) {
        this.delete(id);
      }
    });
  }

  /**
   * 開啟新增／編輯表單 Modal
   * @param {string|null} id - null 為新增模式
   */
  openForm(id) {
    this.editingId = id;
    const item = id ? this.dataList.find((d) => d.id === id) : null;

    const modalTitle = document.getElementById('commonModalTitle');
    const modalBody = document.getElementById('commonModalBody');
    modalTitle.textContent = id ? '編輯出席者' : '新增出席者';

    modalBody.innerHTML = `
      <form id="attendeeForm" class="row g-3">
        <div class="col-md-6">
          <label class="form-label">姓名 <span class="text-danger">*</span></label>
          <input type="text" class="form-control" name="name" required value="${item?.name ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">單位</label>
          <input type="text" class="form-control" name="dept" value="${item?.dept ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">職稱</label>
          <input type="text" class="form-control" name="title" value="${item?.title ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">Email</label>
          <input type="email" class="form-control" name="email" value="${item?.email ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">電話</label>
          <input type="text" class="form-control" name="phone" value="${item?.phone ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">車牌號碼</label>
          <input type="text" class="form-control" name="plateNumber" placeholder="供停車證安排使用" value="${item?.plateNumber ?? ''}">
        </div>
        <div class="col-12">
          <label class="form-label">專長</label>
          <input type="text" class="form-control" name="expertise" placeholder="例如：地下水補注、下水道規劃設計" value="${item?.expertise ?? ''}">
        </div>
        <div class="col-12">
          <label class="form-label">學經歷</label>
          <textarea class="form-control" name="resume" rows="2" placeholder="學歷、曾任職務等背景資料">${item?.resume ?? ''}</textarea>
        </div>
        <div class="col-md-6">
          <label class="form-label">餐點喜好</label>
          <select class="form-select" name="mealPref">
            <option value="">未設定</option>
            <option value="葷食" ${item?.mealPref === '葷食' ? 'selected' : ''}>葷食</option>
            <option value="素食" ${item?.mealPref === '素食' ? 'selected' : ''}>素食</option>
            <option value="蛋奶素" ${item?.mealPref === '蛋奶素' ? 'selected' : ''}>蛋奶素</option>
            <option value="不拘" ${item?.mealPref === '不拘' ? 'selected' : ''}>不拘</option>
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">飲品喜好</label>
          <input type="text" class="form-control" name="drinkPref" placeholder="例如：無糖綠茶、黑咖啡" value="${item?.drinkPref ?? ''}">
        </div>
      </form>
    `;

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    const saveBtn = document.getElementById('commonModalSaveBtn');
    // 移除舊事件避免重複綁定
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.replaceWith(newSaveBtn);
    newSaveBtn.addEventListener('click', () => this.save(modal));
  }

  /**
   * 儲存表單資料（新增或更新）至 IndexedDB
   * @param {bootstrap.Modal} modal
   */
  async save(modal) {
    const form = document.getElementById('attendeeForm');
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const data = {
      id: this.editingId ?? generateId(),
      name: formData.get('name')?.trim(),
      dept: formData.get('dept')?.trim(),
      title: formData.get('title')?.trim(),
      email: formData.get('email')?.trim(),
      phone: formData.get('phone')?.trim(),
      plateNumber: formData.get('plateNumber')?.trim(),
      expertise: formData.get('expertise')?.trim(),
      resume: formData.get('resume')?.trim(),
      mealPref: formData.get('mealPref')?.trim(),
      drinkPref: formData.get('drinkPref')?.trim(),
    };

    try {
      await dbPut(STORE, data);
      showToast(this.editingId ? '出席者已更新' : '出席者已新增');
      modal.hide();
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }

  /**
   * 刪除指定出席者
   * @param {string} id
   */
  async delete(id) {
    if (!confirmAction('確定要刪除此出席者嗎？')) return;
    try {
      await dbDelete(STORE, id);
      showToast('出席者已刪除', 'warning');
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('刪除失敗', 'danger');
    }
  }

  /**
   * 依關鍵字搜尋並重新渲染表格
   * @param {string} keyword
   */
  search(keyword) {
    this.keyword = keyword;
    this.filteredList = filterByKeyword(this.dataList, keyword, ['name', 'dept', 'title', 'email', 'expertise']);
    document.getElementById('attendeeTableBody').innerHTML = this.renderRows();
  }

  /**
   * 重新載入資料並重繪畫面
   */
  async refresh() {
    await this.loadData();
    this.render();
    this.bindEvents();
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.attendees = AttendeesModule;
})();
