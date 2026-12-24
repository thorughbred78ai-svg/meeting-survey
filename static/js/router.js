/* ============================================================
   router.js - 簡易 Hash Router
   注意：改為傳統 <script> 全域變數寫法（非 ES6 Module）。
   模組不再用 dynamic import()，而是動態建立 <script> 標籤載入，
   載入完成後模組會自行註冊到 window.MS.Modules[routeName]。
   ============================================================ */

(function () {
  window.MS = window.MS || {};
  window.MS.Modules = window.MS.Modules || {};

  const { ROUTES, DEFAULT_ROUTE } = window.MS.Config;
  const { showLoading, hideLoading, showToast } = window.MS.Utils;

  // 已載入過 <script> 的路由名稱集合，避免重複載入模組檔案
  const loadedScripts = new Set();
  // 已建立的模組實例快取（保留狀態，切換頁面不會重建）
  const moduleInstanceCache = new Map();

  /**
   * 取得目前 hash 對應的路由名稱
   * @returns {string}
   */
  function getCurrentRouteName() {
    const hash = window.location.hash.replace('#/', '').split('?')[0];
    return hash && ROUTES[hash] ? hash : DEFAULT_ROUTE;
  }

  /**
   * 更新 Sidebar active 樣式
   * @param {string} routeName
   */
  function updateSidebarActive(routeName) {
    document.querySelectorAll('#sidebarMenu .nav-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.route === routeName);
    });
  }

  /**
   * 以動態 <script> 標籤載入模組檔案（若尚未載入過）
   * @param {string} routeName
   * @param {string} scriptPath
   * @returns {Promise<void>}
   */
  function loadModuleScript(routeName, scriptPath) {
    if (loadedScripts.has(routeName)) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = scriptPath;
      script.onload = () => {
        loadedScripts.add(routeName);
        resolve();
      };
      script.onerror = () => reject(new Error(`模組載入失敗: ${scriptPath}`));
      document.body.appendChild(script);
    });
  }

  /**
   * 更新 body class：respond（出席者填答頁）／checkin（現場簽到頁）採乾淨版面，隱藏管理用 Sidebar／Topbar
   * @param {string} routeName
   */
  function updatePublicViewMode(routeName) {
    document.body.classList.toggle('public-view', routeName === 'respond' || routeName === 'checkin');
  }

  /**
   * 載入並渲染指定路由的模組
   * @param {string} routeName
   */
  async function loadRoute(routeName) {
    const scriptPath = ROUTES[routeName];
    if (!scriptPath) {
      showToast(`找不到路由：${routeName}`, 'danger');
      return;
    }

    showLoading();
    try {
      updatePublicViewMode(routeName);
      await loadModuleScript(routeName, scriptPath);

      const ModuleClass = window.MS.Modules[routeName];
      if (!ModuleClass) {
        throw new Error(`模組未正確註冊: ${routeName}`);
      }

      // 若尚未建立過實例則新建，否則重用（保留狀態）
      let instance = moduleInstanceCache.get(routeName);
      let alreadyRendered = false;

      if (!instance) {
        instance = new ModuleClass();
        moduleInstanceCache.set(routeName, instance);
        if (typeof instance.init === 'function') {
          await instance.init();
        }
      } else if (typeof instance.refresh === 'function') {
        // 注意：各模組的 refresh() 內部依慣例已包含 render()＋bindEvents()，
        // 這裡呼叫過 refresh() 後就不能再呼叫一次 render()/bindEvents()，
        // 否則會重複渲染、重複綁定事件（可能導致如 Modal 等狀態互相干擾而出錯）
        await instance.refresh();
        alreadyRendered = true;
      }

      if (!alreadyRendered) {
        if (typeof instance.render === 'function') {
          instance.render();
        }
        if (typeof instance.bindEvents === 'function') {
          instance.bindEvents();
        }
      }

      updateSidebarActive(routeName);
    } catch (err) {
      console.error('[Router] 載入模組失敗:', err);
      showToast(`頁面載入失敗：${err?.message || err}`, 'danger');
    } finally {
      hideLoading();
    }
  }

  /**
   * 初始化路由監聽（hashchange + 首次載入）
   */
  function initRouter() {
    window.addEventListener('hashchange', () => {
      loadRoute(getCurrentRouteName());
    });

    // 首次進入頁面
    if (!window.location.hash) {
      window.location.hash = `#/${DEFAULT_ROUTE}`;
    } else {
      loadRoute(getCurrentRouteName());
    }
  }

  window.MS.Router = { initRouter };
})();
