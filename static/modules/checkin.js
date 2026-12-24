/* ============================================================
   checkin.js - 現場簽到頁（公開頁面，供出席者透過 QRCode／連結進入）
   網址格式：#/checkin?surveyId=<調查id>
   流程：
     選擇受邀出席者姓名，或新增出席者（填寫單位／職稱／電話／Email）
     -> 現場電子簽名 -> 送出簽到
   另提供「查看目前簽到狀況」，列出目前為止所有已簽到人員
   ============================================================ */

(function () {
  const { dbGetAll, dbPut } = window.MS.DB;
  const { STORE_NAMES } = window.MS.Config;
  const { showToast, generateId, formatDateTime } = window.MS.Utils;

  /**
   * 由目前網址 hash 取出 query 參數（router 只解析路由名稱，query 由模組自行解析）
   * @param {string} name
   * @returns {string|null}
   */
  function getHashQueryParam(name) {
    const hash = window.location.hash || '';
    const qIndex = hash.indexOf('?');
    if (qIndex === -1) return null;
    return new URLSearchParams(hash.slice(qIndex + 1)).get(name);
  }

  /**
   * 建立一個簡易電子簽名板：綁定滑鼠／觸控事件於 canvas 上繪製筆跡
   * @param {HTMLCanvasElement} canvas
   * @returns {{hasSignature: () => boolean, clear: () => void, toDataURL: () => string}}
   */
  function createSignaturePad(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let drawing = false;
    let last = null;
    let signed = false;

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const point = e.touches && e.touches[0] ? e.touches[0] : e;
      return {
        x: (point.clientX - rect.left) * (canvas.width / rect.width),
        y: (point.clientY - rect.top) * (canvas.height / rect.height),
      };
    }
    function start(e) {
      drawing = true;
      last = getPos(e);
      e.preventDefault();
    }
    function move(e) {
      if (!drawing) return;
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      last = pos;
      signed = true;
      e.preventDefault();
    }
    function end() { drawing = false; }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);

    return {
      hasSignature: () => signed,
      clear: () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        signed = false;
      },
      toDataURL: () => canvas.toDataURL('image/png'),
    };
  }

  class CheckinModule {
    constructor() {
      this.container = document.getElementById('pageContainer');
      this.survey = null;
      this.attendeeList = [];
      this.checkinList = [];
      this.stage = 'form'; // 'form' -> 'submitted' / 也可切換 'status'
      this.signaturePad = null;
    }

    async init() {
      await this.loadCheckin();
    }

    /**
     * 依網址 surveyId 參數載入對應調查、出席者名單與目前簽到清單
     */
    async loadCheckin() {
      const sid = getHashQueryParam('surveyId');
      this.stage = 'form';

      if (!sid) {
        this.survey = null;
        return;
      }
      const [allSurveys, allAttendees, allCheckins] = await Promise.all([
        dbGetAll(STORE_NAMES.SURVEYS),
        dbGetAll(STORE_NAMES.ATTENDEES),
        dbGetAll(STORE_NAMES.CHECKINS),
      ]);
      this.survey = allSurveys.find((s) => s.id === sid) ?? null;
      this.attendeeList = allAttendees;
      this.checkinList = allCheckins.filter((c) => c.surveyId === sid).sort((a, b) => b.checkedInAt - a.checkedInAt);
    }

    render() {
      if (!this.survey) {
        this.renderErrorCard();
        return;
      }
      if (this.stage === 'submitted') {
        this.renderSubmittedCard();
        return;
      }
      if (this.stage === 'status') {
        this.renderStatusCard();
        return;
      }
      this.renderFormCard();
    }

    renderErrorCard() {
      this.container.innerHTML = `
        <div class="d-flex justify-content-center py-5">
          <div class="card" style="max-width:480px; width:100%;">
            <div class="card-body text-center">
              <i class="bi bi-exclamation-circle text-danger" style="font-size:2.5rem;"></i>
              <h5 class="mt-3">找不到對應的調查</h5>
              <p class="text-muted small">此簽到連結可能已失效，或調查已被刪除，請確認連結是否正確，或聯繫主辦單位。</p>
            </div>
          </div>
        </div>
      `;
    }

    renderSubmittedCard() {
      this.container.innerHTML = `
        <div class="d-flex justify-content-center py-5">
          <div class="card" style="max-width:480px; width:100%;">
            <div class="card-body text-center">
              <i class="bi bi-check-circle text-success" style="font-size:2.5rem;"></i>
              <h5 class="mt-3">簽到成功！</h5>
              <p class="text-muted small">感謝您的出席，祝會議順利。</p>
              <div class="d-flex gap-2 justify-content-center mt-3">
                <button type="button" class="btn btn-outline-primary btn-sm" id="anotherCheckinBtn"><i class="bi bi-person-plus"></i> 換下一位簽到</button>
                <button type="button" class="btn btn-outline-secondary btn-sm" id="viewStatusBtn"><i class="bi bi-list-check"></i> 查看簽到狀況</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    /**
     * 簽到表單：選擇受邀出席者 或 新增出席者，加上電子簽名
     */
    renderFormCard() {
      const s = this.survey;
      const slotLabel = { morning: '上午', afternoon: '下午', evening: '夜間' }[s.confirmedSlot] ?? s.confirmedSlot;

      this.container.innerHTML = `
        <div class="d-flex justify-content-center py-3">
          <div class="card" style="max-width:640px; width:100%;">
            <div class="card-header d-flex justify-content-between align-items-center">
              <span class="d-flex align-items-center gap-2">
                <img src="assets/logo-tycg.jpg" alt="桃園市政府" class="respond-header-logo">
                <img src="assets/logo-dwr.png" alt="桃園市政府水務局" class="respond-header-logo">
                <span>現場簽到</span>
              </span>
              <button type="button" class="btn btn-sm btn-outline-secondary" id="viewStatusBtn"><i class="bi bi-list-check"></i> 簽到狀況</button>
            </div>
            <div class="card-body">
              <h5 class="mb-3">${s.meetingTitle ?? s.title}</h5>
              <table class="table table-sm table-borderless mb-3">
                <tbody>
                  ${s.confirmedDate ? `<tr><td class="text-muted" style="width:100px;">會議時間</td><td>${s.confirmedDate}${slotLabel ? `（${slotLabel}）` : ''}</td></tr>` : ''}
                  <tr><td class="text-muted">地點</td><td>${s.roomName || '未指定'}</td></tr>
                  <tr><td class="text-muted">窗口</td><td>${s.contactName || '-'}${s.contactPhone ? `　${s.contactPhone}` : ''}</td></tr>
                </tbody>
              </table>

              <form id="checkinForm">
                <div class="mb-3">
                  <label class="form-label d-block">出席者身分 <span class="text-danger">*</span></label>
                  <div class="btn-group" role="group">
                    <input type="radio" class="btn-check" name="mode" id="modeInvited" value="invited" autocomplete="off" checked>
                    <label class="btn btn-outline-primary" for="modeInvited"><i class="bi bi-person-check"></i> 選擇受邀出席者</label>
                    <input type="radio" class="btn-check" name="mode" id="modeNew" value="new" autocomplete="off">
                    <label class="btn btn-outline-primary" for="modeNew"><i class="bi bi-person-plus"></i> 新增出席者</label>
                  </div>
                </div>

                <div id="invitedFields" class="mb-3">
                  <label class="form-label small mb-1">受邀出席者姓名 <span class="text-danger">*</span></label>
                  <select class="form-select" id="invitedNameSelect">
                    <option value="">請選擇...</option>
                    ${(s.attendeeNames || []).map((n) => `<option value="${n}">${n}</option>`).join('')}
                  </select>
                </div>

                <div id="newFields" class="row g-2 mb-3" style="display:none;">
                  <div class="col-md-6">
                    <label class="form-label small mb-1">姓名 <span class="text-danger">*</span></label>
                    <input type="text" class="form-control form-control-sm" name="newName">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small mb-1">單位</label>
                    <input type="text" class="form-control form-control-sm" name="newOrg">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small mb-1">職稱</label>
                    <input type="text" class="form-control form-control-sm" name="newTitle">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small mb-1">電話</label>
                    <input type="text" class="form-control form-control-sm" name="newPhone">
                  </div>
                  <div class="col-12">
                    <label class="form-label small mb-1">Email</label>
                    <input type="email" class="form-control form-control-sm" name="newEmail">
                  </div>
                </div>

                <div class="mb-2">
                  <label class="form-label d-block">現場簽名 <span class="text-danger">*</span></label>
                  <canvas id="signatureCanvas" width="600" height="180" style="border:1px solid #ced4da; border-radius:0.375rem; width:100%; height:180px; touch-action:none; background:#fff;"></canvas>
                  <button type="button" class="btn btn-outline-secondary btn-sm mt-1" id="clearSignatureBtn"><i class="bi bi-eraser"></i> 清除簽名</button>
                </div>

                <button type="submit" class="btn btn-primary w-100 mt-2"><i class="bi bi-pen"></i> 確認簽到</button>
              </form>
            </div>
          </div>
        </div>
      `;

      this.signaturePad = createSignaturePad(document.getElementById('signatureCanvas'));
    }

    /**
     * 簽到狀況：列出目前為止所有已簽到人員
     */
    renderStatusCard() {
      this.container.innerHTML = `
        <div class="d-flex justify-content-center py-3">
          <div class="card" style="max-width:640px; width:100%;">
            <div class="card-header d-flex justify-content-between align-items-center">
              <span><i class="bi bi-list-check"></i> 目前簽到狀況</span>
              <button type="button" class="btn btn-sm btn-outline-secondary" id="backToFormBtn"><i class="bi bi-arrow-left"></i> 返回簽到</button>
            </div>
            <div class="card-body">
              <h5 class="mb-1">${this.survey.meetingTitle ?? this.survey.title}</h5>
              <p class="text-muted small mb-3">已簽到 ${this.checkinList.length} 位</p>
              ${this.checkinList.length === 0
                ? `<div class="empty-state py-4"><i class="bi bi-inbox"></i>目前尚無人簽到</div>`
                : `<div class="table-responsive">
                    <table class="table table-sm table-bordered align-middle">
                      <thead class="table-light"><tr><th>姓名</th><th>單位</th><th>職稱</th><th>簽到時間</th><th>簽名</th></tr></thead>
                      <tbody>
                        ${this.checkinList.map((c) => `
                          <tr>
                            <td>${c.name}</td>
                            <td>${c.org || '-'}</td>
                            <td>${c.title || '-'}</td>
                            <td class="small">${formatDateTime(c.checkedInAt)}</td>
                            <td>${c.signature ? `<img src="${c.signature}" alt="簽名" style="height:32px; background:#fff; border:1px solid #eee;">` : '-'}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>`
              }
            </div>
          </div>
        </div>
      `;
    }

    bindEvents() {
      if (!this.survey) return;

      if (this.stage === 'submitted') {
        document.getElementById('anotherCheckinBtn')?.addEventListener('click', () => {
          this.stage = 'form';
          this.render();
          this.bindEvents();
        });
        document.getElementById('viewStatusBtn')?.addEventListener('click', () => {
          this.stage = 'status';
          this.render();
          this.bindEvents();
        });
        return;
      }

      if (this.stage === 'status') {
        document.getElementById('backToFormBtn')?.addEventListener('click', () => {
          this.stage = 'form';
          this.render();
          this.bindEvents();
        });
        return;
      }

      // stage === 'form'
      document.getElementById('viewStatusBtn')?.addEventListener('click', () => {
        this.stage = 'status';
        this.render();
        this.bindEvents();
      });

      document.querySelectorAll('input[name="mode"]').forEach((radio) => {
        radio.addEventListener('change', (e) => {
          const isNew = e.target.value === 'new';
          document.getElementById('invitedFields').style.display = isNew ? 'none' : '';
          document.getElementById('newFields').style.display = isNew ? '' : 'none';
        });
      });

      document.getElementById('clearSignatureBtn')?.addEventListener('click', () => {
        this.signaturePad?.clear();
      });

      document.getElementById('checkinForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submit();
      });
    }

    /**
     * 送出簽到：驗證姓名／簽名皆已填寫，寫入 checkins store
     */
    async submit() {
      const mode = document.querySelector('input[name="mode"]:checked')?.value;
      const form = document.getElementById('checkinForm');
      const formData = new FormData(form);

      let name = '';
      let attendeeId = '';
      let org = '';
      let title = '';
      let phone = '';
      let email = '';

      if (mode === 'invited') {
        name = document.getElementById('invitedNameSelect').value;
        if (!name) {
          showToast('請選擇您的姓名', 'warning');
          return;
        }
        const idx = (this.survey.attendeeNames || []).indexOf(name);
        attendeeId = this.survey.attendeeIds?.[idx] || '';
        const attendee = this.attendeeList.find((a) => a.id === attendeeId);
        org = attendee?.dept || '';
        title = attendee?.title || '';
        phone = attendee?.phone || '';
        email = attendee?.email || '';
      } else {
        name = formData.get('newName')?.trim();
        if (!name) {
          showToast('請輸入姓名', 'warning');
          return;
        }
        org = formData.get('newOrg')?.trim();
        title = formData.get('newTitle')?.trim();
        phone = formData.get('newPhone')?.trim();
        email = formData.get('newEmail')?.trim();
      }

      if (!this.signaturePad?.hasSignature()) {
        showToast('請於下方完成簽名', 'warning');
        return;
      }

      const checkin = {
        id: generateId(),
        surveyId: this.survey.id,
        meetingId: this.survey.meetingId || '',
        attendeeId,
        name,
        org,
        title,
        phone,
        email,
        signature: this.signaturePad.toDataURL(),
        checkedInAt: Date.now(),
      };

      try {
        await dbPut(STORE_NAMES.CHECKINS, checkin);
        const allCheckins = await dbGetAll(STORE_NAMES.CHECKINS);
        this.checkinList = allCheckins.filter((c) => c.surveyId === this.survey.id).sort((a, b) => b.checkedInAt - a.checkedInAt);

        this.stage = 'submitted';
        this.render();
        this.bindEvents();
        showToast('簽到成功');
      } catch (err) {
        console.error(err);
        showToast('簽到失敗，請稍後再試', 'danger');
      }
    }

    /**
     * hash 的 surveyId 參數變動時（例如換一份簽到連結）重新載入
     */
    async refresh() {
      await this.loadCheckin();
      this.render();
      this.bindEvents();
    }

    search() { /* 此頁面無搜尋功能 */ }
    save() { /* 由 submit() 取代 */ }
    delete() { /* 此頁面無刪除功能 */ }
  }

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.checkin = CheckinModule;
})();
