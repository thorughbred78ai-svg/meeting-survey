/* ============================================================
   survey.js - 調查管理模組
   功能：調查清單顯示、搜尋、新增、修改、刪除
        ＋編輯調查內容（會議資訊／發送對象／額外問題／確認發送）
        ＋查看回覆統計（個別調查的出席意願與可配合時段彙整）
   關聯：會議(meetings)、出席者填答頁(respond.js)、統計報表(statistics.js)
   TODO：實際 Email 寄送（目前為產生連結供人工複製發送）
   ============================================================ */

(function () {
  const {dbGetAll, dbPut, dbDelete, dbSeedIfEmpty} = window.MS.DB;
  const {STORE_NAMES, MEETING_STATUS, MEETING_STATUS_LABEL} = window.MS.Config;
  const {showToast, generateId, filterByKeyword, confirmAction,
  formatDateTime, statusBadge, formatWeekday, debounce,} = window.MS.Utils;

const STORE = STORE_NAMES.SURVEYS;

// 問卷題型標籤對照表
const QUESTION_TYPE_LABEL = {
  text: '簡答', textarea: '詳答', radio: '單選', checkbox: '複選', rating: '滿意度評分',
};

// 共用 Modal 預設 Footer（儲存表單用），編輯問卷題目時會暫時替換為單純關閉按鈕
const DEFAULT_MODAL_FOOTER = `
  <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">取消</button>
  <button type="button" class="btn btn-primary" id="commonModalSaveBtn">儲存</button>
`;

class SurveyModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.dataList = [];
    this.filteredList = [];
    this.meetingList = [];
    this.roomList = [];
    this.attendeeList = [];
    this.keyword = '';
    this.editingId = null;
    this.viewingSurveyId = null; // 目前開啟中的「回覆統計」對應調查 id
    this.currentResponses = [];  // 目前開啟中的回覆統計資料快取
  }
  /**
   * 初始化：載入假資料 + 關聯會議清單
   */
  async init() {
    await dbSeedIfEmpty(STORE, [
      {
        id: generateId(),
        title: '114年度水資源政策協調會議 - 滿意度調查',
        meetingId: '', meetingTitle: '114年度水資源政策協調會議',
        status: MEETING_STATUS.PENDING,
        sentCount: 0, respondedCount: 0,
        deadline: Date.now() + 86400 * 1000 * 5,
        questions: [], responseLink: '', sentAt: null,
      },
      {
        id: generateId(),
        title: '下水道系統規劃設計標案審查會 - 意見調查',
        meetingId: '', meetingTitle: '下水道系統規劃設計標案審查會',
        status: MEETING_STATUS.PROGRESS,
        sentCount: 12, respondedCount: 5,
        deadline: Date.now() + 86400 * 1000 * 2,
        questions: [], responseLink: '', sentAt: null,
      },
    ]);
    await this.loadData();
  }
  /**
   * 載入調查資料與關聯會議清單
   */
  async loadData() {
    [this.dataList, this.meetingList, this.roomList, this.attendeeList] = await Promise.all([
      dbGetAll(STORE),
      dbGetAll(STORE_NAMES.MEETINGS),
      dbGetAll(STORE_NAMES.MEETING_ROOMS),
      dbGetAll(STORE_NAMES.ATTENDEES),
    ]);
    this.filteredList = filterByKeyword(this.dataList, this.keyword, ['title', 'meetingTitle', 'contactName']);
  }
  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-clipboard-check"></i> 調查管理</h4>
          <nav class="breadcrumb">首頁 / 調查管理</nav>
        </div>
      </div>
      <div class="card">
        <div class="card-body">
          <div class="table-toolbar">
            <div class="input-group" style="max-width:320px;">
              <span class="input-group-text"><i class="bi bi-search"></i></span>
              <input type="text" class="form-control" id="surveySearchInput" placeholder="搜尋調查名稱 / 會議名稱 / 窗口" value="${this.keyword}">
            </div>
            <button class="btn btn-primary" id="surveyAddBtn">
              <i class="bi bi-plus-lg"></i> 新增調查
            </button>
          </div>
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>調查名稱</th>
                  <th>對應會議</th>
                  <th>窗口</th>
                  <th>回收進度</th>
                  <th>截止日</th>
                  <th>狀態</th>
                  <th class="text-end">操作</th>
                </tr>
              </thead>
              <tbody id="surveyTableBody">${this.renderRows()}</tbody>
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
      const rate = item.sentCount > 0 ? Math.round((item.respondedCount / item.sentCount) * 100) : 0;
      return `
      <tr data-id="${item.id}">
        <td>${item.title}${item.questions?.length ? `<br><small class="text-muted">${item.questions.length} 題</small>` : ''}</td>
        <td>${item.meetingTitle ?? '-'}</td>
        <td>${item.contactName ?? '-'}${item.contactPhone ? `<br><small class="text-muted">${item.contactPhone}</small>` : ''}</td>
        <td style="min-width:140px;">
          <div class="d-flex justify-content-between small mb-1">
            <span>${item.respondedCount}/${item.sentCount}</span><span>${rate}%</span>
          </div>
          <div class="progress" style="height:6px;"><div class="progress-bar" style="width:${rate}%"></div></div>
        </td>
        <td>${formatDateTime(item.deadline)}</td>
        <td>${statusBadge(item.status, MEETING_STATUS_LABEL[item.status] ?? item.status)}</td>
        <td class="text-end row-actions">
          <button class="btn btn-sm btn-outline-info survey-questions-btn" title="編輯調查內容"><i class="bi bi-ui-checks"></i></button>
          <button class="btn btn-sm btn-outline-success survey-responses-btn" title="查看回覆統計"><i class="bi bi-bar-chart"></i></button>
          <button class="btn btn-sm btn-outline-primary survey-checkin-btn" title="${item.confirmedDate ? '產生簽到 QRCode／連結' : '需先於回覆統計確認會議日期，才能產生簽到 QRCode'}" ${item.confirmedDate ? '' : 'disabled'}><i class="bi bi-qr-code"></i></button>
          <button class="btn btn-sm btn-outline-secondary survey-edit-btn"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger survey-delete-btn"><i class="bi bi-trash"></i></button>
        </td>
      </tr>
    `;
    }).join('');
  }
  bindEvents() {
    document.getElementById('surveySearchInput')?.addEventListener('input', debounce((e) => this.search(e.target.value)));
    document.getElementById('surveyAddBtn')?.addEventListener('click', () => this.openForm(null));
    document.getElementById('surveyTableBody')?.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.survey-edit-btn')) this.openForm(id);
      else if (e.target.closest('.survey-delete-btn')) this.delete(id);
      else if (e.target.closest('.survey-questions-btn')) {
        this.openQuestionsEditor(id);
      } else if (e.target.closest('.survey-responses-btn')) {
        this.openResponsesView(id);
      } else if (e.target.closest('.survey-checkin-btn')) {
        this.openCheckinQrModal(id);
      }
    });

    // 若從「建立會議」點選建立調查切換過來，帶有待開啟的調查 id，則自動開啟「編輯調查內容」
    // 延後一個 tick 執行並加上 try/catch，避免與呼叫端的頁面切換時序衝突、也避免例外中斷整頁渲染
    if (window.MS.pendingOpenSurveyId) {
      const pendingId = window.MS.pendingOpenSurveyId;
      window.MS.pendingOpenSurveyId = null;
      setTimeout(() => {
        try {
          const survey = this.dataList.find((s) => s.id === pendingId);
          if (!survey) return;
          this.openQuestionsEditor(pendingId);

          // 自動化：若已具備發送條件（有邀請對象）且尚未發送過，開啟編輯內容後直接詢問
          // 是否要一併完成「確認發送」，不需再多點一次按鈕
          if (!survey.sentAt && survey.attendeeIds?.length > 0) {
            if (confirmAction(`此調查已有 ${survey.attendeeIds.length} 位邀請對象，是否要直接確認發送？`)) {
              this.confirmSendSurvey(survey);
            }
          }
        } catch (err) {
          console.error('[Survey] 自動開啟編輯調查內容失敗:', err);
        }
      }, 0);
    }
  }
  /**
   * 開啟新增／編輯調查表單 Modal
   * @param {string|null} id
   */
  openForm(id) {
    this.editingId = id;
    const item = id ? this.dataList.find((d) => d.id === id) : null;
    document.getElementById('commonModalFooter').innerHTML = DEFAULT_MODAL_FOOTER;
    const meetingOptions = this.meetingList.map((m) =>
      `<option value="${m.id}" ${item?.meetingId === m.id ? 'selected' : ''}>${m.title}</option>`
    ).join('');
    const statusOptions = Object.entries(MEETING_STATUS_LABEL).map(([val, label]) =>
      `<option value="${val}" ${item?.status === val ? 'selected' : ''}>${label}</option>`
    ).join('');
    document.getElementById('commonModalTitle').textContent = id ? '編輯調查' : '新增調查';
    document.getElementById('commonModalBody').innerHTML = `
      <form id="surveyForm" class="row g-3">
        <div class="col-12">
          <label class="form-label">調查名稱 <span class="text-danger">*</span></label>
          <input type="text" class="form-control" name="title" required value="${item?.title ?? ''}">
        </div>
        <div class="col-md-6">
          <label class="form-label">對應會議</label>
          <select class="form-select" name="meetingId">
            <option value="">未指定</option>
            ${meetingOptions}
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">狀態</label>
          <select class="form-select" name="status">${statusOptions}</select>
        </div>
        <div class="col-md-6">
          <label class="form-label">截止日期</label>
          <input type="date" class="form-control" name="deadline" value="${item ? this.toDateInput(item.deadline) : ''}">
        </div>
        <div class="col-12">
          <div class="alert alert-secondary small mb-0">
            <i class="bi bi-info-circle"></i> 發送對象、候選日期時段與問卷題目請於清單頁點選 <i class="bi bi-ui-checks"></i>「編輯調查內容」設定；
            回覆統計請點選 <i class="bi bi-bar-chart"></i>「查看回覆統計」查看。
          </div>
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
  toDateInput(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  async save(modal) {
    const form = document.getElementById('surveyForm');
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const meetingId = formData.get('meetingId');
    const meeting = this.meetingList.find((m) => m.id === meetingId);
    const existing = this.editingId ? this.dataList.find((d) => d.id === this.editingId) : null;
    const data = {
      id: this.editingId ?? generateId(),
      title: formData.get('title')?.trim(),
      meetingId: meetingId || '',
      meetingTitle: meeting?.title ?? '',
      roomName: meeting?.roomName ?? existing?.roomName ?? '',
      roomId: meeting?.roomId ?? existing?.roomId ?? '',
      contactName: meeting?.contactName ?? existing?.contactName ?? '',
      contactEmail: meeting?.contactEmail ?? existing?.contactEmail ?? '',
      contactPhone: meeting?.contactPhone ?? existing?.contactPhone ?? '',
      contactTitle: meeting?.contactTitle ?? existing?.contactTitle ?? '',
      rangeStart: meeting?.rangeStart ?? existing?.rangeStart ?? '',
      rangeEnd: meeting?.rangeEnd ?? existing?.rangeEnd ?? '',
      attendeeIds: meeting?.attendeeIds ? [...meeting.attendeeIds] : (existing?.attendeeIds ?? []),
      attendeeNames: meeting?.attendeeNames ? [...meeting.attendeeNames] : (existing?.attendeeNames ?? []),
      candidateSlots: meeting?.candidateSlots ? meeting.candidateSlots.map((c) => ({ ...c })) : (existing?.candidateSlots ?? []),
      status: formData.get('status'),
      deadline: formData.get('deadline') ? new Date(formData.get('deadline')).getTime() : Date.now(),
      sentCount: existing?.sentCount ?? 0,
      respondedCount: existing?.respondedCount ?? 0,
      questions: existing?.questions ?? [],
      responseLink: existing?.responseLink ?? '',
      sentAt: existing?.sentAt ?? null,
    };
    try {
      await dbPut(STORE, data);
      showToast(this.editingId ? '調查已更新' : '調查已新增');
      modal.hide();
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }
  async delete(id) {
    if (!confirmAction('確定要刪除此調查嗎？相關回覆資料將不會自動清除 (TODO)')) return;
    try {
      await dbDelete(STORE, id);
      // TODO: 連動刪除 responses store 中對應的回覆資料
      showToast('調查已刪除', 'warning');
      await this.refresh();
    } catch (err) {
      console.error(err);
      showToast('刪除失敗', 'danger');
    }
  }
  search(keyword) {
    this.keyword = keyword;
    this.filteredList = filterByKeyword(this.dataList, keyword, ['title', 'meetingTitle', 'contactName']);
    document.getElementById('surveyTableBody').innerHTML = this.renderRows();
  }
  /* ============================================================
     以下為「問卷題目編輯器」相關功能
     ============================================================ */

  /**
   * 開啟「編輯調查內容」Modal：顯示會議資訊、發送對象、額外問題編輯、確認發送
   * @param {string} id - 調查 id
   */
  openQuestionsEditor(id) {
    const survey = this.dataList.find((s) => s.id === id);
    if (!survey) return;
    survey.questions = survey.questions ?? [];
    this.editingSurveyId = id;

    document.getElementById('commonModalTitle').textContent = `編輯調查內容 - ${survey.title}`;
    document.getElementById('commonModalBody').innerHTML = `
      <div class="alert alert-light border small mb-3">
        <div class="fw-bold mb-1"><i class="bi bi-info-circle"></i> 將發送給出席者的調查資訊</div>
        <div><strong>會議名稱：</strong>${survey.meetingTitle ?? '-'}</div>
        <div><strong>會議室：</strong>${survey.roomName || '-'}</div>
        <div><strong>會議窗口：</strong>${survey.contactName || '-'}${survey.contactTitle ? `（${survey.contactTitle}）` : ''}${survey.contactEmail ? `　${survey.contactEmail}` : ''}${survey.contactPhone ? ` ${survey.contactPhone}` : ''}</div>
        <div><strong>安排區間：</strong>${survey.rangeStart && survey.rangeEnd ? `${survey.rangeStart} ~ ${survey.rangeEnd}` : '-'}</div>
      </div>

      <div class="mb-3">
        <label class="form-label fw-bold mb-1">發送對象（${survey.attendeeNames?.length ?? 0} 位）</label>
        <div class="d-flex flex-wrap gap-1">
          ${survey.attendeeNames?.length
            ? survey.attendeeNames.map((n) => `<span class="badge bg-secondary">${n}</span>`).join('')
            : '<span class="text-muted small">此會議尚未邀請任何出席者</span>'}
        </div>
      </div>

      <div class="mb-3">
        <label class="form-label fw-bold mb-1">候選日期時段（供出席者勾選可配合時段）</label>
        ${this.renderCandidateSlotsPreview(survey)}
      </div>

      <div class="mb-3 p-2 border rounded bg-light">
        <div class="fw-bold small mb-2"><i class="bi bi-plus-square"></i> 額外問題（選填，附加於標準出席意願調查之後）</div>
        <div class="row g-2 align-items-end">
          <div class="col-md-3">
            <label class="form-label small mb-1">題型</label>
            <select class="form-select form-select-sm" id="qEditorType">
              <option value="text">簡答（單行文字）</option>
              <option value="textarea">詳答（多行文字）</option>
              <option value="radio">單選題</option>
              <option value="checkbox">複選題</option>
              <option value="rating">滿意度評分（1-5分）</option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label small mb-1">題目內容</label>
            <input type="text" class="form-control form-control-sm" id="qEditorLabel" placeholder="請輸入題目文字">
          </div>
          <div class="col-md-2">
            <div class="form-check form-switch mt-4">
              <input class="form-check-input" type="checkbox" id="qEditorRequired">
              <label class="form-check-label small" for="qEditorRequired">必填</label>
            </div>
          </div>
          <div class="col-md-1">
            <button class="btn btn-primary btn-sm w-100" id="qEditorAddBtn" title="新增題目"><i class="bi bi-plus-lg"></i></button>
          </div>
        </div>
        <div class="mt-2" id="qEditorOptionsWrapper" style="display:none;">
          <label class="form-label small mb-1">選項（每行一個，僅適用單選／複選題）</label>
          <textarea class="form-control form-control-sm" id="qEditorOptions" rows="3" placeholder="選項一&#10;選項二&#10;選項三"></textarea>
        </div>
        <div class="mt-2 d-flex flex-wrap align-items-center gap-1">
          <span class="small text-muted">快速範本：</span>
          <button type="button" class="btn btn-outline-secondary btn-sm q-template-btn" data-template="parking">是否需要停車位</button>
          <button type="button" class="btn btn-outline-secondary btn-sm q-template-btn" data-template="remote">是否需視訊參與</button>
          <button type="button" class="btn btn-outline-secondary btn-sm q-template-btn" data-template="suggestion">有無其他建議事項</button>
        </div>
        <div id="questionsList" class="mt-2">${this.renderQuestionsList(survey)}</div>
      </div>

      <div class="p-2 border rounded" id="sendSection">
        ${this.renderSendSection(survey)}
      </div>
    `;

    // 此 Modal 為即時操作，不需要「儲存」按鈕，改為單一「關閉」
    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    document.getElementById('qEditorType').addEventListener('change', (e) => {
      const wrap = document.getElementById('qEditorOptionsWrapper');
      wrap.style.display = ['radio', 'checkbox'].includes(e.target.value) ? '' : 'none';
    });
    document.getElementById('qEditorAddBtn').addEventListener('click', () => this.addQuestion(survey));
    document.querySelectorAll('.q-template-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.addQuestionFromTemplate(survey, btn.dataset.template));
    });
    document.getElementById('questionsList').addEventListener('click', (e) => {
      const delBtn = e.target.closest('.q-delete-btn');
      const upBtn = e.target.closest('.q-up-btn');
      const downBtn = e.target.closest('.q-down-btn');
      if (delBtn) this.deleteQuestion(survey, delBtn.dataset.qid);
      else if (upBtn) this.moveQuestion(survey, upBtn.dataset.qid, -1);
      else if (downBtn) this.moveQuestion(survey, downBtn.dataset.qid, 1);
    });
    this.bindSendSectionEvents(survey);
  }

  /**
   * 渲染「確認發送」區塊：尚未發送時顯示發送按鈕，已發送則顯示連結與複製按鈕
   * @param {Object} survey
   * @returns {string}
   */
  renderSendSection(survey) {
    // 連結一律即時計算（而非直接顯示 DB 中舊值），避免先前版本產生的錯誤連結（file:// 下 origin 為 "null" 的問題）一直殘留
    const currentLink = `${window.location.href.split('#')[0]}#/respond?surveyId=${survey.id}`;

    if (survey.sentAt) {
      return `
        <div class="fw-bold small mb-2 text-success"><i class="bi bi-check-circle"></i> 調查已發送（${formatDateTime(survey.sentAt)}）</div>
        <label class="form-label small mb-1">調查連結（請透過 Email 或其他方式發送給出席者）</label>
        <div class="input-group input-group-sm">
          <input type="text" class="form-control" id="surveyLinkInput" value="${currentLink}" readonly>
          <button class="btn btn-outline-secondary" id="copyLinkBtn" type="button"><i class="bi bi-clipboard"></i> 複製連結</button>
        </div>
        <div class="form-text">出席者點選連結後，輸入姓名即可填答出席意願與可配合日期時段。</div>
      `;
    }
    return `
      <div class="fw-bold small mb-2"><i class="bi bi-send"></i> 確認發送</div>
      <p class="small text-muted mb-2">確認後將產生本次調查的專屬連結，供您透過 Email 發送給上方 ${survey.attendeeNames?.length ?? 0} 位出席者。</p>
      <button class="btn btn-primary btn-sm" id="confirmSendBtn" ${!survey.attendeeNames?.length ? 'disabled' : ''}>
        <i class="bi bi-send"></i> 確認發送調查
      </button>
      ${!survey.attendeeNames?.length ? '<div class="form-text text-danger">此調查尚未有邀請對象，請先至「建立會議」設定邀請名單後重新建立調查。</div>' : ''}
    `;
  }

  /**
   * 綁定「確認發送」區塊的事件（發送 / 複製連結）
   * @param {Object} survey
   */
  bindSendSectionEvents(survey) {
    document.getElementById('confirmSendBtn')?.addEventListener('click', () => this.confirmSendSurvey(survey));
    document.getElementById('copyLinkBtn')?.addEventListener('click', () => {
      const input = document.getElementById('surveyLinkInput');
      input.select();
      navigator.clipboard?.writeText(input.value).then(
        () => showToast('連結已複製到剪貼簿'),
        () => showToast('複製失敗，請手動選取複製', 'warning')
      );
    });
  }

  /**
   * 確認發送調查：產生專屬連結、更新發送人數與狀態
   * TODO：目前僅產生連結供人工複製後自行以 Email 發送，尚未串接實際寄信服務（見 modules/email.js）
   * @param {Object} survey
   */
  async confirmSendSurvey(survey) {
    if (!survey.attendeeIds?.length) {
      showToast('此調查尚未有邀請對象，無法發送', 'warning');
      return;
    }

    // 注意：file:// 協定下 window.location.origin 會是字串 "null"，
    // 不能用 origin+pathname 組合，需改用 location.href 去除 hash 片段的方式，確保連結在雙擊開啟 index.html 的情境下也能正確運作
    const link = `${window.location.href.split('#')[0]}#/respond?surveyId=${survey.id}`;
    survey.responseLink = link;
    survey.sentCount = survey.attendeeIds.length;
    survey.sentAt = Date.now();
    survey.status = MEETING_STATUS.PROGRESS;

    try {
      await dbPut(STORE, survey);
      showToast('調查連結已產生，請複製後透過 Email 發送給出席者');
      document.getElementById('sendSection').innerHTML = this.renderSendSection(survey);
      this.bindSendSectionEvents(survey);
      // 同步更新背景表格的發送狀態
      const bodyRow = document.querySelector(`#surveyTableBody tr[data-id="${survey.id}"]`);
      if (bodyRow) document.getElementById('surveyTableBody').innerHTML = this.renderRows();
    } catch (err) {
      console.error(err);
      showToast('發送失敗，請稍後再試', 'danger');
    }
  }

  /**
   * 渲染候選日期時段預覽（於「建立會議」的行事曆上選定，唯讀顯示）
   * @param {Object} survey
   * @returns {string}
   */
  renderCandidateSlotsPreview(survey) {
    const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間' };
    if (!survey.candidateSlots || survey.candidateSlots.length === 0) {
      return `<div class="alert alert-warning small mb-0"><i class="bi bi-exclamation-triangle"></i> 尚未於「建立會議」的行事曆上選定候選日期時段，出席者填答時將改為安排區間內的每一天全部時段可選。建議回到會議編輯畫面選定較精確的候選時段。</div>`;
    }
    const dates = [...new Set(survey.candidateSlots.map((c) => c.date))].sort();
    return `
      <div class="d-flex flex-wrap gap-1">
        ${dates.map((d) => {
          const slots = survey.candidateSlots.filter((c) => c.date === d).map((c) => slotLabel[c.slot] ?? c.slot);
          return `<span class="badge bg-info text-dark">${d}（${formatWeekday(d)}）${slots.join('、')}</span>`;
        }).join('')}
      </div>
    `;
  }

  /**
   * 渲染題目清單 HTML
   * @param {Object} survey
   * @returns {string}
   */
  renderQuestionsList(survey) {
    if (!survey.questions || survey.questions.length === 0) {
      return `<div class="empty-state py-3"><i class="bi bi-ui-checks"></i>尚未新增任何題目</div>`;
    }
    const lastIndex = survey.questions.length - 1;
    return `
      <ul class="list-group">
        ${survey.questions.map((q, idx) => `
          <li class="list-group-item">
            <div class="d-flex justify-content-between align-items-start gap-2">
              <div>
                <span class="badge bg-secondary me-1">${QUESTION_TYPE_LABEL[q.type] ?? q.type}</span>
                ${q.required ? '<span class="badge bg-danger me-1">必填</span>' : ''}
                <strong>${idx + 1}. ${q.label}</strong>
                ${q.options?.length ? `<div class="small text-muted mt-1">選項：${q.options.join('、')}</div>` : ''}
              </div>
              <div class="btn-group btn-group-sm flex-shrink-0">
                <button class="btn btn-outline-secondary q-up-btn" data-qid="${q.id}" title="上移" ${idx === 0 ? 'disabled' : ''}><i class="bi bi-arrow-up"></i></button>
                <button class="btn btn-outline-secondary q-down-btn" data-qid="${q.id}" title="下移" ${idx === lastIndex ? 'disabled' : ''}><i class="bi bi-arrow-down"></i></button>
                <button class="btn btn-outline-danger q-delete-btn" data-qid="${q.id}" title="刪除"><i class="bi bi-trash"></i></button>
              </div>
            </div>
          </li>
        `).join('')}
      </ul>
    `;
  }

  /**
   * 新增一題（讀取編輯器上方表單內容）
   * @param {Object} survey
   */
  async addQuestion(survey) {
    const type = document.getElementById('qEditorType').value;
    const labelInput = document.getElementById('qEditorLabel');
    const label = labelInput.value.trim();
    const required = document.getElementById('qEditorRequired').checked;

    if (!label) {
      showToast('請輸入題目內容', 'warning');
      return;
    }

    let options = [];
    if (type === 'radio' || type === 'checkbox') {
      const optionsInput = document.getElementById('qEditorOptions');
      options = optionsInput.value.split('\n').map((s) => s.trim()).filter(Boolean);
      if (options.length < 2) {
        showToast('單選／複選題至少需要 2 個選項', 'warning');
        return;
      }
      optionsInput.value = '';
    }

    survey.questions.push({ id: generateId(), type, label, required, options });
    await this.persistQuestions(survey);

    labelInput.value = '';
    document.getElementById('qEditorRequired').checked = false;
    document.getElementById('questionsList').innerHTML = this.renderQuestionsList(survey);
    showToast('題目已新增');
  }

  /**
   * 一鍵新增常用範本題目，省去手動輸入題型／題目內容／選項的步驟
   * @param {Object} survey
   * @param {string} templateKey
   */
  async addQuestionFromTemplate(survey, templateKey) {
    const templates = {
      parking: { type: 'radio', label: '是否需要停車位', required: false, options: ['需要', '不需要'] },
      remote: { type: 'radio', label: '是否需要視訊參與方式', required: false, options: ['是', '否'] },
      suggestion: { type: 'textarea', label: '有無其他建議事項', required: false, options: [] },
    };
    const tpl = templates[templateKey];
    if (!tpl) return;

    survey.questions.push({ id: generateId(), ...tpl });
    await this.persistQuestions(survey);
    document.getElementById('questionsList').innerHTML = this.renderQuestionsList(survey);
    showToast(`已加入範本題目：${tpl.label}`);
  }

  /**
   * 刪除指定題目
   * @param {Object} survey
   * @param {string} qid
   */
  async deleteQuestion(survey, qid) {
    if (!confirmAction('確定要刪除此題目嗎？')) return;
    survey.questions = survey.questions.filter((q) => q.id !== qid);
    await this.persistQuestions(survey);
    document.getElementById('questionsList').innerHTML = this.renderQuestionsList(survey);
    showToast('題目已刪除', 'warning');
  }

  /**
   * 上移／下移題目排序
   * @param {Object} survey
   * @param {string} qid
   * @param {number} direction - -1 上移／+1 下移
   */
  async moveQuestion(survey, qid, direction) {
    const idx = survey.questions.findIndex((q) => q.id === qid);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= survey.questions.length) return;

    [survey.questions[idx], survey.questions[targetIdx]] = [survey.questions[targetIdx], survey.questions[idx]];
    await this.persistQuestions(survey);
    document.getElementById('questionsList').innerHTML = this.renderQuestionsList(survey);
  }

  /**
   * 將題目陣列寫回 IndexedDB，並同步更新表格上的題數顯示
   * @param {Object} survey
   */
  async persistQuestions(survey) {
    try {
      await dbPut(STORE, survey);
      const bodyRow = document.querySelector(`#surveyTableBody tr[data-id="${survey.id}"]`);
      if (bodyRow) {
        document.getElementById('surveyTableBody').innerHTML = this.renderRows();
      }
    } catch (err) {
      console.error(err);
      showToast('儲存問卷題目失敗', 'danger');
    }
  }

  /* ============================================================
     以下為「查看回覆統計」相關功能
     ============================================================ */

  /**
   * 開啟查看回覆統計 Modal：列出各出席者填答明細、彙整日期×時段可配合人數，
   * 並在符合資格時（全數回覆 或 已過截止日隔天）提供「確認會議日期時段」與 Email 通知功能
   * @param {string} id - 調查 id
   */
  /**
   * 等待 QRCode 全域函式庫就緒（因備援 CDN 是失敗後才動態插入，需要一點載入時間）
   * 每 200ms 檢查一次，最多等待約 2 秒
   * @returns {Promise<boolean>}
   */
  waitForQrCodeLib() {
    return new Promise((resolve) => {
      if (typeof QRCode !== 'undefined') {
        resolve(true);
        return;
      }
      let attempts = 0;
      const timer = setInterval(() => {
        attempts += 1;
        if (typeof QRCode !== 'undefined') {
          clearInterval(timer);
          resolve(true);
        } else if (attempts >= 10) {
          clearInterval(timer);
          resolve(false);
        }
      }, 200);
    });
  }

  /**
   * 開啟簽到 QRCode／連結 Modal：供主辦單位列印或投影供現場出席者掃描／點擊進入簽到頁
   * 僅在調查已確認會議日期（confirmedDate）時可用，因簽到頁需要明確的會議時間資訊
   * @param {string} id - 調查 id
   */
  async openCheckinQrModal(id) {
    const survey = this.dataList.find((s) => s.id === id);
    if (!survey) return;
    if (!survey.confirmedDate) {
      showToast('請先於「查看回覆統計」確認會議日期，才能產生簽到 QRCode', 'warning');
      return;
    }

    const link = `${window.location.href.split('#')[0]}#/checkin?surveyId=${survey.id}`;

    document.getElementById('commonModalTitle').textContent = `簽到 QRCode - ${survey.meetingTitle ?? survey.title}`;
    document.getElementById('commonModalBody').innerHTML = `
      <div class="text-center mb-3">
        <div id="checkinQrWrapper" class="d-inline-block p-2 border rounded bg-white">
          <div class="text-muted small py-5"><i class="bi bi-hourglass-split"></i> QRCode 產生中...</div>
        </div>
      </div>
      <label class="form-label small mb-1">簽到連結（可供無法掃描 QRCode 的出席者手動輸入）</label>
      <div class="input-group input-group-sm mb-2">
        <input type="text" class="form-control" id="checkinLinkInput" value="${link}" readonly>
        <button class="btn btn-outline-secondary" id="copyCheckinLinkBtn" type="button"><i class="bi bi-clipboard"></i> 複製連結</button>
      </div>
      <div class="form-text">建議將 QRCode 列印張貼或投影於會場入口，出席者掃描後即可線上簽到並電子簽名；也可點選簽到頁上的「簽到狀況」即時查看目前已簽到人數。</div>
    `;
    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    const modalEl = document.getElementById('commonModal');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();

    document.getElementById('copyCheckinLinkBtn').addEventListener('click', () => {
      const input = document.getElementById('checkinLinkInput');
      input.select();
      navigator.clipboard?.writeText(input.value).then(
        () => showToast('連結已複製到剪貼簿'),
        () => showToast('複製失敗，請手動選取複製', 'warning')
      );
    });

    // 非同步產生 QRCode 圖片（避免函式庫載入延遲卡住 Modal 開啟）
    // 若主要 CDN 失敗，index.html 會自動改載備援 CDN（非同步），所以這裡先短暫重試等待，
    // 而非一偵測到尚未載入就立刻判定失敗
    const qrLibReady = await this.waitForQrCodeLib();
    if (!qrLibReady) {
      document.getElementById('checkinQrWrapper').innerHTML =
        `<div class="text-danger small py-4">
          <i class="bi bi-exclamation-triangle"></i> QRCode 圖片元件載入失敗，請重新整理頁面後再試一次<br>
          <span class="text-muted">不影響使用：您也可以直接複製上方連結，用其他方式（例如貼到通訊軟體、或自行用線上 QRCode 產生器）提供給出席者。</span>
        </div>`;
      return;
    }
    try {
      const dataUrl = await QRCode.toDataURL(link, { width: 240, margin: 1 });
      const wrapper = document.getElementById('checkinQrWrapper');
      if (wrapper) {
        wrapper.innerHTML = `
          <img src="${dataUrl}" alt="簽到 QRCode" width="240" height="240">
          <div class="mt-2">
            <a href="${dataUrl}" download="簽到QRCode-${survey.meetingTitle ?? survey.title}.png" class="btn btn-outline-primary btn-sm">
              <i class="bi bi-download"></i> 下載 QRCode 圖片
            </a>
          </div>
        `;
      }
    } catch (err) {
      console.error(err);
      const wrapper = document.getElementById('checkinQrWrapper');
      if (wrapper) wrapper.innerHTML = `<div class="text-danger small py-5">QRCode 產生失敗</div>`;
    }
  }

  async openResponsesView(id) {
    const survey = this.dataList.find((s) => s.id === id);
    if (!survey) return;
    this.viewingSurveyId = id;

    const allResponses = await dbGetAll(STORE_NAMES.RESPONSES);
    const responses = allResponses.filter((r) => r.surveyId === id);
    this.currentResponses = responses;

    document.getElementById('commonModalTitle').textContent = `回覆統計 - ${survey.title}`;
    document.getElementById('commonModalBody').innerHTML = this.renderResponsesViewBody(survey, responses);

    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    const modalEl = document.getElementById('commonModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();

    // 事件一律採委派方式綁在 commonModalBody 本身，避免每次重新渲染內容後重複疊加監聽器
    this.bindResponsesViewEvents();
  }

  /**
   * 渲染回覆統計 Modal 內容（明細表 + 彙整表 + 視資格顯示的會議確認區塊）
   * @param {Object} survey
   * @param {Array<Object>} responses
   * @returns {string}
   */
  renderResponsesViewBody(survey, responses) {
    const invitedCount = survey.attendeeIds?.length ?? 0;
    const eligible = this.isConfirmEligible(survey, responses);

    return `
      <div class="mb-3 small text-muted d-flex align-items-center gap-2">
        <span>已回覆 ${responses.length} 位（受邀 ${invitedCount} 位）</span>
        ${eligible ? '<span class="badge bg-success">可確認會議日期</span>' : '<span class="badge bg-secondary">尚未達確認資格</span>'}
      </div>
      ${!eligible ? `<div class="alert alert-light border small">
        <i class="bi bi-info-circle"></i> 需「受邀者全部回覆」或「已過截止日隔日」，才能確認會議日期時段並發送通知。
        ${survey.deadline ? `目前截止日：${formatDateTime(survey.deadline)}` : ''}
      </div>` : ''}

      <div class="mb-4">
        <label class="form-label fw-bold">各出席者填答明細</label>
        ${this.renderResponsesTable(responses)}
      </div>
      <div class="mb-4">
        <label class="form-label fw-bold">日期／時段可配合人數彙整（僅計願意出席者）</label>
        ${this.renderAvailabilitySummary(responses, eligible)}
      </div>
      <div id="confirmSection">
        ${eligible ? this.renderConfirmationSection(survey) : ''}
      </div>
    `;
  }

  /**
   * 判斷此調查是否符合「確認會議日期」資格：受邀者全數回覆，或已過截止日隔天
   * @param {Object} survey
   * @param {Array<Object>} responses
   * @returns {boolean}
   */
  isConfirmEligible(survey, responses) {
    const invitedCount = survey.attendeeIds?.length ?? 0;
    if (invitedCount > 0 && responses.length >= invitedCount) return true;
    if (survey.deadline && Date.now() > survey.deadline + 86400 * 1000) return true;
    return false;
  }

  /**
   * 渲染各出席者填答明細表格
   * @param {Array<Object>} responses
   * @returns {string}
   */
  renderResponsesTable(responses) {
    if (responses.length === 0) {
      return `<div class="empty-state py-3"><i class="bi bi-inbox"></i>目前尚無出席者回覆</div>`;
    }
    const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間' };
    return `
      <div class="table-responsive">
        <table class="table table-sm table-bordered align-middle">
          <thead><tr><th>姓名</th><th>出席意願</th><th>可配合日期時段</th><th>餐點喜好</th><th>飲品喜好</th></tr></thead>
          <tbody>
            ${responses.map((r) => `
              <tr>
                <td>${r.attendeeName}</td>
                <td>${r.willing === 'yes'
                  ? '<span class="badge bg-success">願意出席</span>'
                  : '<span class="badge bg-secondary">無法出席</span>'}</td>
                <td class="small">${r.availability?.length
                  ? r.availability.map((a) => `${a.date}（${slotLabel[a.slot] ?? a.slot}）`).join('、')
                  : '-'}</td>
                <td class="small">${r.mealPref || '-'}</td>
                <td class="small">${r.drinkPref || '-'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * 彙整所有「願意出席」回覆的日期×時段可配合人數
   * @param {Array<Object>} responses
   * @param {boolean} selectable - 是否顯示「選擇此時段」按鈕（符合確認資格時才顯示）
   * @returns {string}
   */
  renderAvailabilitySummary(responses, selectable = false) {
    const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間' };
    const countMap = new Map(); // key: `${date}_${slot}` -> { date, slot, count, names: [] }

    responses.filter((r) => r.willing === 'yes').forEach((r) => {
      (r.availability || []).forEach((a) => {
        const key = `${a.date}_${a.slot}`;
        if (!countMap.has(key)) countMap.set(key, { date: a.date, slot: a.slot, count: 0, names: [] });
        const entry = countMap.get(key);
        entry.count += 1;
        entry.names.push(r.attendeeName);
      });
    });

    const entries = [...countMap.values()].sort((a, b) => b.count - a.count || (a.date + a.slot).localeCompare(b.date + b.slot));
    if (entries.length === 0) {
      return `<div class="empty-state py-3"><i class="bi bi-calendar-x"></i>尚無可配合日期時段的回覆資料</div>`;
    }

    const survey = this.dataList.find((s) => s.id === this.viewingSurveyId);

    return `
      <div class="table-responsive">
        <table class="table table-sm table-bordered text-center align-middle">
          <thead><tr><th>日期</th><th>時段</th><th>可配合人數</th><th>名單</th>${selectable ? '<th>操作</th>' : ''}</tr></thead>
          <tbody>
            ${entries.map((e, idx) => {
              const isConfirmed = survey?.confirmedDate === e.date && survey?.confirmedSlot === e.slot;
              const isRecommended = selectable && idx === 0 && !survey?.confirmedDate;
              return `
              <tr class="${isConfirmed ? 'table-success' : ''}">
                <td>${e.date}（${formatWeekday(e.date)}）</td>
                <td>${slotLabel[e.slot] ?? e.slot}</td>
                <td><span class="badge bg-primary">${e.count} 人</span>${isRecommended ? ' <span class="badge bg-warning text-dark">推薦</span>' : ''}</td>
                <td class="small text-start">${e.names.join('、')}</td>
                ${selectable ? `<td>
                  <button type="button" class="btn btn-sm ${isConfirmed ? 'btn-success' : 'btn-outline-success'} confirm-slot-btn" data-date="${e.date}" data-slot="${e.slot}">
                    ${isConfirmed ? '<i class="bi bi-check-circle-fill"></i> 已選定' : '選擇此時段'}
                  </button>
                </td>` : ''}
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * 渲染「會議日期確認 / Email 通知」區塊
   * @param {Object} survey
   * @returns {string}
   */
  renderConfirmationSection(survey) {
    if (!survey.confirmedDate || !survey.confirmedSlot) {
      return `<div class="alert alert-light border small mb-0"><i class="bi bi-hand-index"></i> 請於上方彙整表點選「選擇此時段」以確認會議日期。</div>`;
    }

    const room = this.roomList.find((r) => r.id === survey.roomId || r.name === survey.roomName) || {};
    const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間' }[survey.confirmedSlot] ?? survey.confirmedSlot;
    const content = this.buildNotificationText(survey, room);
    const recipientEmails = (survey.attendeeIds || [])
      .map((aid) => this.attendeeList.find((a) => a.id === aid)?.email)
      .filter(Boolean);
    const mailtoHref = `mailto:?bcc=${recipientEmails.join(',')}&subject=${encodeURIComponent(`【會議確認通知】${survey.meetingTitle ?? survey.title}`)}&body=${encodeURIComponent(content)}`;

    return `
      <div class="p-3 border rounded bg-light">
        <div class="fw-bold small mb-2"><i class="bi bi-calendar-check"></i> 會議確認資訊</div>
        <table class="table table-sm table-borderless mb-3">
          <tbody>
            <tr><td class="text-muted" style="width:110px;">會議名稱</td><td>${survey.meetingTitle ?? '-'}</td></tr>
            <tr><td class="text-muted">日期與時段</td><td>${survey.confirmedDate}（${formatWeekday(survey.confirmedDate)}）${slotLabel}</td></tr>
            <tr><td class="text-muted">地點</td><td>${survey.roomName || '-'}${room.location ? `（${room.location}）` : ''}</td></tr>
            <tr><td class="text-muted">窗口資訊</td><td>${survey.contactName || '-'}${survey.contactTitle ? `（${survey.contactTitle}）` : ''}${survey.contactEmail ? `　${survey.contactEmail}` : ''}${survey.contactPhone ? `　${survey.contactPhone}` : ''}</td></tr>
            <tr><td class="text-muted">停車資訊</td><td>${room.parkingInfo || '無提供資訊'}</td></tr>
          </tbody>
        </table>
        ${room.parkingImage ? `
          <div class="mb-3">
            <label class="form-label small mb-1 text-muted">停車資訊圖片</label><br>
            <img src="${room.parkingImage}" alt="停車資訊圖片" style="max-width:100%; max-height:280px; object-fit:contain;" class="border rounded">
          </div>
        ` : ''}

        <div class="mb-2">
          <label class="form-label small mb-1">雲端審閱連結網址（選填，例如會議資料雲端硬碟連結）</label>
          <input type="url" class="form-control form-control-sm" id="cloudLinkInput" placeholder="https://..." value="${survey.cloudLink || ''}">
          <div class="form-text">輸入後通知內容會即時更新，不需另外按產生。</div>
        </div>

        <div id="notifyOutputWrapper" class="mt-2">
          <label class="form-label small mb-1">通知內容（已自動產生，可複製後貼到 Email，或直接開啟郵件軟體）</label>
          <textarea class="form-control form-control-sm" id="notifyContentText" rows="8" readonly>${content}</textarea>
          <div class="d-flex gap-2 mt-2">
            <button type="button" class="btn btn-outline-secondary btn-sm" id="copyNotifyBtn"><i class="bi bi-clipboard"></i> 複製內容</button>
            <a href="${mailtoHref}" class="btn btn-outline-primary btn-sm" id="openMailBtn"><i class="bi bi-envelope"></i> 開啟郵件軟體寄送</a>
          </div>
          ${survey.notifiedAt ? `<div class="form-text text-success mt-1"><i class="bi bi-check-circle"></i> 已於 ${formatDateTime(survey.notifiedAt)} 複製或開啟過通知</div>` : ''}
        </div>

        <hr>
        <div class="d-flex justify-content-between align-items-center">
          <div class="small text-muted"><i class="bi bi-qr-code"></i> 會議日期已確認，可產生現場簽到用的 QRCode／連結</div>
          <button type="button" class="btn btn-outline-primary btn-sm" id="openCheckinQrBtn"><i class="bi bi-qr-code"></i> 產生簽到 QRCode</button>
        </div>
      </div>
    `;
  }

  /**
   * 組出寄送給出席者的會議確認通知文字內容
   * @param {Object} survey
   * @param {Object} room
   * @returns {string}
   */
  buildNotificationText(survey, room) {
    const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間' }[survey.confirmedSlot] ?? survey.confirmedSlot;
    const lines = [
      `【會議確認通知】${survey.meetingTitle ?? survey.title}`,
      '',
      `會議名稱：${survey.meetingTitle ?? survey.title}`,
      `日期與時段：${survey.confirmedDate}（${formatWeekday(survey.confirmedDate)}）${slotLabel}`,
      `地點：${survey.roomName || '-'}${room?.location ? `（${room.location}）` : ''}`,
      `窗口資訊：${survey.contactName || '-'}${survey.contactTitle ? `（${survey.contactTitle}）` : ''}${survey.contactEmail ? `　${survey.contactEmail}` : ''}${survey.contactPhone ? `　${survey.contactPhone}` : ''}`,
      `停車資訊：${room?.parkingInfo || '無提供資訊'}${room?.parkingImage ? '（附停車位置圖，請至系統查看或洽窗口索取）' : ''}`,
    ];
    if (survey.cloudLink) lines.push(`雲端審閱連結：${survey.cloudLink}`);
    lines.push('', '請準時出席，如有問題請聯繫上方窗口，謝謝。');
    return lines.join('\n');
  }

  /**
   * 選定（或取消選定）某日期時段作為會議最終確認時段
   * @param {Object} survey
   * @param {string} date
   * @param {string} slot
   */
  async selectConfirmedSlot(survey, date, slot) {
    const isSame = survey.confirmedDate === date && survey.confirmedSlot === slot;
    survey.confirmedDate = isSame ? '' : date;
    survey.confirmedSlot = isSame ? '' : slot;
    survey.confirmedAt = isSame ? null : Date.now();
    if (isSame) {
      survey.notifiedAt = null; // 取消確認時，先前產生的通知內容也一併視為失效
    }

    try {
      await dbPut(STORE, survey);
      showToast(isSame ? '已取消選定此時段' : '已選定會議日期時段');
      document.getElementById('commonModalBody').innerHTML = this.renderResponsesViewBody(survey, this.currentResponses);
      document.getElementById('surveyTableBody').innerHTML = this.renderRows();
    } catch (err) {
      console.error(err);
      showToast('儲存失敗', 'danger');
    }
  }

  /**
   * 綁定回覆統計 Modal 的互動事件（選擇時段／即時更新通知內容／複製／開啟郵件）
   * 全部採事件委派方式綁在 commonModalBody 本身，因為內容會隨確認狀態多次以 innerHTML 重新渲染，
   * 若每次重新渲染後都重新綁定，會導致監聽器疊加、點擊觸發多次
   */
  bindResponsesViewEvents() {
    const modalBody = document.getElementById('commonModalBody');

    modalBody.addEventListener('click', (e) => {
      const survey = this.dataList.find((s) => s.id === this.viewingSurveyId);
      if (!survey) return;

      const slotBtn = e.target.closest('.confirm-slot-btn');
      if (slotBtn) {
        this.selectConfirmedSlot(survey, slotBtn.dataset.date, slotBtn.dataset.slot);
        return;
      }
      if (e.target.closest('#copyNotifyBtn')) {
        const textEl = document.getElementById('notifyContentText');
        textEl.select();
        navigator.clipboard?.writeText(textEl.value).then(
          () => showToast('通知內容已複製到剪貼簿'),
          () => showToast('複製失敗，請手動選取複製', 'warning')
        );
        this.markNotified(survey);
        return;
      }
      if (e.target.closest('#openMailBtn')) {
        this.markNotified(survey);
        return;
      }
      if (e.target.closest('#openCheckinQrBtn')) {
        this.openCheckinQrModal(survey.id);
      }
    });

    // 雲端審閱連結網址輸入時，即時（防抖）更新通知內容預覽，不需另外按「產生」
    modalBody.addEventListener('input', debounce((e) => {
      if (e.target.id !== 'cloudLinkInput') return;
      const survey = this.dataList.find((s) => s.id === this.viewingSurveyId);
      if (survey) this.updateNotifyPreview(survey);
    }));
  }

  /**
   * 依目前雲端連結輸入框內容，即時更新通知文字預覽與 mailto 連結（不寫入資料庫，僅畫面預覽）
   * @param {Object} survey
   */
  updateNotifyPreview(survey) {
    const room = this.roomList.find((r) => r.id === survey.roomId || r.name === survey.roomName) || {};
    const cloudLink = document.getElementById('cloudLinkInput')?.value.trim() || '';
    const previewSurvey = { ...survey, cloudLink };

    const content = this.buildNotificationText(previewSurvey, room);
    const textEl = document.getElementById('notifyContentText');
    if (textEl) textEl.value = content;

    const recipientEmails = (survey.attendeeIds || [])
      .map((aid) => this.attendeeList.find((a) => a.id === aid)?.email)
      .filter(Boolean);
    const subject = encodeURIComponent(`【會議確認通知】${survey.meetingTitle ?? survey.title}`);
    const body = encodeURIComponent(content);
    const mailBtn = document.getElementById('openMailBtn');
    if (mailBtn) mailBtn.href = `mailto:?bcc=${recipientEmails.join(',')}&subject=${subject}&body=${body}`;
  }

  /**
   * 使用者實際複製內容或開啟郵件軟體時，才視為「已通知」並寫入資料庫（含當下輸入的雲端連結）
   * TODO：目前為產生文字內容供人工複製或透過 mailto 開啟郵件軟體，尚未串接實際自動寄信服務
   * @param {Object} survey
   */
  async markNotified(survey) {
    survey.cloudLink = document.getElementById('cloudLinkInput')?.value.trim() || '';
    survey.notifiedAt = Date.now();
    try {
      await dbPut(STORE, survey);
    } catch (err) {
      console.error(err);
    }
  }

  async refresh() {
    await this.loadData();
    this.render();
    this.bindEvents();
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.survey = SurveyModule;
})();
