/* ============================================================
   meetingrooms.js - 會議室管理模組
   功能：清單顯示、搜尋、新增、修改、刪除（IndexedDB 實際存取）
        ＋不可借用時段設定（快速規則 / 行事曆點選 / 原因記錄）
   ============================================================ */

(function () {
  const {dbGetAll, dbPut, dbDelete, dbSeedIfEmpty} = window.MS.DB;
  const {STORE_NAMES, MEETING_STATUS, MEETING_STATUS_LABEL} = window.MS.Config;
  const {showToast, generateId, filterByKeyword, confirmAction, formatWeekday, debounce} = window.MS.Utils;

const STORE = STORE_NAMES.MEETING_ROOMS;

// 時段標籤對照表
const TIME_RANGE_LABEL = { allday: '全天', morning: '上午', afternoon: '下午', evening: '夜間' };
// 快速設定星期對照表（僅支援週六=6 / 週日=0 / 每天=null）
const WEEKDAY_LABEL = { 6: '每週六', 0: '每週日', null: '每天' };

// 共用 Modal 預設 Footer（儲存表單用），設定不可借用時段時會暫時替換為單純關閉按鈕
const DEFAULT_MODAL_FOOTER = `
  <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">取消</button>
  <button type="button" class="btn btn-primary" id="commonModalSaveBtn">儲存</button>
`;

class MeetingRoomsModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.dataList = [];
    this.filteredList = [];
    this.keyword = '';
    this.editingId = null;
    this.blockCalendarInstance = null; // FullCalendar 實例（設定不可借用時段用）
    this.pendingParkingImage = '';     // 表單中暫存的停車資訊圖片（Base64 Data URL）
    this.selectedDates = new Set();    // 行事曆上目前已選取（尚未套用）的日期
    this.usageCalendarInstance = null; // 「使用行事曆」FullCalendar 實例
    this.meetingList = [];             // 會議清單，供「使用行事曆」計算候選/已確認時段
    this.surveyList = [];              // 調查清單，供「使用行事曆」判斷是否已確認會議時段
  }

  /**
   * 初始化：寫入假資料（若空）並載入清單
   */
  async init() {
    await dbSeedIfEmpty(STORE, [
      { id: generateId(), name: '第一會議室', location: '本館 3F', capacity: 20, equipment: '投影機、視訊設備', managerName: '黃志成', managerPhone: '02-11112222', parkingInfo: '本館地下停車場，憑會議通知單可折抵2小時', blockedSlots: [] },
      { id: generateId(), name: '第二會議室', location: '本館 5F', capacity: 12, equipment: '電視螢幕', managerName: '黃志成', managerPhone: '02-11112222', parkingInfo: '本館地下停車場，憑會議通知單可折抵2小時', blockedSlots: [] },
      { id: generateId(), name: '第三會議室（視訊）', location: '別館 2F', capacity: 30, equipment: '雙螢幕視訊系統', managerName: '吳佳蓉', managerPhone: '02-33334444', parkingInfo: '別館路邊臨停格，數量有限建議搭乘大眾運輸', blockedSlots: [] },
      { id: generateId(), name: '大禮堂', location: '本館 1F', capacity: 150, equipment: '音響、舞台燈光', managerName: '吳佳蓉', managerPhone: '02-33334444', parkingInfo: '本館地下停車場，憑會議通知單可折抵2小時', blockedSlots: [] },
    ]);
    await this.loadData();
  }

  async loadData() {
    [this.dataList, this.meetingList, this.surveyList] = await Promise.all([
      dbGetAll(STORE),
      dbGetAll(STORE_NAMES.MEETINGS),
      dbGetAll(STORE_NAMES.SURVEYS),
    ]);
    this.filteredList = filterByKeyword(this.dataList, this.keyword, ['name', 'location', 'equipment', 'managerName']);
  }

  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-building"></i> 會議室管理</h4>
          <nav class="breadcrumb">首頁 / 會議室管理</nav>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="table-toolbar">
            <div class="input-group" style="max-width:320px;">
              <span class="input-group-text"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control" id="roomSearchInput" placeholder="搜尋名稱 / 位置 / 設備" value="${this.keyword}">
            </div>
            <button class="btn btn-primary" id="roomAddBtn">
              <i class="bi bi-plus-lg"></i> 新增會議室
            </button>
          </div>

          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>會議室名稱</th>
                  <th>位置</th>
                  <th>容納人數</th>
                  <th>設備</th>
                  <th>管理者</th>
                  <th>不可借用設定</th>
                  <th class="text-end">操作</th>
                </tr>
              </thead>
              <tbody id="roomTableBody">${this.renderRows()}</tbody>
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
    return this.filteredList.map((item) => {
      const ruleCount = item.blockedSlots?.length ?? 0;
      return `
      <tr data-id="${item.id}">
        <td>${item.name}</td>
        <td>${item.location ?? '-'}</td>
        <td>${item.capacity ?? '-'} 人</td>
        <td>${item.equipment ?? '-'}</td>
        <td>${item.managerName ?? '-'}${item.managerPhone ? `<br><small class="text-muted">${item.managerPhone}</small>` : ''}</td>
        <td>
          ${ruleCount > 0
            ? `<span class="badge bg-warning text-dark"><i class="bi bi-calendar-x"></i> ${ruleCount} 項限制</span>`
            : `<span class="text-muted small">未設定</span>`}
        </td>
        <td class="text-end row-actions">
          <button class="btn btn-sm btn-outline-primary room-usage-btn" title="查看使用行事曆"><i class="bi bi-calendar-week"></i></button>
          <button class="btn btn-sm btn-outline-warning room-block-btn" title="設定不可借用時段"><i class="bi bi-calendar-x"></i></button>
          <button class="btn btn-sm btn-outline-secondary room-edit-btn" title="編輯"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger room-delete-btn" title="刪除"><i class="bi bi-trash"></i></button>
        </td>
      </tr>
    `;
    }).join('');
  }

  bindEvents() {
    document.getElementById('roomSearchInput')?.addEventListener('input', debounce((e) => this.search(e.target.value)));
    document.getElementById('roomAddBtn')?.addEventListener('click', () => this.openForm(null));

    document.getElementById('roomTableBody')?.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.room-edit-btn')) this.openForm(id);
      else if (e.target.closest('.room-delete-btn')) this.delete(id);
      else if (e.target.closest('.room-block-btn')) this.openBlockedSlotsModal(id);
      else if (e.target.closest('.room-usage-btn')) this.openUsageCalendarModal(id);
    });
  }

  /**
   * 開啟新增／編輯表單 Modal
   * @param {string|null} id
   */
  openForm(id) {
    this.editingId = id;
    const item = id ? this.dataList.find((d) => d.id === id) : null;

    // 確保 Footer 為預設的取消/儲存按鈕（可能先前開過不可借用時段設定視窗）
    document.getElementById('commonModalFooter').innerHTML = DEFAULT_MODAL_FOOTER;

    document.getElementById('commonModalTitle').textContent = id ? '編輯會議室' : '新增會議室';
    document.getElementById('commonModalBody').innerHTML = `
      <form id="roomForm" class="row g-3">
        <div class="col-md-6">
          <label class="form-label">會議室名稱 <span class="text-danger">*</span></label>
          <input type="text" class="form-control" name="name" required value="${item?.name ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">位置</label>
          <input type="text" class="form-control" name="location" value="${item?.location ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">容納人數</label>
          <input type="number" min="1" class="form-control" name="capacity" value="${item?.capacity ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">設備</label>
          <input type="text" class="form-control" name="equipment" value="${item?.equipment ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">管理者姓名</label>
          <input type="text" class="form-control" name="managerName" value="${item?.managerName ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">管理者電話</label>
          <input type="text" class="form-control" name="managerPhone" value="${item?.managerPhone ?? ''}">
        </div>
        <div class="col-12">
          <label class="form-label">停車資訊</label>
          <input type="text" class="form-control" name="parkingInfo" placeholder="例如：本館地下停車場，憑會議通知單可折抵2小時" value="${item?.parkingInfo ?? ''}">
        </div>
        <div class="col-12">
          <label class="form-label">停車資訊圖片（選填，例如停車場配置圖或位置示意圖）</label>
          <input type="file" class="form-control" id="parkingImageInput" accept="image/*">
          <div class="form-text">建議圖片檔案小於 2MB，避免佔用過多本機儲存空間。</div>
          <div id="parkingImagePreviewWrapper" class="mt-2">${this.renderParkingImagePreview(item?.parkingImage)}</div>
        </div>
      </form>
    `;

    this.pendingParkingImage = item?.parkingImage ?? '';

    document.getElementById('parkingImageInput').addEventListener('change', (e) => this.handleParkingImageSelect(e));
    document.getElementById('parkingImagePreviewWrapper').addEventListener('click', (e) => {
      if (e.target.closest('.parking-image-remove-btn')) this.removeParkingImage();
    });

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    const saveBtn = document.getElementById('commonModalSaveBtn');
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.replaceWith(newSaveBtn);
    newSaveBtn.addEventListener('click', () => this.save(modal));
  }

  /**
   * 渲染停車資訊圖片預覽（若有）
   * @param {string} imageDataUrl
   * @returns {string}
   */
  renderParkingImagePreview(imageDataUrl) {
    if (!imageDataUrl) {
      return `<span class="text-muted small">尚未上傳圖片</span>`;
    }
    return `
      <div class="d-flex align-items-start gap-2">
        <img src="${imageDataUrl}" alt="停車資訊圖片" style="max-width:220px; max-height:160px; object-fit:contain;" class="border rounded">
        <button type="button" class="btn btn-sm btn-outline-danger parking-image-remove-btn"><i class="bi bi-trash"></i> 移除圖片</button>
      </div>
    `;
  }

  /**
   * 使用者選取停車資訊圖片檔案：讀取為 Base64 存於暫存變數，並更新預覽
   * @param {Event} e
   */
  handleParkingImageSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast('圖片檔案較大（超過 2MB），仍會繼續上傳，但建議壓縮後再上傳', 'warning');
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.pendingParkingImage = reader.result;
      document.getElementById('parkingImagePreviewWrapper').innerHTML = this.renderParkingImagePreview(this.pendingParkingImage);
    };
    reader.onerror = () => showToast('圖片讀取失敗，請重新選擇', 'danger');
    reader.readAsDataURL(file);
  }

  /**
   * 移除目前已選取／已儲存的停車資訊圖片
   */
  removeParkingImage() {
    this.pendingParkingImage = '';
    const fileInput = document.getElementById('parkingImageInput');
    if (fileInput) fileInput.value = '';
    document.getElementById('parkingImagePreviewWrapper').innerHTML = this.renderParkingImagePreview('');
  }

  async save(modal) {
    const form = document.getElementById('roomForm');
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const existing = this.editingId ? this.dataList.find((d) => d.id === this.editingId) : null;
    const data = {
      id: this.editingId ?? generateId(),
      name: formData.get('name')?.trim(),
      location: formData.get('location')?.trim(),
      capacity: Number(formData.get('capacity')) || 0,
      equipment: formData.get('equipment')?.trim(),
      managerName: formData.get('managerName')?.trim(),
      managerPhone: formData.get('managerPhone')?.trim(),
      parkingInfo: formData.get('parkingInfo')?.trim(),
      parkingImage: this.pendingParkingImage ?? '',
      blockedSlots: existing?.blockedSlots ?? [], // 新增/編輯基本資料不影響已設定的不可借用規則
    };

    try {
      await dbPut(STORE, data);
      showToast(this.editingId ? '會議室已更新' : '會議室已新增');
      modal.hide();
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }

  async delete(id) {
    if (!confirmAction('確定要刪除此會議室嗎？相關不可借用設定也會一併刪除。')) return;
    try {
      await dbDelete(STORE, id);
      showToast('會議室已刪除', 'warning');
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('刪除失敗', 'danger');
    }
  }

  search(keyword) {
    this.keyword = keyword;
    this.filteredList = filterByKeyword(this.dataList, keyword, ['name', 'location', 'equipment', 'managerName']);
    document.getElementById('roomTableBody').innerHTML = this.renderRows();
  }

  async refresh() {
    await this.loadData();
    this.render();
    this.bindEvents();
  }

  /* ============================================================
     以下為「不可借用時段設定」相關功能
     ============================================================ */

  /**
   * 開啟不可借用時段設定 Modal（快速規則 + 行事曆點選 + 規則清單）
   * @param {string} id - 會議室 id
   */
  openBlockedSlotsModal(id) {
    const room = this.dataList.find((r) => r.id === id);
    if (!room) return;
    room.blockedSlots = room.blockedSlots ?? [];
    this.blockRoomId = id;
    this.selectedDates = new Set(); // 每次開啟 Modal 重置已選日期

    document.getElementById('commonModalTitle').textContent = `設定不可借用時段 - ${room.name}`;
    document.getElementById('commonModalBody').innerHTML = `
      <div class="mb-3">
        <label class="form-label fw-bold">快速設定</label>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <div class="btn-group" role="group">
            <input type="checkbox" class="btn-check" id="qkSat" autocomplete="off">
            <label class="btn btn-outline-secondary btn-sm" for="qkSat">週六</label>
            <input type="checkbox" class="btn-check" id="qkSun" autocomplete="off">
            <label class="btn btn-outline-secondary btn-sm" for="qkSun">週日</label>
          </div>
          <select class="form-select form-select-sm" style="width:110px;" id="qkTimeRange">
            <option value="allday">全天</option>
            <option value="morning">上午</option>
            <option value="afternoon">下午</option>
            <option value="evening">夜間</option>
          </select>
          <input type="text" class="form-control form-control-sm" style="width:200px;" id="qkReason" placeholder="原因，例如：例假日、防汛開設">
          <button class="btn btn-primary btn-sm" id="qkAddBtn"><i class="bi bi-plus-lg"></i> 新增規則</button>
        </div>
        <div class="form-text">未勾選週六/週日時，規則將套用於「每天」。</div>
      </div>

      <div class="mb-2">
        <label class="form-label fw-bold">行事曆選取（可點選多個日期）</label>
        <div id="roomBlockCalendar"></div>
      </div>

      <div class="mb-3 p-2 border rounded bg-light">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span>已選擇 <strong id="selectedDatesCount">0</strong> 天</span>
          <button class="btn btn-sm btn-outline-secondary" id="clearSelectionBtn">清除選擇</button>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <div class="btn-group" role="group">
            <input type="checkbox" class="btn-check" id="dsMorning" autocomplete="off">
            <label class="btn btn-outline-secondary btn-sm" for="dsMorning">上午</label>
            <input type="checkbox" class="btn-check" id="dsAfternoon" autocomplete="off">
            <label class="btn btn-outline-secondary btn-sm" for="dsAfternoon">下午</label>
            <input type="checkbox" class="btn-check" id="dsEvening" autocomplete="off">
            <label class="btn btn-outline-secondary btn-sm" for="dsEvening">夜間</label>
          </div>
          <input type="text" class="form-control form-control-sm" style="width:200px;" id="dsReason" placeholder="原因，例如：清潔保養">
          <button class="btn btn-primary btn-sm" id="dsApplyBtn"><i class="bi bi-check2"></i> 套用設定</button>
        </div>
        <div class="form-text">先在上方行事曆點選一個或多個日期（可複選），再勾選欲封鎖的時段並填寫原因後套用。三個時段皆未勾選時視為「全天」。</div>
      </div>

      <div>
        <label class="form-label fw-bold">目前設定清單</label>
        <div id="blockedRulesList">${this.renderBlockedRulesList(room)}</div>
      </div>
    `;

    // 此 Modal 為即時操作，不需要「儲存」按鈕，改為單一「關閉」
    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    // 等待 Modal 完全顯示後才初始化行事曆，避免寬度計算錯誤
    modalEl.addEventListener('shown.bs.modal', () => this.renderBlockCalendar(room), { once: true });

    document.getElementById('qkAddBtn').addEventListener('click', () => this.addQuickRule(room));
    document.getElementById('clearSelectionBtn').addEventListener('click', () => this.clearDateSelection());
    document.getElementById('dsApplyBtn').addEventListener('click', () => this.applyDateSelection(room));
    document.getElementById('blockedRulesList').addEventListener('click', (e) => {
      const btn = e.target.closest('.block-rule-delete-btn');
      if (btn) this.deleteBlockedRule(room, btn.dataset.ruleId);
    });
  }

  /**
   * 渲染規則清單 HTML
   * @param {Object} room
   * @returns {string}
   */
  renderBlockedRulesList(room) {
    if (!room.blockedSlots || room.blockedSlots.length === 0) {
      return `<div class="empty-state py-3"><i class="bi bi-calendar-check"></i>尚未設定任何不可借用規則</div>`;
    }
    return `
      <ul class="list-group">
        ${room.blockedSlots.map((rule) => `
          <li class="list-group-item d-flex justify-content-between align-items-center">
            <span>
              <span class="badge ${rule.kind === 'date' ? 'bg-danger' : 'bg-warning text-dark'} me-2">
                ${rule.kind === 'date' ? rule.date : WEEKDAY_LABEL[rule.weekday]}
              </span>
              ${TIME_RANGE_LABEL[rule.timeRange] ?? '全天'}．${rule.reason}
            </span>
            <button class="btn btn-sm btn-outline-danger block-rule-delete-btn" data-rule-id="${rule.id}">
              <i class="bi bi-trash"></i>
            </button>
          </li>
        `).join('')}
      </ul>
    `;
  }

  /**
   * 新增快速規則（週六/週日/每天 ×時段）
   * @param {Object} room
   */
  async addQuickRule(room) {
    const sat = document.getElementById('qkSat').checked;
    const sun = document.getElementById('qkSun').checked;
    const timeRange = document.getElementById('qkTimeRange').value;
    const reasonInput = document.getElementById('qkReason');
    const reason = reasonInput.value.trim();

    if (!reason) {
      showToast('請輸入不可借用原因', 'warning');
      return;
    }

    const weekdays = [];
    if (sat) weekdays.push(6);
    if (sun) weekdays.push(0);
    if (weekdays.length === 0) weekdays.push(null); // 皆未勾選 = 每天

    weekdays.forEach((wd) => {
      room.blockedSlots.push({ id: generateId(), kind: 'weekday', weekday: wd, timeRange, reason });
    });

    await this.persistBlockedSlots(room);
    reasonInput.value = '';
    this.refreshBlockedSlotsUI(room);
    showToast('已新增不可借用規則');
  }

  /**
   * 行事曆日期點擊：切換該日期是否被選取（可複選，尚未寫入資料庫）
   * @param {string} dateStr - yyyy-MM-dd
   */
  toggleDateSelection(dateStr) {
    if (this.selectedDates.has(dateStr)) {
      this.selectedDates.delete(dateStr);
    } else {
      this.selectedDates.add(dateStr);
    }
    this.updateSelectionUI();
  }

  /**
   * 清除所有已選取（但尚未套用）的日期
   */
  clearDateSelection() {
    this.selectedDates.clear();
    this.updateSelectionUI();
  }

  /**
   * 更新畫面上「已選擇 N 天」字樣，以及行事曆上的選取中藍色標示
   */
  updateSelectionUI() {
    const countEl = document.getElementById('selectedDatesCount');
    if (countEl) countEl.textContent = this.selectedDates.size;

    if (this.blockCalendarInstance) {
      const selSource = this.blockCalendarInstance.getEventSourceById('selection');
      if (selSource) selSource.remove();
      this.blockCalendarInstance.addEventSource({
        id: 'selection',
        events: [...this.selectedDates].map((d) => ({
          start: d, allDay: true, display: 'background', color: '#3b82f6',
        })),
      });
    }
  }

  /**
   * 將目前選取的日期 × 勾選的時段（上午/下午/夜間，可複選）套用為不可借用規則
   * @param {Object} room
   */
  async applyDateSelection(room) {
    if (this.selectedDates.size === 0) {
      showToast('請先在行事曆上點選至少一個日期', 'warning');
      return;
    }

    const morning = document.getElementById('dsMorning').checked;
    const afternoon = document.getElementById('dsAfternoon').checked;
    const evening = document.getElementById('dsEvening').checked;
    const reasonInput = document.getElementById('dsReason');
    const reason = reasonInput.value.trim();

    if (!reason) {
      showToast('請輸入不可借用原因', 'warning');
      return;
    }

    const timeRanges = [];
    if (morning) timeRanges.push('morning');
    if (afternoon) timeRanges.push('afternoon');
    if (evening) timeRanges.push('evening');
    if (timeRanges.length === 0) timeRanges.push('allday'); // 皆未勾選 = 全天

    this.selectedDates.forEach((dateStr) => {
      timeRanges.forEach((timeRange) => {
        room.blockedSlots.push({ id: generateId(), kind: 'date', date: dateStr, timeRange, reason });
      });
    });

    await this.persistBlockedSlots(room);

    // 套用完成後重置選取狀態與表單
    this.selectedDates.clear();
    reasonInput.value = '';
    document.getElementById('dsMorning').checked = false;
    document.getElementById('dsAfternoon').checked = false;
    document.getElementById('dsEvening').checked = false;

    this.refreshBlockedSlotsUI(room);
    showToast('已套用不可借用設定');
  }

  /**
   * 刪除指定規則
   * @param {Object} room
   * @param {string} ruleId
   */
  async deleteBlockedRule(room, ruleId) {
    if (!confirmAction('確定要刪除此規則嗎？')) return;
    room.blockedSlots = room.blockedSlots.filter((r) => r.id !== ruleId);
    await this.persistBlockedSlots(room);
    this.refreshBlockedSlotsUI(room);
    showToast('規則已刪除', 'warning');
  }

  /**
   * 將會議室（含 blockedSlots）寫回 IndexedDB
   * @param {Object} room
   */
  async persistBlockedSlots(room) {
    try {
      await dbPut(STORE, room);
    } catch (err) {
      console.error(err);
      showToast('儲存不可借用設定失敗', 'danger');
    }
  }

  /**
   * 重新整理不可借用設定 Modal 內的清單與行事曆事件（不重繪整個 Modal）
   * @param {Object} room
   */
  refreshBlockedSlotsUI(room) {
    const listEl = document.getElementById('blockedRulesList');
    if (listEl) listEl.innerHTML = this.renderBlockedRulesList(room);

    if (this.blockCalendarInstance) {
      const blockedSource = this.blockCalendarInstance.getEventSourceById('blocked');
      if (blockedSource) blockedSource.remove();
      this.blockCalendarInstance.addEventSource({ id: 'blocked', events: this.buildCalendarEvents(room) });
    }

    // 同步更新背景表格的限制數量徽章（Modal 關閉後看得到最新狀態）
    const bodyRow = document.querySelector(`#roomTableBody tr[data-id="${room.id}"]`);
    if (bodyRow) {
      document.getElementById('roomTableBody').innerHTML = this.renderRows();
    }
  }

  /**
   * 將 blockedSlots 轉為 FullCalendar 事件（背景色標示）
   * @param {Object} room
   * @returns {Array<Object>}
   */
  buildCalendarEvents(room) {
    const events = [];
    (room.blockedSlots || []).forEach((rule) => {
      if (rule.kind === 'date') {
        events.push({ start: rule.date, allDay: true, display: 'background', color: '#ef4444', title: rule.reason });
      } else {
        const daysOfWeek = rule.weekday === null ? [0, 1, 2, 3, 4, 5, 6] : [rule.weekday];
        events.push({ daysOfWeek, display: 'background', color: '#f59e0b', title: rule.reason });
      }
    });
    return events;
  }

  /**
   * 初始化 FullCalendar（月檢視），點日期即可切換不可借用
   * @param {Object} room
   */
  renderBlockCalendar(room) {
    const calendarEl = document.getElementById('roomBlockCalendar');
    if (!calendarEl || typeof FullCalendar === 'undefined') return;

    if (this.blockCalendarInstance) {
      try { this.blockCalendarInstance.destroy(); } catch (err) { /* 容器可能已不在畫面中，忽略 */ }
      this.blockCalendarInstance = null;
    }

    this.blockCalendarInstance = new FullCalendar.Calendar(calendarEl, {
      initialView: 'dayGridMonth',
      height: 420,
      headerToolbar: { left: 'prev,next today', center: 'title', right: '' },
      eventSources: [
        { id: 'blocked', events: this.buildCalendarEvents(room) },
        { id: 'selection', events: [] },
      ],
      dateClick: (info) => this.toggleDateSelection(info.dateStr),
    });
    this.blockCalendarInstance.render();
  }

  /* ============================================================
     以下為「使用行事曆」相關功能：以不同顏色標示會議室的
     調查候選時段（橘）與已確認會議時段（綠），點選可查看詳情
     ============================================================ */

  /**
   * 開啟「使用行事曆」Modal
   * @param {string} id - 會議室 id
   */
  openUsageCalendarModal(id) {
    const room = this.dataList.find((r) => r.id === id);
    if (!room) return;

    document.getElementById('commonModalTitle').textContent = `使用行事曆 - ${room.name}`;
    document.getElementById('commonModalBody').innerHTML = `
      <div class="d-flex flex-wrap gap-3 small mb-2">
        <span><span class="d-inline-block rounded-circle me-1" style="width:10px;height:10px;background:#f59e0b;"></span>調查候選時段</span>
        <span><span class="d-inline-block rounded-circle me-1" style="width:10px;height:10px;background:#16a34a;"></span>已確認會議時段</span>
        <span><span class="d-inline-block rounded-circle me-1" style="width:10px;height:10px;background:#ef4444;"></span>會議室設定不可借用</span>
      </div>
      <div id="roomUsageCalendar"></div>
      <div id="usageDetailPanel" class="mt-3 p-3 border rounded bg-light">
        <span class="text-muted small"><i class="bi bi-hand-index"></i> 點選行事曆上的事件即可查看詳細資訊</span>
      </div>
    `;

    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    modalEl.addEventListener('shown.bs.modal', () => this.renderUsageCalendar(room), { once: true });
  }

  /**
   * 依「會議候選時段」與「調查已確認時段」組出使用行事曆事件
   * @param {Object} room
   * @returns {Array<Object>}
   */
  buildUsageEvents(room) {
    const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間', allday: '全天' };
    const events = [];

    const roomMeetings = this.meetingList.filter((m) => m.roomId === room.id && m.status !== MEETING_STATUS.CANCEL);

    roomMeetings.forEach((meeting) => {
      const survey = this.surveyList.find((s) => s.meetingId === meeting.id);
      const confirmed = survey?.confirmedDate && survey?.confirmedSlot;

      if (confirmed) {
        events.push({
          start: survey.confirmedDate,
          allDay: true,
          title: `✅ ${meeting.title}`,
          color: '#16a34a',
          extendedProps: {
            kind: '已確認會議時段',
            meetingTitle: meeting.title,
            date: survey.confirmedDate,
            slotText: slotLabel[survey.confirmedSlot] ?? survey.confirmedSlot,
            status: MEETING_STATUS_LABEL[meeting.status] ?? meeting.status,
            contactName: meeting.contactName,
            attendeeCount: meeting.attendeeIds?.length ?? 0,
            note: meeting.note,
          },
        });
      } else {
        (meeting.candidateSlots || []).forEach((c) => {
          events.push({
            start: c.date,
            allDay: true,
            title: `🔍 ${meeting.title}（${slotLabel[c.slot] ?? c.slot}）`,
            color: '#f59e0b',
            extendedProps: {
              kind: '調查候選時段',
              meetingTitle: meeting.title,
              date: c.date,
              slotText: slotLabel[c.slot] ?? c.slot,
              status: MEETING_STATUS_LABEL[meeting.status] ?? meeting.status,
              contactName: meeting.contactName,
              attendeeCount: meeting.attendeeIds?.length ?? 0,
              note: meeting.note,
            },
          });
        });
      }
    });

    return events;
  }

  /**
   * 初始化「使用行事曆」FullCalendar（含會議室不可借用背景 + 候選/已確認事件，可點選查看詳情）
   * @param {Object} room
   */
  renderUsageCalendar(room) {
    const calendarEl = document.getElementById('roomUsageCalendar');
    if (!calendarEl || typeof FullCalendar === 'undefined') return;

    if (this.usageCalendarInstance) {
      try { this.usageCalendarInstance.destroy(); } catch (err) { /* 容器可能已不在畫面中，忽略 */ }
      this.usageCalendarInstance = null;
    }

    this.usageCalendarInstance = new FullCalendar.Calendar(calendarEl, {
      initialView: 'dayGridMonth',
      height: 420,
      headerToolbar: { left: 'prev,next today', center: 'title', right: '' },
      eventSources: [
        { id: 'blocked', events: this.buildCalendarEvents(room) },
        { id: 'usage', events: this.buildUsageEvents(room) },
      ],
      eventClick: (info) => this.showUsageDetail(info.event),
    });
    this.usageCalendarInstance.render();
  }

  /**
   * 點選使用行事曆上的事件時，於下方詳情面板顯示完整資訊
   * @param {Object} event - FullCalendar 事件物件
   */
  showUsageDetail(event) {
    const panel = document.getElementById('usageDetailPanel');
    if (!panel) return;
    const p = event.extendedProps;

    if (!p?.kind) {
      // 點到的是「不可借用」背景事件，非會議事件
      panel.innerHTML = `<span class="text-muted small"><i class="bi bi-calendar-x"></i> ${event.title || '此日期會議室設定為不可借用'}</span>`;
      return;
    }

    const badgeColor = p.kind === '已確認會議時段' ? 'success' : 'warning';
    panel.innerHTML = `
      <div class="fw-bold mb-2"><span class="badge bg-${badgeColor}">${p.kind}</span> ${p.meetingTitle}</div>
      <table class="table table-sm table-borderless mb-0">
        <tbody>
          <tr><td class="text-muted" style="width:100px;">日期時段</td><td>${p.date}（${formatWeekday(p.date)}）${p.slotText}</td></tr>
          <tr><td class="text-muted">會議狀態</td><td>${p.status}</td></tr>
          <tr><td class="text-muted">會議窗口</td><td>${p.contactName || '-'}</td></tr>
          <tr><td class="text-muted">邀請人數</td><td>${p.attendeeCount} 位</td></tr>
          ${p.note ? `<tr><td class="text-muted">備註</td><td>${p.note}</td></tr>` : ''}
        </tbody>
      </table>
    `;
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.meetingrooms = MeetingRoomsModule;
})();
