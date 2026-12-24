/* ============================================================
   utils.js - 共用工具函式
   注意：改為傳統 <script> 全域變數寫法（非 ES6 Module），
   以支援使用者直接雙擊 index.html（file:// 通訊協定）開啟。
   所有函式掛載於 window.MS.Utils 命名空間下。
   ============================================================ */

(function () {
  window.MS = window.MS || {};

/**
 * 顯示 Toast 提示訊息
 * @param {string} message - 訊息內容
 * @param {'success'|'danger'|'warning'|'info'} type - 訊息類型
 */
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center text-bg-${type} border-0`;
  toastEl.setAttribute('role', 'alert');
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${message}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
    </div>`;

  container.appendChild(toastEl);
  const toast = new bootstrap.Toast(toastEl, { delay: 2500 });
  toast.show();

  // 動畫結束後移除 DOM，避免累積過多節點
  toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
}

/**
 * 顯示全域 Loading 遮罩
 */
function showLoading() {
  document.getElementById('globalLoading')?.classList.remove('d-none');
}

/**
 * 隱藏全域 Loading 遮罩
 */
function hideLoading() {
  document.getElementById('globalLoading')?.classList.add('d-none');
}

/**
 * 產生簡易唯一 ID（時間戳 + 隨機碼）
 * @returns {string}
 */
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 格式化日期時間為 yyyy-MM-dd HH:mm
 * @param {Date|string|number} date
 * @returns {string}
 */
function formatDateTime(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 格式化日期為 yyyy-MM-dd
 * @param {Date|string|number} date
 * @returns {string}
 */
function formatDate(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 依關鍵字搜尋物件陣列（不分大小寫，比對指定欄位）
 * @param {Array<Object>} list - 資料陣列
 * @param {string} keyword - 搜尋關鍵字
 * @param {Array<string>} fields - 要比對的欄位名稱
 * @returns {Array<Object>}
 */
function filterByKeyword(list, keyword, fields) {
  if (!keyword) return list;
  const kw = keyword.toLowerCase();
  return list.filter((item) =>
    fields.some((f) => String(item[f] ?? '').toLowerCase().includes(kw))
  );
}

/**
 * 顯示確認對話框（暫用瀏覽器原生 confirm，未來可替換為自訂 Modal）
 * @param {string} message
 * @returns {boolean}
 */
function confirmAction(message = '確定要執行此操作嗎？') {
  // TODO: 未來改為自訂 Bootstrap Modal 確認樣式
  return window.confirm(message);
}

/**
 * 產生狀態徽章 HTML
 * @param {string} status
 * @param {string} label
 * @returns {string}
 */
function statusBadge(status, label) {
  return `<span class="badge badge-status-${status}">${label}</span>`;
}

/**
 * 將日期字串（yyyy-MM-dd）轉為星期幾標籤，例如「週一」
 * @param {string} dateStr
 * @returns {string}
 */
function formatWeekday(dateStr) {
  const labels = ['日', '一', '二', '三', '四', '五', '六'];
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return `週${labels[d.getDay()]}`;
}

/**
 * 產生防抖版本的函式：連續呼叫時，只會在停止呼叫 delay 毫秒後才真正執行一次
 * 用於搜尋輸入框等場景，避免每次按鍵都觸發重新渲染，讓操作更順暢
 * @param {Function} fn
 * @param {number} delay - 毫秒，預設 250ms
 * @returns {Function}
 */
function debounce(fn, delay = 250) {
  let timer = null;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * 產生 TODO 標記 HTML（用於畫面上尚未完成功能提示）
 * @param {string} text
 * @returns {string}
 */
function todoBadge(text = 'TODO') {
  return `<span class="badge bg-secondary todo-badge"><i class="bi bi-tools"></i> ${text}</span>`;
}

  window.MS.Utils = {
    showToast, showLoading, hideLoading, generateId, formatDateTime, formatDate,
    filterByKeyword, confirmAction, statusBadge, todoBadge, formatWeekday, debounce,
  };
})();
