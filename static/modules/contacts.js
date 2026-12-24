/* ============================================================
   contacts.js - 會議窗口管理模組
   功能：清單顯示、搜尋、新增、修改、刪除（IndexedDB 實際存取）
   ============================================================ */

(function () {
  const {dbGetAll, dbPut, dbDelete, dbSeedIfEmpty} = window.MS.DB;
  const {STORE_NAMES} = window.MS.Config;
  const {showToast, generateId, filterByKeyword, confirmAction, debounce} = window.MS.Utils;

const STORE = STORE_NAMES.CONTACTS;

class ContactsModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.dataList = [];
    this.filteredList = [];
    this.keyword = '';
    this.editingId = null;
  }

  async init() {
    await dbSeedIfEmpty(STORE, [
      { id: generateId(), name: '張淑芬', org: '水利署第十河川局', title: '科長', role: '會議聯絡窗口', email: 'sf.chang@example.gov.tw', phone: '04-1234567' },
      { id: generateId(), name: '李國豪', org: '環保局', title: '技正', role: '會議聯絡窗口', email: 'gh.li@example.gov.tw', phone: '04-1234568' },
    ]);
    await this.loadData();
  }

  async loadData() {
    this.dataList = await dbGetAll(STORE);
    this.filteredList = filterByKeyword(this.dataList, this.keyword, ['name', 'org', 'title', 'role', 'email']);
  }

  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-person-lines-fill"></i> 會議窗口</h4>
          <nav class="breadcrumb">首頁 / 會議窗口</nav>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="table-toolbar">
            <div class="input-group" style="max-width:320px;">
              <span class="input-group-text"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control" id="contactSearchInput" placeholder="搜尋姓名 / 機關 / 角色" value="${this.keyword}">
            </div>
            <button class="btn btn-primary" id="contactAddBtn">
              <i class="bi bi-plus-lg"></i> 新增窗口
            </button>
          </div>

          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>所屬機關</th>
                  <th>職稱</th>
                  <th>角色</th>
                  <th>Email</th>
                  <th>電話</th>
                  <th class="text-end">操作</th>
                </tr>
              </thead>
              <tbody id="contactTableBody">${this.renderRows()}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  renderRows() {
    if (this.filteredList.length === 0) {
      return `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-inbox"></i>查無資料</div></td></tr>`;
    }
    return this.filteredList.map((item) => `
      <tr data-id="${item.id}">
        <td>${item.name}</td>
        <td>${item.org ?? '-'}</td>
        <td>${item.title ?? '-'}</td>
        <td>${item.role ?? '-'}</td>
        <td>${item.email ?? '-'}</td>
        <td>${item.phone ?? '-'}</td>
        <td class="text-end row-actions">
          <button class="btn btn-sm btn-outline-secondary contact-edit-btn"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger contact-delete-btn"><i class="bi bi-trash"></i></button>
        </td>
      </tr>
    `).join('');
  }

  bindEvents() {
    document.getElementById('contactSearchInput')?.addEventListener('input', debounce((e) => this.search(e.target.value)));
    document.getElementById('contactAddBtn')?.addEventListener('click', () => this.openForm(null));

    document.getElementById('contactTableBody')?.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.contact-edit-btn')) this.openForm(id);
      else if (e.target.closest('.contact-delete-btn')) this.delete(id);
    });
  }

  openForm(id) {
    this.editingId = id;
    const item = id ? this.dataList.find((d) => d.id === id) : null;

    document.getElementById('commonModalTitle').textContent = id ? '編輯會議窗口' : '新增會議窗口';
    document.getElementById('commonModalBody').innerHTML = `
      <form id="contactForm" class="row g-3">
        <div class="col-md-6">
          <label class="form-label">姓名 <span class="text-danger">*</span></label>
          <input type="text" class="form-control" name="name" required value="${item?.name ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">所屬機關</label>
          <input type="text" class="form-control" name="org" value="${item?.org ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">職稱</label>
          <input type="text" class="form-control" name="title" value="${item?.title ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">角色</label>
          <input type="text" class="form-control" name="role" value="${item?.role ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">Email</label>
          <input type="email" class="form-control" name="email" value="${item?.email ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">電話</label>
          <input type="text" class="form-control" name="phone" value="${item?.phone ?? ''}">
        </div>
      </form>
    `;

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    const saveBtn = document.getElementById('commonModalSaveBtn');
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.replaceWith(newSaveBtn);
    newSaveBtn.addEventListener('click', () => this.save(modal));
  }

  async save(modal) {
    const form = document.getElementById('contactForm');
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const data = {
      id: this.editingId ?? generateId(),
      name: formData.get('name')?.trim(),
      org: formData.get('org')?.trim(),
      title: formData.get('title')?.trim(),
      role: formData.get('role')?.trim(),
      email: formData.get('email')?.trim(),
      phone: formData.get('phone')?.trim(),
    };

    try {
      await dbPut(STORE, data);
      showToast(this.editingId ? '窗口資料已更新' : '窗口已新增');
      modal.hide();
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }

  async delete(id) {
    if (!confirmAction('確定要刪除此會議窗口嗎？')) return;
    try {
      await dbDelete(STORE, id);
      showToast('窗口已刪除', 'warning');
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('刪除失敗', 'danger');
    }
  }

  search(keyword) {
    this.keyword = keyword;
    this.filteredList = filterByKeyword(this.dataList, keyword, ['name', 'org', 'title', 'role', 'email']);
    document.getElementById('contactTableBody').innerHTML = this.renderRows();
  }

  async refresh() {
    await this.loadData();
    this.render();
    this.bindEvents();
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.contacts = ContactsModule;
})();
