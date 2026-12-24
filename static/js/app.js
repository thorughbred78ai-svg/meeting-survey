/* ============================================================
   app.js - 系統進入點
   注意：改為傳統 <script> 全域變數寫法（非 ES6 Module），
   以支援使用者直接雙擊 index.html（file:// 通訊協定）開啟。
   負責：初始化資料庫、Sidebar 開合、深色模式、啟動路由
   ============================================================ */

(function () {
  const { openDatabase } = window.MS.DB;
  const { initRouter } = window.MS.Router;
  const { showToast } = window.MS.Utils;
  const { APP_CONFIG } = window.MS.Config;

  /**
   * 綁定 Sidebar 收合按鈕事件
   */
  function bindSidebarToggle() {
    const toggleBtn = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');

    toggleBtn?.addEventListener('click', () => {
      // 小螢幕：滑出/滑入；大螢幕：寬度收合
      if (window.innerWidth <= 991.98) {
        sidebar.classList.toggle('mobile-open');
      } else {
        sidebar.classList.toggle('collapsed');
      }
    });
  }

  /**
   * 綁定深色模式切換按鈕事件
   */
  function bindDarkModeToggle() {
    const darkBtn = document.getElementById('darkModeToggle');
    const darkLink = document.getElementById('darkThemeLink');
    const htmlEl = document.documentElement;

    // 讀取上次使用者選擇（localStorage 僅存 UI 偏好，非商業資料）
    const saved = localStorage.getItem('ms_dark_mode') === 'on';
    applyDarkMode(saved);

    darkBtn?.addEventListener('click', () => {
      const isOn = darkLink.disabled; // 目前停用中，代表要切成開啟
      applyDarkMode(isOn);
      localStorage.setItem('ms_dark_mode', isOn ? 'on' : 'off');
    });

    function applyDarkMode(enable) {
      darkLink.disabled = !enable;
      htmlEl.setAttribute('data-bs-theme', enable ? 'dark' : 'light');
    }
  }

  /**
   * 綁定登出按鈕（Stub，待 auth 模組完成後串接）
   */
  function bindLogout() {
    document.getElementById('logoutBtn')?.addEventListener('click', () => {
      // TODO: 串接 modules/auth.js 的登出邏輯
      showToast('登出功能尚未實作 (TODO)', 'warning');
    });
  }

  /**
   * 綁定共用 Modal 的 Footer 自動還原機制
   * 部分模組（例如會議室不可借用時段設定）會暫時將 Footer 換成單一「關閉」按鈕，
   * 此處確保 Modal 關閉後 Footer 自動還原為預設的「取消／儲存」，避免影響其他模組。
   */
  function bindModalFooterReset() {
    const modalEl = document.getElementById('commonModal');
    const footerEl = document.getElementById('commonModalFooter');
    if (!modalEl || !footerEl) return;

    const defaultFooterHTML = footerEl.innerHTML; // 於系統啟動當下擷取，此時尚未被任何模組修改過

    modalEl.addEventListener('hidden.bs.modal', () => {
      footerEl.innerHTML = defaultFooterHTML;
    });
  }

  /**
   * 執行排程模組的到期提醒檢查（目前為「調查到期提醒」）
   * scheduler.js 已於 index.html 提前載入，此處系統一啟動就會執行一次檢查
   */
  async function runSchedulerCheck() {
    const SchedulerModule = window.MS.Modules?.scheduler;
    if (!SchedulerModule) return;
    try {
      await new SchedulerModule().runDueJobsCheck();
    } catch (err) {
      console.error('[App] 排程檢查失敗:', err);
    }
  }

  /**
   * 系統啟動流程
   */
  async function bootstrap() {
    try {
      await openDatabase();
      console.log(`[App] ${APP_CONFIG.appName} v${APP_CONFIG.version} 資料庫初始化完成`);
    } catch (err) {
      console.error('[App] 資料庫初始化失敗:', err);
      showToast('資料庫初始化失敗，請確認瀏覽器是否支援 IndexedDB', 'danger');
      return;
    }

    bindSidebarToggle();
    bindDarkModeToggle();
    bindLogout();
    bindModalFooterReset();
    initRouter();
    runSchedulerCheck();
  }

  // DOM 準備完成後啟動系統
  document.addEventListener('DOMContentLoaded', bootstrap);
})();
