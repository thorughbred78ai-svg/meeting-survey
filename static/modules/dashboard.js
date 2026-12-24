/* ============================================================
   dashboard.js - 首頁儀表板模組
   顯示：今日會議/待調查/調查中/已完成 統計卡（點選可查看詳細清單）、
        熱門會議室、圖表區、近期通知（點選可查看詳細內容）
   統計卡與近期通知已串接真實資料（meetings / surveys / responses）
   ============================================================ */

(function () {
  const { dbGetAll } = window.MS.DB;
  const { STORE_NAMES, MEETING_STATUS, MEETING_STATUS_LABEL } = window.MS.Config;
  const { todoBadge, formatDateTime, statusBadge } = window.MS.Utils;

  const SLOT_LABEL = { morning: '上午', afternoon: '下午', evening: '夜間', allday: '全天' };

  /** 將 timestamp 轉為日期字串 yyyy-MM-dd */
  function toDateOnly(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /**
   * 將會議室的不可借用規則轉為 FullCalendar 背景事件
   * @param {Object} room
   * @returns {Array<Object>}
   */
  function buildRoomBlockedEvents(room) {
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

class DashboardModule {
  constructor() {
    this.container = document.getElementById('pageContainer');
    this.chartInstance = null; // Chart.js 實例，供 refresh 時銷毀重建
    this.roomCalendarInstance = null; // 會議室使用行事曆（FullCalendar 實例）

    this.meetingList = [];
    this.surveyList = [];
    this.responseList = [];
    this.roomList = [];
    this.notifications = [];
  }

  /**
   * 初始化：從 IndexedDB 載入會議／調查／回覆／會議室等真實資料
   */
  async init() {
    await this.loadData();
  }

  async loadData() {
    [this.meetingList, this.surveyList, this.responseList, this.roomList] = await Promise.all([
      dbGetAll(STORE_NAMES.MEETINGS),
      dbGetAll(STORE_NAMES.SURVEYS),
      dbGetAll(STORE_NAMES.RESPONSES),
      dbGetAll(STORE_NAMES.MEETING_ROOMS),
    ]);
    this.notifications = this.buildNotifications();
  }

  /**
   * 依會議 id 找出對應調查（若有）
   * @param {string} meetingId
   * @returns {Object|undefined}
   */
  findSurveyByMeetingId(meetingId) {
    return this.surveyList.find((s) => s.meetingId === meetingId);
  }

  /**
   * 計算會議的「有效日期」：若已確認會議時段則採確認日期，否則採候選最早日期
   * @param {Object} meeting
   * @returns {string}
   */
  effectiveDate(meeting) {
    const survey = this.findSurveyByMeetingId(meeting.id);
    if (survey?.confirmedDate) return survey.confirmedDate;
    return meeting.startTime ? toDateOnly(meeting.startTime) : '';
  }

  render() {
    this.container.innerHTML = `
      <div class="page-header">
        <div>
          <h4><i class="bi bi-speedometer2"></i> Dashboard</h4>
          <nav class="breadcrumb">首頁總覽</nav>
        </div>
        <button class="btn btn-outline-secondary btn-sm" id="dashboardRefreshBtn">
          <i class="bi bi-arrow-clockwise"></i> 重新整理
        </button>
      </div>

      ${this.renderStatCards()}

      <div class="row g-3 mt-1">
        <div class="col-lg-6">
          <div class="card h-100">
            <div class="card-header d-flex justify-content-between align-items-center">
              <span><i class="bi bi-bar-chart-line"></i> 調查完成趨勢</span>
              ${todoBadge('圖表資料串接中')}
            </div>
            <div class="card-body">
              <canvas id="surveyTrendChart" height="110"></canvas>
            </div>
          </div>
        </div>

        <div class="col-lg-6">
          <div class="card h-100">
            <div class="card-header d-flex justify-content-between align-items-center">
              <span><i class="bi bi-calendar-week"></i> 會議室使用行事曆</span>
              <select class="form-select form-select-sm" id="dashboardRoomSelect" style="width:auto;">
                ${this.roomList.map((r) => `<option value="${r.id}">${r.name}</option>`).join('')}
              </select>
            </div>
            <div class="card-body">
              ${this.roomList.length === 0
                ? `<div class="empty-state py-3"><i class="bi bi-inbox"></i>尚無會議室資料</div>`
                : `
                  <div class="d-flex flex-wrap gap-3 small mb-2">
                    <span><span class="d-inline-block rounded-circle me-1" style="width:10px;height:10px;background:#f59e0b;"></span>調查候選時段</span>
                    <span><span class="d-inline-block rounded-circle me-1" style="width:10px;height:10px;background:#16a34a;"></span>已確認會議時段</span>
                    <span><span class="d-inline-block rounded-circle me-1" style="width:10px;height:10px;background:#ef4444;"></span>會議室不可借用</span>
                  </div>
                  <div id="dashboardRoomCalendar"></div>
                  <div id="dashboardRoomDetailPanel" class="mt-2 p-2 border rounded bg-light small text-muted">
                    <i class="bi bi-hand-index"></i> 點選行事曆上的事件即可查看詳細資訊
                  </div>
                `}
            </div>
          </div>
        </div>
      </div>

      <div class="row g-3 mt-1">
        <div class="col-12">
          <div class="card">
            <div class="card-header"><i class="bi bi-bell"></i> 近期通知</div>
            <div class="card-body p-0">
              ${this.renderNotifications()}
            </div>
          </div>
        </div>
      </div>
    `;

    this.renderChart();
    this.renderRoomCalendar(this.roomList[0]?.id);
  }

  /**
   * 渲染四張統計卡片 HTML（皆可點選查看詳細清單）
   * @returns {string}
   */
  renderStatCards() {
    const today = toDateOnly(Date.now());
    const todayMeetings = this.meetingList.filter((m) => m.status !== MEETING_STATUS.CANCEL && this.effectiveDate(m) === today);
    const pendingMeetings = this.meetingList.filter((m) => m.status === MEETING_STATUS.PENDING);
    const progressMeetings = this.meetingList.filter((m) => m.status === MEETING_STATUS.PROGRESS);
    const doneMeetings = this.meetingList.filter((m) => m.status === MEETING_STATUS.DONE);

    this.statGroups = {
      today: { label: '今日會議', list: todayMeetings },
      pending: { label: '待調查', list: pendingMeetings },
      progress: { label: '調查中', list: progressMeetings },
      done: { label: '已完成', list: doneMeetings },
    };

    const cards = [
      { key: 'today', label: '今日會議', value: todayMeetings.length, icon: 'bi-calendar-event', cls: 'bg-today' },
      { key: 'pending', label: '待調查', value: pendingMeetings.length, icon: 'bi-hourglass-split', cls: 'bg-pending' },
      { key: 'progress', label: '調查中', value: progressMeetings.length, icon: 'bi-arrow-repeat', cls: 'bg-progress' },
      { key: 'done', label: '已完成', value: doneMeetings.length, icon: 'bi-check-circle', cls: 'bg-done' },
    ];

    return `
      <div class="row g-3">
        ${cards.map((c) => `
          <div class="col-sm-6 col-xl-3">
            <div class="card stat-card ${c.cls} p-3 stat-card-clickable" data-stat-key="${c.key}" role="button" style="cursor:pointer;">
              <i class="bi ${c.icon} stat-icon"></i>
              <div class="stat-value">${c.value}</div>
              <div>${c.label}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /**
   * 初始化／切換「會議室使用行事曆」：橘＝調查候選時段、綠＝已確認會議時段、紅＝會議室不可借用
   * @param {string} roomId
   */
  renderRoomCalendar(roomId) {
    const calendarEl = document.getElementById('dashboardRoomCalendar');
    if (!calendarEl || typeof FullCalendar === 'undefined') return;

    if (this.roomCalendarInstance) {
      try { this.roomCalendarInstance.destroy(); } catch (err) { /* 容器可能已不在畫面中，忽略 */ }
      this.roomCalendarInstance = null;
    }

    const room = this.roomList.find((r) => r.id === roomId);
    if (!room) return;

    this.roomCalendarInstance = new FullCalendar.Calendar(calendarEl, {
      initialView: 'dayGridMonth',
      height: 380,
      headerToolbar: { left: 'prev,next today', center: 'title', right: '' },
      eventSources: [
        { id: 'blocked', events: buildRoomBlockedEvents(room) },
        { id: 'usage', events: this.buildRoomUsageEvents(room) },
      ],
      eventClick: (info) => this.showRoomEventDetail(info.event),
    });
    this.roomCalendarInstance.render();
  }

  /**
   * 依「會議候選時段」與「調查已確認時段」組出指定會議室的使用行事曆事件
   * @param {Object} room
   * @returns {Array<Object>}
   */
  buildRoomUsageEvents(room) {
    const events = [];
    const roomMeetings = this.meetingList.filter((m) => m.roomId === room.id && m.status !== MEETING_STATUS.CANCEL);

    roomMeetings.forEach((meeting) => {
      const survey = this.findSurveyByMeetingId(meeting.id);
      const confirmed = survey?.confirmedDate && survey?.confirmedSlot;

      if (confirmed) {
        events.push({
          start: survey.confirmedDate,
          allDay: true,
          title: `✅ ${meeting.title}`,
          color: '#16a34a',
          extendedProps: {
            kind: '已確認會議時段', meetingId: meeting.id, meetingTitle: meeting.title,
            date: survey.confirmedDate, slotText: SLOT_LABEL[survey.confirmedSlot] ?? survey.confirmedSlot,
            status: MEETING_STATUS_LABEL[meeting.status] ?? meeting.status,
            contactName: meeting.contactName, attendeeCount: meeting.attendeeIds?.length ?? 0,
          },
        });
      } else {
        (meeting.candidateSlots || []).forEach((c) => {
          events.push({
            start: c.date,
            allDay: true,
            title: `🔍 ${meeting.title}（${SLOT_LABEL[c.slot] ?? c.slot}）`,
            color: '#f59e0b',
            extendedProps: {
              kind: '調查候選時段', meetingId: meeting.id, meetingTitle: meeting.title,
              date: c.date, slotText: SLOT_LABEL[c.slot] ?? c.slot,
              status: MEETING_STATUS_LABEL[meeting.status] ?? meeting.status,
              contactName: meeting.contactName, attendeeCount: meeting.attendeeIds?.length ?? 0,
            },
          });
        });
      }
    });

    return events;
  }

  /**
   * 點選會議室行事曆上的事件時，於下方詳情面板顯示完整資訊（含前往編輯會議連結）
   * @param {Object} event - FullCalendar 事件物件
   */
  showRoomEventDetail(event) {
    const panel = document.getElementById('dashboardRoomDetailPanel');
    if (!panel) return;
    const p = event.extendedProps;

    if (!p?.kind) {
      panel.innerHTML = `<i class="bi bi-calendar-x"></i> ${event.title || '此日期會議室設定為不可借用'}`;
      return;
    }

    const badgeColor = p.kind === '已確認會議時段' ? 'success' : 'warning';
    panel.classList.remove('text-muted');
    panel.innerHTML = `
      <div class="d-flex justify-content-between align-items-start">
        <div>
          <span class="badge bg-${badgeColor}">${p.kind}</span>
          <a href="#" class="dashboard-meeting-link fw-bold ms-1" data-meeting-id="${p.meetingId}">${p.meetingTitle}</a>
          <div class="small text-muted mt-1">
            ${p.date}（${p.slotText}）．${p.status}．窗口：${p.contactName || '-'}．邀請 ${p.attendeeCount} 位
          </div>
        </div>
      </div>
    `;
    panel.querySelector('.dashboard-meeting-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.goToMeetingEdit(p.meetingId);
    });
  }

  /**
   * 依調查發送、會議確認、出席者回覆等真實事件，組出「近期通知」清單（依時間新到舊排序）
   * @returns {Array<Object>}
   */
  buildNotifications() {
    const items = [];

    this.surveyList.forEach((s) => {
      if (s.sentAt) {
        items.push({
          id: `sent-${s.id}`, time: s.sentAt, type: 'survey_sent',
          text: `「${s.title}」調查已發送（${s.attendeeNames?.length ?? 0} 位出席者）`,
          refId: s.id,
        });
      }
      if (s.confirmedAt && s.confirmedDate) {
        items.push({
          id: `confirmed-${s.id}`, time: s.confirmedAt, type: 'survey_confirmed',
          text: `「${s.title}」已確認會議日期：${s.confirmedDate}（${SLOT_LABEL[s.confirmedSlot] ?? s.confirmedSlot}）`,
          refId: s.id,
        });
      }
    });

    this.responseList.forEach((r) => {
      const survey = this.surveyList.find((s) => s.id === r.surveyId);
      items.push({
        id: `resp-${r.id}`, time: r.submittedAt, type: 'response_submitted',
        text: `${r.attendeeName} 已回覆「${survey?.title ?? '調查'}」（${r.willing === 'yes' ? '願意出席' : '無法出席'}）`,
        refId: r.id,
      });
    });

    return items.sort((a, b) => b.time - a.time).slice(0, 10);
  }

  /**
   * 渲染近期通知清單 HTML（皆可點選查看詳細內容）
   * @returns {string}
   */
  renderNotifications() {
    if (this.notifications.length === 0) {
      return `<div class="empty-state"><i class="bi bi-inbox"></i>目前沒有通知</div>`;
    }
    return `
      <ul class="list-group list-group-flush">
        ${this.notifications.map((n) => `
          <li class="list-group-item d-flex justify-content-between align-items-center notification-item" data-notification-id="${n.id}" role="button" style="cursor:pointer;">
            <span><i class="bi bi-dot text-primary"></i>${n.text}</span>
            <small class="text-muted text-nowrap ms-2">${formatDateTime(n.time)}</small>
          </li>
        `).join('')}
      </ul>
    `;
  }

  /**
   * 使用 Chart.js 繪製調查完成趨勢圖（假資料，待後續串接依月份統計的真實資料）
   */
  renderChart() {
    const ctx = document.getElementById('surveyTrendChart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (this.chartInstance) {
      this.chartInstance.destroy();
    }

    this.chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['一月', '二月', '三月', '四月', '五月', '六月'],
        datasets: [{
          label: '完成調查數',
          data: [4, 7, 6, 9, 12, 10],
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37,99,235,0.15)',
          tension: 0.35,
          fill: true,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
  }

  /**
   * 綁定畫面事件（重新整理按鈕、統計卡點擊、近期通知點擊）
   */
  bindEvents() {
    document.getElementById('dashboardRefreshBtn')?.addEventListener('click', () => {
      this.refresh();
    });

    document.querySelectorAll('.stat-card-clickable').forEach((card) => {
      card.addEventListener('click', () => this.openStatDetailModal(card.dataset.statKey));
    });

    document.querySelectorAll('.notification-item').forEach((item) => {
      item.addEventListener('click', () => this.openNotificationDetailModal(item.dataset.notificationId));
    });

    document.getElementById('dashboardRoomSelect')?.addEventListener('change', (e) => {
      this.renderRoomCalendar(e.target.value);
    });
  }

  /**
   * 開啟統計卡詳細清單 Modal（今日會議／待調查／調查中／已完成）
   * @param {string} statKey
   */
  openStatDetailModal(statKey) {
    const group = this.statGroups?.[statKey];
    if (!group) return;

    document.getElementById('commonModalTitle').textContent = `${group.label}（${group.list.length} 筆）`;
    document.getElementById('commonModalBody').innerHTML = group.list.length === 0
      ? `<div class="empty-state py-3"><i class="bi bi-inbox"></i>目前沒有符合的會議</div>`
      : `
        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle">
            <thead><tr><th>會議名稱</th><th>會議室</th><th>窗口</th><th>日期</th><th>狀態</th></tr></thead>
            <tbody>
              ${group.list.map((m) => `
                <tr>
                  <td><a href="#" class="dashboard-meeting-link" data-meeting-id="${m.id}">${m.title}</a></td>
                  <td>${m.roomName || '-'}</td>
                  <td>${m.contactName || '-'}</td>
                  <td>${this.effectiveDate(m) || '-'}</td>
                  <td>${statusBadge(m.status, MEETING_STATUS_LABEL[m.status] ?? m.status)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    document.getElementById('commonModalBody').querySelectorAll('.dashboard-meeting-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this.goToMeetingEdit(link.dataset.meetingId);
      });
    });

    const modalEl = document.getElementById('commonModal');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  /**
   * 點選會議名稱：若目前有開啟中的共用 Modal，先等其完全關閉再切頁（避免與新 Modal 的開啟動畫互相干擾）；
   * 若當下沒有開啟中的 Modal（例如從 Dashboard 頁面內嵌的行事曆詳情面板點擊），則直接切頁即可
   * @param {string} meetingId
   */
  goToMeetingEdit(meetingId) {
    window.MS.pendingOpenMeetingId = meetingId;

    const modalEl = document.getElementById('commonModal');
    if (modalEl.classList.contains('show')) {
      const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
      modalEl.addEventListener('hidden.bs.modal', () => {
        window.location.hash = '#/meetings';
      }, { once: true });
      modal.hide();
    } else {
      window.location.hash = '#/meetings';
    }
  }

  /**
   * 開啟近期通知詳細內容 Modal（依通知類型顯示對應詳情）
   * @param {string} notificationId
   */
  openNotificationDetailModal(notificationId) {
    const n = this.notifications.find((item) => item.id === notificationId);
    if (!n) return;

    let bodyHtml = '';
    if (n.type === 'survey_sent' || n.type === 'survey_confirmed') {
      const survey = this.surveyList.find((s) => s.id === n.refId);
      if (!survey) {
        bodyHtml = `<div class="text-muted small">找不到對應的調查資料（可能已被刪除）</div>`;
      } else {
        const rate = survey.sentCount > 0 ? Math.round((survey.respondedCount / survey.sentCount) * 100) : 0;
        bodyHtml = `
          <table class="table table-sm table-borderless mb-0">
            <tbody>
              <tr><td class="text-muted" style="width:110px;">調查名稱</td><td>${survey.title}</td></tr>
              <tr><td class="text-muted">對應會議</td><td>${survey.meetingTitle ?? '-'}</td></tr>
              <tr><td class="text-muted">會議室</td><td>${survey.roomName || '-'}</td></tr>
              <tr><td class="text-muted">窗口</td><td>${survey.contactName || '-'}${survey.contactTitle ? `（${survey.contactTitle}）` : ''}</td></tr>
              <tr><td class="text-muted">回收進度</td><td>${survey.respondedCount ?? 0}/${survey.sentCount ?? 0}（${rate}%）</td></tr>
              ${survey.confirmedDate ? `<tr><td class="text-muted">已確認時段</td><td>${survey.confirmedDate}（${SLOT_LABEL[survey.confirmedSlot] ?? survey.confirmedSlot}）</td></tr>` : ''}
              <tr><td class="text-muted">狀態</td><td>${statusBadge(survey.status, MEETING_STATUS_LABEL[survey.status] ?? survey.status)}</td></tr>
            </tbody>
          </table>
        `;
      }
    } else if (n.type === 'response_submitted') {
      const response = this.responseList.find((r) => r.id === n.refId);
      const survey = response ? this.surveyList.find((s) => s.id === response.surveyId) : null;
      if (!response) {
        bodyHtml = `<div class="text-muted small">找不到對應的回覆資料（可能已被刪除）</div>`;
      } else {
        bodyHtml = `
          <table class="table table-sm table-borderless mb-0">
            <tbody>
              <tr><td class="text-muted" style="width:110px;">出席者</td><td>${response.attendeeName}</td></tr>
              <tr><td class="text-muted">對應調查</td><td>${survey?.title ?? '-'}</td></tr>
              <tr><td class="text-muted">出席意願</td><td>${response.willing === 'yes' ? '<span class="badge bg-success">願意出席</span>' : '<span class="badge bg-secondary">無法出席</span>'}</td></tr>
              <tr><td class="text-muted">可配合時段</td><td class="small">${response.availability?.length ? response.availability.map((a) => `${a.date}（${SLOT_LABEL[a.slot] ?? a.slot}）`).join('、') : '-'}</td></tr>
              <tr><td class="text-muted">餐點喜好</td><td>${response.mealPref || '-'}</td></tr>
              <tr><td class="text-muted">飲品喜好</td><td>${response.drinkPref || '-'}</td></tr>
              <tr><td class="text-muted">回覆時間</td><td>${formatDateTime(response.submittedAt)}</td></tr>
            </tbody>
          </table>
        `;
      }
    }

    document.getElementById('commonModalTitle').textContent = '通知詳情';
    document.getElementById('commonModalBody').innerHTML = bodyHtml;
    document.getElementById('commonModalFooter').innerHTML =
      `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">關閉</button>`;

    const modalEl = document.getElementById('commonModal');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  /**
   * 重新整理資料並重繪
   */
  async refresh() {
    await this.loadData();
    this.render();
    this.bindEvents();
  }

  /**
   * Dashboard 無需新增功能，保留介面一致性
   */
  save() {
    // TODO: Dashboard 無此功能
  }

  delete() {
    // TODO: Dashboard 無此功能
  }

  search() {
    // TODO: Dashboard 無此功能
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.dashboard = DashboardModule;
})();
