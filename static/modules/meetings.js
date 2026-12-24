/* ============================================================
   meetings.js - 建立會議模組
   功能：清單顯示、搜尋、新增、修改、刪除會議
   關聯：會議室(meetingRooms)、會議窗口(contacts) 下拉選單
   ============================================================ */

(function () {
  const {dbGetAll, dbPut, dbDelete, dbSeedIfEmpty} = window.MS.DB;
  const {STORE_NAMES, MEETING_STATUS, MEETING_STATUS_LABEL} = window.MS.Config;
  const {showToast, generateId, filterByKeyword, confirmAction, statusBadge, formatWeekday, debounce} = window.MS.Utils;

const STORE = STORE_NAMES.MEETINGS;

// 時段/星期標籤對照（與 meetingrooms.js 的不可借用規則資料結構對應）
const TIME_RANGE_LABEL = { allday: '全天', morning: '上午', afternoon: '下午', evening: '夜間' };

/**
 * 取得指定會議室在某日期命中的所有「不可借用」規則（含特定日期與星期規則）
 * @param {Object} room
 * @param {string} dateStr - yyyy-MM-dd
 * @returns {Array<Object>}
 */
function getBlockedRulesForDate(room, dateStr) {
  if (!room?.blockedSlots) return [];
  const weekday = new Date(`${dateStr}T00:00:00`).getDay();
  return room.blockedSlots.filter((rule) => {
    if (rule.kind === 'date') return rule.date === dateStr;
    return rule.weekday === null || rule.weekday === weekday; // weekday === null 代表每天
  });
}

/**
 * 將會議室的不可借用規則轉為 FullCalendar 背景事件
 * @param {Object} room
 * @returns {Array<Object>}
 */
function buildRoomCalendarEvents(room) {
  const events = [];
  (room?.blockedSlots || []).forEach((rule) => {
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
 * 將時間字串（HH:mm）無條件捨去對齊到最接近的 10 分鐘刻度
 * @param {string} timeStr
 * @returns {string}
 */
function snapToTenMinutes(timeStr) {
  const [h, m] = (timeStr || '09:00').split(':').map(Number);
  const snappedMinute = Math.floor((m || 0) / 10) * 10;
  return `${String(h).padStart(2, '0')}:${String(snappedMinute).padStart(2, '0')}`;
}

/**
 * 產生以 10 分鐘為間隔的 <option> 選項（00:00 ~ 23:50，共 144 個）
 * @param {string} selectedValue - 目前選定值（HH:mm）
 * @returns {string}
 */
function buildTimeOptions(selectedValue) {
  const snapped = snapToTenMinutes(selectedValue);
  let html = '';
  for (let h = 0; h < 24; h += 1) {
    for (let m = 0; m < 60; m += 10) {
      const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      html += `<option value="${value}" ${value === snapped ? 'selected' : ''}>${value}</option>`;
    }
  }
  return html;
}

/**
 * 計算指定會議室在「其他會議」（排除 excludeMeetingId）中已被選為候選的日期×時段集合
 * 用於行事曆判斷該日期時段是否已被佔用，避免同一會議室被重複安排調查
 * @param {string} roomId
 * @param {string|null} excludeMeetingId - 目前正在編輯的會議 id（新增時為 null）
 * @param {Array<Object>} meetingsList
 * @returns {Set<string>} 內容為 "date|slot" 字串
 */
function getBookedSlotSet(roomId, excludeMeetingId, meetingsList) {
  const set = new Set();
  meetingsList.forEach((m) => {
    if (m.id === excludeMeetingId) return;
    if (m.roomId !== roomId) return;
    if (m.status === MEETING_STATUS.CANCEL) return;
    (m.candidateSlots || []).forEach((c) => set.add(`${c.date}|${c.slot}`));
  });
  return set;
}

class MeetingsModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.dataList = [];
    this.filteredList = [];
    this.roomList = [];
    this.contactList = [];
    this.attendeeList = [];
    this.keyword = '';
    this.editingId = null;
    this.meetingCalendarInstance = null;    // 會議室可借用行事曆（FullCalendar 實例）
    this.selectedCalendarDates = new Set(); // 行事曆上目前多選、尚未加入候選清單的日期
    this.surveyCandidates = [];             // 本次表單中已加入的調查候選日期×時段清單 [{id, date, slot}]
    this.pendingCandidateTimes = new Set(); // 目前已新增、尚未套用至日期的候選時段（HH:mm）
    this.bookedSlotSet = new Set();         // 所選會議室在「其他會議」中已被佔用的日期×時段集合
    this.lastFilteredAttendees = [];        // 出席者搜尋目前的過濾結果，供「全選搜尋結果」使用
    this.selectedAttendeeIds = new Set(); // 目前表單中已選取的出席者 id
  }
  /**
   * 初始化：載入假資料 + 關聯資料（會議室 / 窗口）
   */
  async init() {
    const now = Date.now();
    await dbSeedIfEmpty(STORE, [
      {
        id: generateId(),
        title: '114年度水資源政策協調會議',
        roomId: '', roomName: '第一會議室',
        contactId: '', contactName: '張淑芬',
        startTime: now + 3600 * 1000 * 3,
        status: MEETING_STATUS.PENDING,
        note: '討論再生水及地下水補注推動方案',
      },
      {
        id: generateId(),
        title: '下水道系統規劃設計標案審查會',
        roomId: '', roomName: '第三會議室（視訊）',
        contactId: '', contactName: '李國豪',
        startTime: now - 3600 * 1000 * 24,
        status: MEETING_STATUS.PROGRESS,
        note: '',
      },
    ]);
    await this.loadData();
  }
  /**
   * 載入會議資料與關聯下拉資料
   */
  async loadData() {
    [this.dataList, this.roomList, this.contactList, this.attendeeList] = await Promise.all([
      dbGetAll(STORE),
      dbGetAll(STORE_NAMES.MEETING_ROOMS),
      dbGetAll(STORE_NAMES.CONTACTS),
      dbGetAll(STORE_NAMES.ATTENDEES),
    ]);
    this.filteredList = filterByKeyword(this.dataList, this.keyword, ['title', 'roomName', 'contactName']);
  }
  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-calendar-plus"></i> 建立會議</h4>
          <nav class="breadcrumb">首頁 / 建立會議</nav>
        </div>
      </div>
      <div class="card">
        <div class="card-body">
          <div class="table-toolbar">
            <div class="input-group" style="max-width:320px;">
              <span class="input-group-text"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control" id="meetingSearchInput" placeholder="搜尋會議名稱 / 會議室 / 窗口" value="${this.keyword}">
            </div>
            <button class="btn btn-primary" id="meetingAddBtn">
              <i class="bi bi-plus-lg"></i> 建立會議
            </button>
          </div>
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>會議名稱</th>
                  <th>會議室</th>
                  <th>窗口</th>
                  <th>邀請出席者</th>
                  <th>時間</th>
                  <th>狀態</th>
                  <th class="text-end">操作</th>
                </tr>
              </thead>
              <tbody id="meetingTableBody">${this.renderRows()}</tbody>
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
      const surveyStatusLocked = item.status === MEETING_STATUS.PROGRESS || item.status === MEETING_STATUS.DONE;
      const missingParts = [];
      if (!item.roomId) missingParts.push('會議室');
      if (!item.contactId) missingParts.push('會議窗口');
      if (!item.attendeeIds?.length) missingParts.push('邀請出席者');
      const surveyLocked = surveyStatusLocked || missingParts.length > 0;
      const surveyTitle = surveyStatusLocked
        ? '此會議調查已建立或已完成，無法重複建立'
        : (missingParts.length > 0 ? `請先設定：${missingParts.join('、')}` : '建立調查');
      return `
      <tr data-id="${item.id}">
        <td>${item.title}</td>
        <td>${item.roomName ?? '-'}</td>
        <td>${item.contactName ?? '-'}</td>
        <td>${item.attendeeNames?.length
          ? `<span class="badge bg-info text-dark" title="${item.attendeeNames.join('、')}"><i class="bi bi-people"></i> ${item.attendeeNames.length} 位</span>`
          : '<span class="text-muted small">未邀請</span>'}</td>
        <td>${item.candidateSlots?.length
          ? `<span class="badge bg-light text-dark border">${item.candidateSlots.length} 個候選時段</span><br><small class="text-muted">${this.formatMeetingTimeRange(item)}</small>`
          : '<span class="text-muted small">尚未設定候選時段</span>'}</td>
        <td>${statusBadge(item.status, MEETING_STATUS_LABEL[item.status] ?? item.status)}</td>
        <td class="text-end row-actions">
          <button class="btn btn-sm btn-outline-secondary meeting-edit-btn"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-info meeting-survey-btn" title="${surveyTitle}" ${surveyLocked ? 'disabled' : ''}><i class="bi bi-clipboard-check"></i></button>
          <button class="btn btn-sm btn-outline-danger meeting-delete-btn"><i class="bi bi-trash"></i></button>
        </td>
      </tr>
    `;
    }).join('');
  }
  bindEvents() {
    document.getElementById('meetingSearchInput')?.addEventListener('input', debounce((e) => this.search(e.target.value)));
    document.getElementById('meetingAddBtn')?.addEventListener('click', () => this.openForm(null));
    document.getElementById('meetingTableBody')?.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.meeting-edit-btn')) this.openForm(id);
      else if (e.target.closest('.meeting-delete-btn')) this.delete(id);
      else if (e.target.closest('.meeting-survey-btn')) {
        this.createSurveyForMeeting(id);
      }
    });

    // 若從 Dashboard 點選會議名稱切換過來，帶有待開啟的會議 id，則自動開啟其編輯表單
    // 以 setTimeout 延後一個 tick 執行，確保頁面 DOM 已完全就緒、且不會與呼叫端的 Modal 動畫時序衝突；
    // 並加上 try/catch，避免此處若有例外時被 router 的通用錯誤攔截掩蓋真正原因、連帶中斷整頁渲染
    if (window.MS.pendingOpenMeetingId) {
      const pendingId = window.MS.pendingOpenMeetingId;
      window.MS.pendingOpenMeetingId = null;
      setTimeout(() => {
        try {
          if (this.dataList.some((m) => m.id === pendingId)) {
            this.openForm(pendingId);
          }
        } catch (err) {
          console.error('[Meetings] 自動開啟會議編輯表單失敗:', err);
        }
      }, 0);
    }
  }
  /**
   * 開啟新增／編輯會議表單 Modal
   * @param {string|null} id
   */
  openForm(id) {
    this.editingId = id;
    const item = id ? this.dataList.find((d) => d.id === id) : null;
    const roomOptions = this.roomList.map((r) =>
      `<option value="${r.id}" ${item?.roomId === r.id ? 'selected' : ''}>${r.name}（容納 ${r.capacity ?? 0} 人）</option>`
    ).join('');
    const contactOptions = this.contactList.map((c) =>
      `<option value="${c.id}" ${item?.contactId === c.id ? 'selected' : ''}>${c.name}</option>`
    ).join('');
    const statusOptions = Object.entries(MEETING_STATUS_LABEL).map(([val, label]) =>
      `<option value="${val}" ${item?.status === val ? 'selected' : ''}>${label}</option>`
    ).join('');

    this.selectedCalendarDates = new Set();
    this.pendingCandidateTimes = new Set();
    this.surveyCandidates = (item?.candidateSlots ?? []).map((c) => ({ ...c }));
    this.selectedAttendeeIds = new Set(item?.attendeeIds ?? []);

    document.getElementById('commonModalTitle').textContent = id ? '編輯會議' : '建立會議';
    document.getElementById('commonModalBody').innerHTML = `
      <form id="meetingForm" class="row g-3">
        <div class="col-12">
          <label class="form-label">會議名稱 <span class="text-danger">*</span></label>
          <input type="text" class="form-control" name="title" required value="${item?.title ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">會議室</label>
          <select class="form-select" name="roomId" id="meetingRoomSelect">
            <option value="">未指定</option>
            ${roomOptions}
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">會議窗口</label>
          <select class="form-select" name="contactId">
            <option value="">未指定</option>
            ${contactOptions}
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">狀態</label>
          <select class="form-select" name="status">${statusOptions}</select>
        </div>
        <div class="col-12">
          <label class="form-label">備註</label>
          <textarea class="form-control" name="note" rows="2">${item?.note ?? ''}</textarea>
        </div>
        <div class="col-12">
          <label class="form-label fw-bold mb-1">邀請出席者（可搜尋複選，用於後續調查參加意願）</label>
          <div class="input-group input-group-sm mb-2">
            <input type="text" class="form-control" id="attendeeSearchBox" placeholder="搜尋姓名／單位／職稱／專長">
            <button type="button" class="btn btn-outline-primary" id="attendeeSelectAllBtn"><i class="bi bi-check2-all"></i> 全選搜尋結果</button>
          </div>
          <div id="attendeeSelectedChips" class="mb-2 d-flex flex-wrap gap-1"></div>
          <div id="attendeeCandidateList" class="border rounded p-2" style="max-height:220px; overflow-y:auto;"></div>
          <div class="form-text">已選擇 <strong id="attendeeSelectedCount">0</strong> 位出席者</div>
        </div>
        <div class="col-12">
          <label class="form-label fw-bold mb-1">會議室可借用行事曆 — 選擇要調查的日期與時段</label>
          <div class="form-text mt-0 mb-1">請先選擇會議室；接著直接在行事曆上點選一個或多個日期（可複選），新增欲調查的時段（可新增多個）後按「加入調查候選」。已被其他會議佔用或會議室設定不可借用的日期將無法選取。</div>
          <div id="meetingCalendarWrapper">
            <div class="empty-state py-3"><i class="bi bi-calendar3"></i>請先選擇會議室，即可顯示該會議室的可借用行事曆</div>
          </div>
          <div class="mt-2 p-2 border rounded bg-light">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span>已選擇 <strong id="surveyDatesCount">0</strong> 天</span>
              <button type="button" class="btn btn-sm btn-outline-secondary" id="clearSurveyDateSelectionBtn">清除選擇</button>
            </div>
            <div class="d-flex flex-wrap align-items-center gap-1 mb-2">
              <span class="small text-muted align-self-center">快速選取：</span>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-date-btn" data-mode="weekdays5">未來5個工作日</button>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-date-btn" data-mode="next7">未來7天</button>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-date-btn" data-mode="nextweek">下週一～五</button>
            </div>
            <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
              <label class="form-label small mb-0">調查時段</label>
              <select class="form-select form-select-sm" style="width:110px;" id="candTimeSelect">${buildTimeOptions('10:00')}</select>
              <button type="button" class="btn btn-outline-primary btn-sm" id="addCandTimeBtn"><i class="bi bi-plus-lg"></i> 新增時段</button>
              <span class="small text-muted">常用：</span>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-time-btn" data-time="09:00">09:00</button>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-time-btn" data-time="10:00">10:00</button>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-time-btn" data-time="14:00">14:00</button>
              <button type="button" class="btn btn-outline-secondary btn-sm quick-time-btn" data-time="19:00">19:00</button>
            </div>
            <div id="pendingCandTimes" class="d-flex flex-wrap gap-1 mb-2"></div>
            <button type="button" class="btn btn-primary btn-sm" id="addSurveyCandidateBtn"><i class="bi bi-check2"></i> 加入調查候選（套用至已選日期）</button>
          </div>
          <div class="mt-2">
            <label class="form-label small fw-bold mb-1">目前調查候選清單</label>
            <div id="surveyCandidateList"></div>
          </div>
        </div>
      </form>
    `;
    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    // 等待 Modal 完全顯示後才初始化行事曆，避免寬度計算錯誤
    modalEl.addEventListener('shown.bs.modal', () => this.updateMeetingCalendar(), { once: true });

    document.getElementById('meetingRoomSelect').addEventListener('change', () => {
      this.updateMeetingCalendar();
      this.checkAttendeeCapacityWarning();
    });

    // 調查候選日期×時段：初始渲染清單 + 綁定清除/新增時段/加入事件
    this.renderSurveyCandidateList();
    this.renderPendingCandTimes();
    document.getElementById('clearSurveyDateSelectionBtn').addEventListener('click', () => this.clearSurveyDateSelection());
    document.getElementById('addCandTimeBtn').addEventListener('click', () => this.addPendingCandidateTime());
    document.getElementById('pendingCandTimes').addEventListener('click', (e) => {
      const removeBtn = e.target.closest('.pending-time-remove');
      if (removeBtn) this.removePendingCandidateTime(removeBtn.dataset.time);
    });
    document.getElementById('addSurveyCandidateBtn').addEventListener('click', () => this.addSurveyCandidates());
    document.getElementById('surveyCandidateList').addEventListener('click', (e) => {
      const removeBtn = e.target.closest('.candidate-remove-btn');
      if (removeBtn) this.removeSurveyCandidate(removeBtn.dataset.id);
    });
    document.querySelectorAll('.quick-date-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.quickSelectDates(btn.dataset.mode));
    });
    document.querySelectorAll('.quick-time-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.quickAddTime(btn.dataset.time));
    });

    // 出席者搜尋複選：初始渲染 + 綁定搜尋/勾選/移除事件
    this.renderAttendeeCandidateList('');
    this.renderAttendeeSelectedUI();
    document.getElementById('attendeeSearchBox').addEventListener('input', debounce((e) => this.renderAttendeeCandidateList(e.target.value)));
    document.getElementById('attendeeSelectAllBtn').addEventListener('click', () => this.selectAllFilteredAttendees());
    document.getElementById('attendeeCandidateList').addEventListener('change', (e) => {
      if (e.target.classList.contains('attendee-check')) {
        this.toggleAttendeeSelection(e.target.value, e.target.checked);
      }
    });
    document.getElementById('attendeeSelectedChips').addEventListener('click', (e) => {
      const removeBtn = e.target.closest('.attendee-chip-remove');
      if (removeBtn) this.toggleAttendeeSelection(removeBtn.dataset.id, false);
    });

    const saveBtn = document.getElementById('commonModalSaveBtn');
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.replaceWith(newSaveBtn);
    newSaveBtn.addEventListener('click', () => this.save(modal));
  }

  /**
   * 依關鍵字渲染出席者候選清單（勾選框）
   * @param {string} keyword
   */
  renderAttendeeCandidateList(keyword) {
    const listEl = document.getElementById('attendeeCandidateList');
    if (!listEl) return;
    const filtered = filterByKeyword(this.attendeeList, keyword, ['name', 'dept', 'title', 'expertise']);
    this.lastFilteredAttendees = filtered; // 供「全選搜尋結果」按鈕使用

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="text-muted small py-2">查無符合的出席者</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((a) => `
      <div class="form-check">
        <input class="form-check-input attendee-check" type="checkbox" value="${a.id}" id="att_${a.id}" ${this.selectedAttendeeIds.has(a.id) ? 'checked' : ''}>
        <label class="form-check-label small" for="att_${a.id}">
          ${a.name}　<span class="text-muted">${a.dept ?? ''} ${a.title ?? ''}${a.expertise ? `｜${a.expertise}` : ''}</span>
        </label>
      </div>
    `).join('');
  }

  /**
   * 一鍵全選目前搜尋結果中的所有出席者（例如先搜尋「水利工程科」再一次全選整科人員）
   */
  selectAllFilteredAttendees() {
    const candidates = this.lastFilteredAttendees ?? this.attendeeList;
    if (candidates.length === 0) {
      showToast('目前搜尋結果沒有可選取的出席者', 'warning');
      return;
    }
    candidates.forEach((a) => this.selectedAttendeeIds.add(a.id));

    const keyword = document.getElementById('attendeeSearchBox')?.value ?? '';
    this.renderAttendeeCandidateList(keyword);
    this.renderAttendeeSelectedUI();
    this.checkAttendeeCapacityWarning();
    showToast(`已全選 ${candidates.length} 位出席者`);
  }

  /**
   * 渲染已選取出席者的標籤（chips）與計數
   */
  renderAttendeeSelectedUI() {
    const chipsEl = document.getElementById('attendeeSelectedChips');
    const countEl = document.getElementById('attendeeSelectedCount');
    if (countEl) countEl.textContent = this.selectedAttendeeIds.size;
    if (!chipsEl) return;

    if (this.selectedAttendeeIds.size === 0) {
      chipsEl.innerHTML = `<span class="text-muted small">尚未選擇任何出席者</span>`;
      return;
    }

    chipsEl.innerHTML = [...this.selectedAttendeeIds].map((id) => {
      const attendee = this.attendeeList.find((a) => a.id === id);
      const name = attendee?.name ?? '（已刪除的出席者）';
      return `<span class="badge bg-primary">${name} <i class="bi bi-x-circle ms-1 attendee-chip-remove" data-id="${id}" style="cursor:pointer;"></i></span>`;
    }).join('');
  }

  /**
   * 切換出席者選取狀態，並同步候選清單勾選框與 chips 顯示
   * @param {string} attendeeId
   * @param {boolean} checked
   */
  toggleAttendeeSelection(attendeeId, checked) {
    if (checked) {
      this.selectedAttendeeIds.add(attendeeId);
    } else {
      this.selectedAttendeeIds.delete(attendeeId);
    }

    const checkbox = document.getElementById(`att_${attendeeId}`);
    if (checkbox) checkbox.checked = checked;

    this.renderAttendeeSelectedUI();
    if (checked) this.checkAttendeeCapacityWarning();
  }

  /**
   * 檢查目前已選取的出席者人數是否超過所選會議室的容納人數，若超過則跳出提醒
   */
  checkAttendeeCapacityWarning() {
    const roomId = document.getElementById('meetingRoomSelect')?.value;
    if (!roomId) return;
    const room = this.roomList.find((r) => r.id === roomId);
    if (room?.capacity && this.selectedAttendeeIds.size > room.capacity) {
      showToast(`已邀請 ${this.selectedAttendeeIds.size} 位出席者，超過「${room.name}」容納人數（${room.capacity} 人），請確認會議室是否足夠`, 'danger');
    }
  }

  /**
   * 依目前表單選擇的會議室，重新渲染可借用行事曆
   * 行事曆會以背景色標示：橘/紅＝會議室設定不可借用、深紅＝已被其他會議佔用、藍＝待選取、綠＝已加入候選
   */
  updateMeetingCalendar() {
    const roomId = document.getElementById('meetingRoomSelect')?.value;
    const wrapper = document.getElementById('meetingCalendarWrapper');
    if (!wrapper) return;

    if (this.meetingCalendarInstance) {
      try { this.meetingCalendarInstance.destroy(); } catch (err) { /* 容器可能已不在畫面中，忽略 */ }
      this.meetingCalendarInstance = null;
    }

    if (!roomId) {
      wrapper.innerHTML = `<div class="empty-state py-3"><i class="bi bi-calendar3"></i>請先選擇會議室，即可顯示該會議室的可借用行事曆</div>`;
      this.bookedSlotSet = new Set();
      return;
    }

    const room = this.roomList.find((r) => r.id === roomId);
    // 計算此會議室在「其他會議」（排除目前正在編輯的這筆）中已被選為候選的日期×時段，視為已被佔用
    this.bookedSlotSet = getBookedSlotSet(roomId, this.editingId, this.dataList);
    const bookedDates = [...new Set([...this.bookedSlotSet].map((s) => s.split('|')[0]))];

    wrapper.innerHTML = `<div id="meetingRoomCalendar"></div>`;
    const calendarEl = document.getElementById('meetingRoomCalendar');
    if (!calendarEl || typeof FullCalendar === 'undefined') return;

    this.meetingCalendarInstance = new FullCalendar.Calendar(calendarEl, {
      initialView: 'dayGridMonth',
      height: 400,
      headerToolbar: { left: 'prev,next today', center: 'title', right: '' },
      eventSources: [
        { id: 'blocked', events: buildRoomCalendarEvents(room) },
        { id: 'booked', events: bookedDates.map((d) => ({ start: d, allDay: true, display: 'background', color: '#7f1d1d', title: '已被其他會議佔用' })) },
        { id: 'selection', events: [...this.selectedCalendarDates].map((d) => ({ start: d, allDay: true, display: 'background', color: '#3b82f6' })) },
        { id: 'candidates', events: this.getCandidateDates().map((d) => ({ start: d, allDay: true, display: 'background', color: '#22c55e' })) },
      ],
      dateClick: (info) => this.toggleCalendarDateSelection(room, info.dateStr),
    });
    this.meetingCalendarInstance.render();
  }

  /**
   * 點選行事曆日期：切換是否加入「待選取」集合（可複選，尚未寫入候選清單）
   * 若該日期已被其他會議佔用，或已被會議室設定不可借用，會擋下選取（不可借用需先確認才可強制選取）
   * @param {Object} room
   * @param {string} dateStr - yyyy-MM-dd
   */
  toggleCalendarDateSelection(room, dateStr) {
    if (this.selectedCalendarDates.has(dateStr)) {
      this.selectedCalendarDates.delete(dateStr);
      this.updateCalendarSelectionSource();
      return;
    }

    const bookedDates = new Set([...(this.bookedSlotSet || [])].map((s) => s.split('|')[0]));
    if (bookedDates.has(dateStr)) {
      showToast(`${dateStr} 該會議室已被其他會議安排時段，無法選取`, 'danger');
      return;
    }

    const blockedRules = getBlockedRulesForDate(room, dateStr);
    if (blockedRules.length > 0) {
      const reasons = blockedRules.map((r) => `${TIME_RANGE_LABEL[r.timeRange] ?? '全天'}－${r.reason}`).join('、');
      if (!confirmAction(`${dateStr} 該會議室已設定不可借用（${reasons}），確定仍要將此日期加入調查候選嗎？`)) return;
    }
    this.selectedCalendarDates.add(dateStr);
    this.updateCalendarSelectionSource();
  }

  /** 更新行事曆上「待選取」（藍色）事件來源與已選天數計數 */
  updateCalendarSelectionSource() {
    const countEl = document.getElementById('surveyDatesCount');
    if (countEl) countEl.textContent = this.selectedCalendarDates.size;

    if (this.meetingCalendarInstance) {
      const selSource = this.meetingCalendarInstance.getEventSourceById('selection');
      if (selSource) selSource.remove();
      this.meetingCalendarInstance.addEventSource({
        id: 'selection',
        events: [...this.selectedCalendarDates].map((d) => ({ start: d, allDay: true, display: 'background', color: '#3b82f6' })),
      });
    }
  }

  /** 更新行事曆上「已加入候選」（綠色）事件來源 */
  updateCalendarCandidateSource() {
    if (this.meetingCalendarInstance) {
      const candSource = this.meetingCalendarInstance.getEventSourceById('candidates');
      if (candSource) candSource.remove();
      this.meetingCalendarInstance.addEventSource({
        id: 'candidates',
        events: this.getCandidateDates().map((d) => ({ start: d, allDay: true, display: 'background', color: '#22c55e' })),
      });
    }
  }

  /** 取得目前候選清單中不重複的日期陣列 */
  getCandidateDates() {
    return [...new Set(this.surveyCandidates.map((c) => c.date))];
  }

  /** 清除目前多選（尚未加入候選）的日期 */
  clearSurveyDateSelection() {
    this.selectedCalendarDates.clear();
    this.updateCalendarSelectionSource();
  }

  /**
   * 快速選取一段日期範圍到「行事曆待選取」集合，自動略過週末、已被其他會議佔用、
   * 或會議室設定不可借用的日期，不需使用者逐一在行事曆上點選確認
   * @param {'weekdays5'|'next7'|'nextweek'} mode
   */
  quickSelectDates(mode) {
    const roomId = document.getElementById('meetingRoomSelect')?.value;
    if (!roomId) {
      showToast('請先選擇會議室，才能使用快速選取', 'warning');
      return;
    }
    const room = this.roomList.find((r) => r.id === roomId);
    const bookedDates = new Set([...(this.bookedSlotSet || [])].map((s) => s.split('|')[0]));

    const candidateDates = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (mode === 'weekdays5') {
      const cursor = new Date(today);
      while (candidateDates.length < 5) {
        cursor.setDate(cursor.getDate() + 1);
        const dow = cursor.getDay();
        if (dow !== 0 && dow !== 6) candidateDates.push(this.dateToStr(cursor));
      }
    } else if (mode === 'next7') {
      for (let i = 1; i <= 7; i += 1) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        candidateDates.push(this.dateToStr(d));
      }
    } else if (mode === 'nextweek') {
      // 找下週一，再取連續 5 個工作天（週一～週五）
      const cursor = new Date(today);
      const daysUntilNextMonday = ((8 - cursor.getDay()) % 7) || 7;
      cursor.setDate(cursor.getDate() + daysUntilNextMonday);
      for (let i = 0; i < 5; i += 1) {
        const d = new Date(cursor);
        d.setDate(d.getDate() + i);
        candidateDates.push(this.dateToStr(d));
      }
    }

    let addedCount = 0;
    let skippedCount = 0;
    candidateDates.forEach((dateStr) => {
      if (bookedDates.has(dateStr) || getBlockedRulesForDate(room, dateStr).length > 0) {
        skippedCount += 1;
        return;
      }
      this.selectedCalendarDates.add(dateStr);
      addedCount += 1;
    });

    this.updateCalendarSelectionSource();
    showToast(`已自動選取 ${addedCount} 天${skippedCount > 0 ? `，略過 ${skippedCount} 天不可借用或已被佔用的日期` : ''}`);
  }

  /** 將 Date 物件轉為 yyyy-MM-dd 字串 */
  dateToStr(d) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /**
   * 一鍵新增常用候選時段（09:00／10:00／14:00／19:00），等同於下拉選單選取後按「新增時段」
   * @param {string} time
   */
  quickAddTime(time) {
    this.pendingCandidateTimes.add(time);
    this.renderPendingCandTimes();
  }

  /**
   * 新增一個待加入的候選時段（來自 10 分鐘間隔下拉選單）
   */
  addPendingCandidateTime() {
    const time = document.getElementById('candTimeSelect').value;
    this.pendingCandidateTimes.add(time);
    this.renderPendingCandTimes();
  }

  /**
   * 移除一個待加入的候選時段
   * @param {string} time
   */
  removePendingCandidateTime(time) {
    this.pendingCandidateTimes.delete(time);
    this.renderPendingCandTimes();
  }

  /**
   * 渲染目前待加入的候選時段標籤（尚未套用至已選日期）
   */
  renderPendingCandTimes() {
    const wrapEl = document.getElementById('pendingCandTimes');
    if (!wrapEl) return;
    if (this.pendingCandidateTimes.size === 0) {
      wrapEl.innerHTML = `<span class="text-muted small">尚未新增任何時段，請選擇時間後按「新增時段」</span>`;
      return;
    }
    wrapEl.innerHTML = [...this.pendingCandidateTimes].sort().map((t) => `
      <span class="badge bg-primary">${t} <i class="bi bi-x-circle ms-1 pending-time-remove" data-time="${t}" style="cursor:pointer;"></i></span>
    `).join('');
  }

  /**
   * 將目前多選的日期 × 已新增的候選時段（可複選、可自訂，例如 10:00）加入調查候選清單
   */
  addSurveyCandidates() {
    if (this.selectedCalendarDates.size === 0) {
      showToast('請先在行事曆上點選至少一個日期', 'warning');
      return;
    }
    if (this.pendingCandidateTimes.size === 0) {
      showToast('請先新增至少一個候選時段', 'warning');
      return;
    }

    let skippedCount = 0;
    this.selectedCalendarDates.forEach((date) => {
      this.pendingCandidateTimes.forEach((slot) => {
        if (this.bookedSlotSet?.has(`${date}|${slot}`)) {
          skippedCount += 1;
          return;
        }
        const exists = this.surveyCandidates.some((c) => c.date === date && c.slot === slot);
        if (!exists) this.surveyCandidates.push({ id: generateId(), date, slot });
      });
    });

    if (skippedCount > 0) {
      showToast(`已略過 ${skippedCount} 個已被其他會議佔用的日期時段`, 'warning');
    }

    // 加入完成後重置選取狀態與待加入時段
    this.selectedCalendarDates.clear();
    this.pendingCandidateTimes.clear();
    this.renderPendingCandTimes();

    this.updateCalendarSelectionSource();
    this.updateCalendarCandidateSource();
    this.renderSurveyCandidateList();
    showToast('已加入調查候選');
  }

  /**
   * 移除單一候選日期時段
   * @param {string} candidateId
   */
  removeSurveyCandidate(candidateId) {
    this.surveyCandidates = this.surveyCandidates.filter((c) => c.id !== candidateId);
    this.updateCalendarCandidateSource();
    this.renderSurveyCandidateList();
  }

  /**
   * 渲染目前調查候選清單（依日期分組顯示時段標籤）
   */
  renderSurveyCandidateList() {
    const listEl = document.getElementById('surveyCandidateList');
    if (!listEl) return;

    if (this.surveyCandidates.length === 0) {
      listEl.innerHTML = `<div class="text-muted small py-2">尚未選擇任何調查候選日期時段</div>`;
      return;
    }

    const dates = [...new Set(this.surveyCandidates.map((c) => c.date))].sort();
    listEl.innerHTML = dates.map((date) => {
      const items = this.surveyCandidates.filter((c) => c.date === date).sort((a, b) => a.slot.localeCompare(b.slot));
      return `
        <div class="mb-1">
          <strong>${date}（${formatWeekday(date)}）</strong>
          ${items.map((c) => `
            <span class="badge bg-success ms-1">${TIME_RANGE_LABEL[c.slot] ?? c.slot}
              <i class="bi bi-x-circle ms-1 candidate-remove-btn" data-id="${c.id}" style="cursor:pointer;"></i>
            </span>
          `).join('')}
        </div>
      `;
    }).join('');
  }

  /** 將 timestamp 轉為日期輸入框格式 yyyy-MM-dd */
  toDateOnly(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /** 將 timestamp 轉為時間輸入框格式 HH:mm */
  toTimeOnly(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /**
   * 表格顯示用：組合日期＋會議時段（起訖）文字
   * @param {Object} item
   * @returns {string}
   */
  formatMeetingTimeRange(item) {
    if (!item.startTime) return '-';
    const startDate = this.toDateOnly(item.startTime);
    const startPart = this.toTimeOnly(item.startTime);
    if (!item.endTime) return `${startDate} ${startPart}`;
    const endDate = this.toDateOnly(item.endTime);
    const endPart = this.toTimeOnly(item.endTime);
    return startDate === endDate ? `${startDate} ${startPart}~${endPart}` : `${startDate} ${startPart} ~ ${endDate} ${endPart}`;
  }
  async save(modal) {
    const form = document.getElementById('meetingForm');
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const roomId = formData.get('roomId');
    const contactId = formData.get('contactId');
    const room = this.roomList.find((r) => r.id === roomId);
    const contact = this.contactList.find((c) => c.id === contactId);

    // 會議實際時間改由「調查候選清單」推算：取最早候選作為 startTime，最晚候選（+1小時）作為 endTime
    // 待出席意願調查回收後，可再回來編輯此會議、依統計結果調整最終日期
    const sortedCandidates = [...this.surveyCandidates].sort((a, b) =>
      `${a.date}T${a.slot}`.localeCompare(`${b.date}T${b.slot}`)
    );
    const startTime = sortedCandidates.length
      ? new Date(`${sortedCandidates[0].date}T${sortedCandidates[0].slot}`).getTime()
      : Date.now();
    const endTime = sortedCandidates.length
      ? new Date(`${sortedCandidates[sortedCandidates.length - 1].date}T${sortedCandidates[sortedCandidates.length - 1].slot}`).getTime() + 3600 * 1000
      : startTime;

    const data = {
      id: this.editingId ?? generateId(),
      title: formData.get('title')?.trim(),
      roomId: roomId || '',
      roomName: room?.name ?? '',
      contactId: contactId || '',
      contactName: contact?.name ?? '',
      contactEmail: contact?.email ?? '',
      contactPhone: contact?.phone ?? '',
      contactTitle: contact?.title ?? '',
      attendeeIds: [...this.selectedAttendeeIds],
      attendeeNames: [...this.selectedAttendeeIds].map((aid) => this.attendeeList.find((a) => a.id === aid)?.name).filter(Boolean),
      candidateSlots: this.surveyCandidates.map((c) => ({ id: c.id, date: c.date, slot: c.slot })),
      startTime,
      endTime,
      status: formData.get('status'),
      note: formData.get('note')?.trim(),
    };
    const isNewMeeting = !this.editingId;
    try {
      await dbPut(STORE, data);
      showToast(this.editingId ? '會議已更新' : '會議已建立');
      modal.hide();
      await this.refresh();

      // 自動化捷徑：新建立的會議若已具備建立調查的所有條件（會議室／窗口／出席者），
      // 主動詢問是否要直接一步到位建立調查，不用使用者再回列表點按鈕
      if (isNewMeeting && data.roomId && data.contactId && data.attendeeIds.length > 0) {
        if (confirmAction('此會議已具備建立調查的條件（會議室／窗口／出席者皆已設定），是否要直接建立出席意願調查？')) {
          await this.createSurveyForMeeting(data.id);
        }
      }
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }
  async delete(id) {
    if (!confirmAction('確定要刪除此會議嗎？')) return;
    try {
      await dbDelete(STORE, id);
      showToast('會議已刪除', 'warning');
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('刪除失敗', 'danger');
    }
  }
  /**
   * 由會議建立對應調查（若該會議已建立過調查，則直接導向該筆調查）
   * @param {string} meetingId
   */
  async createSurveyForMeeting(meetingId) {
    const meeting = this.dataList.find((m) => m.id === meetingId);
    if (!meeting) {
      showToast('找不到對應的會議資料', 'danger');
      return;
    }

    // 防呆：即使按鈕被繞過觸發，仍需確保會議室／窗口／出席者皆已設定
    const missingParts = [];
    if (!meeting.roomId) missingParts.push('會議室');
    if (!meeting.contactId) missingParts.push('會議窗口');
    if (!meeting.attendeeIds?.length) missingParts.push('邀請出席者');
    if (missingParts.length > 0) {
      showToast(`請先完成設定：${missingParts.join('、')}，才能建立調查`, 'warning');
      return;
    }

    try {
      // 依「會議名稱」判斷是否已建立過調查：相同會議名稱不可重複建立調查
      const existingSurveys = await dbGetAll(STORE_NAMES.SURVEYS);
      const normalizedTitle = (meeting.title || '').trim();
      const existing = existingSurveys.find(
        (s) => s.meetingId === meeting.id || (s.meetingTitle || '').trim() === normalizedTitle
      );

      let targetSurveyId;

      if (existing) {
        showToast('相同會議名稱已建立過調查，無法重複建立，將為您導向該筆調查', 'warning');
        targetSurveyId = existing.id;
      } else {
        const newSurvey = {
          id: generateId(),
          title: `${meeting.title} - 出席意願調查`,
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          roomName: meeting.roomName || '',
          roomId: meeting.roomId || '',
          contactName: meeting.contactName || '',
          contactEmail: meeting.contactEmail || '',
          contactPhone: meeting.contactPhone || '',
          contactTitle: meeting.contactTitle || '',
          attendeeIds: meeting.attendeeIds ? [...meeting.attendeeIds] : [],
          attendeeNames: meeting.attendeeNames ? [...meeting.attendeeNames] : [],
          candidateSlots: meeting.candidateSlots ? meeting.candidateSlots.map((c) => ({ ...c })) : [],
          status: MEETING_STATUS.PENDING,
          sentCount: 0,
          respondedCount: 0,
          deadline: Date.now() + 86400 * 1000 * 7, // 預設 7 天後截止
          sentAt: null,
        };
        await dbPut(STORE_NAMES.SURVEYS, newSurvey);

        // 將對應會議狀態同步更新為「調查中」
        await dbPut(STORE, { ...meeting, status: MEETING_STATUS.PROGRESS });

        showToast('調查已建立，即將為您開啟編輯調查內容');
        targetSurveyId = newSurvey.id;
      }

      // 自動化：透過共用旗標告知 survey.js，切換過去後直接開啟該筆調查的「編輯調查內容」，
      // 不需使用者再自行從列表中找到並點擊編輯按鈕
      window.MS.pendingOpenSurveyId = targetSurveyId;
      window.location.hash = '#/survey';
    } catch (err) {
      console.error(err);
      showToast('建立調查失敗', 'danger');
    }
  }

  search(keyword) {
    this.keyword = keyword;
    this.filteredList = filterByKeyword(this.dataList, keyword, ['title', 'roomName', 'contactName']);
    document.getElementById('meetingTableBody').innerHTML = this.renderRows();
  }
  async refresh() {
    await this.loadData();
    this.render();
    this.bindEvents();
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.meetings = MeetingsModule;
})();
