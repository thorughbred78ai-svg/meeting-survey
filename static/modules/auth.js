/* ============================================================
   auth.js - 登入驗證模組（Stub）
   用途：未來提供登入畫面、Session 管理、權限控管
   目前僅建立骨架，系統預設視為已登入（管理員）
   ============================================================ */

(function () {


const SESSION_KEY = 'ms_session_user';

class AuthModule {
  constructor() {
    this.currentUser = null; // TODO: 使用者資料結構待設計 { id, name, role }
  }

  /**
   * 初始化：檢查是否已有登入 Session（TODO：目前僅示意，未做真正驗證）
   */
  async init() {
    // TODO: 改為向後端或 IndexedDB 驗證使用者憑證
    const saved = sessionStorage.getItem(SESSION_KEY);
    this.currentUser = saved ? JSON.parse(saved) : { id: 'guest', name: '管理員', role: 'admin' };
  }

  /**
   * 渲染登入畫面（TODO：目前系統骨架階段預設略過登入）
   */
  render() {
    // TODO: 實作獨立登入頁（login-wrapper 樣式已於 style.css 預留）
  }

  bindEvents() {
    // TODO: 綁定登入表單送出事件
  }

  /**
   * 登入（TODO：串接實際帳號密碼驗證邏輯）
   * @param {string} account
   * @param {string} password
   */
  login(account, password) {
    // TODO: 實作真正的身分驗證（例如比對後端 API 或加密後的本地資料）
    console.warn('[Auth] login() 尚未實作', account);
  }

  /**
   * 登出
   */
  logout() {
    // TODO: 清除 Session 並導向登入頁
    sessionStorage.removeItem(SESSION_KEY);
    console.warn('[Auth] logout() 尚未完整實作');
  }

  /**
   * 檢查目前是否已登入
   * @returns {boolean}
   */
  isAuthenticated() {
    // TODO: 加入 Token 過期檢查等機制
    return !!this.currentUser;
  }

  /**
   * 檢查目前使用者是否具備指定權限（TODO：權限模型待設計）
   * @param {string} permission
   * @returns {boolean}
   */
  hasPermission(permission) {
    // TODO: 依角色（role）比對權限清單
    return this.currentUser?.role === 'admin';
  }

  save() {
    // TODO: 使用者帳號管理功能待實作
  }

  delete() {
    // TODO: 使用者帳號管理功能待實作
  }

  search() {
    // TODO: 使用者帳號管理功能待實作
  }

  refresh() {
    // TODO: 重新整理登入狀態
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.auth = AuthModule;
})();
