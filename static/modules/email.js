/* ============================================================
   email.js - Email 模組（Stub）
   用途：未來用於寄送調查邀請信、提醒信等
   目前僅建立骨架，不含任何實際寄信邏輯（純前端無法直接寄信，
   未來需串接後端 API 或第三方寄信服務）
   ============================================================ */

(function () {


class EmailModule {
  constructor() {
    this.templates = []; // TODO: 郵件範本清單，結構待設計 { id, name, subject, body }
    this.sendLog = [];   // TODO: 寄送紀錄
  }

  /**
   * 初始化 Email 模組（TODO：未來從 settings store 讀取寄信設定）
   */
  async init() {
    // TODO: 讀取郵件範本與寄信服務設定（SMTP / API Key 等）
  }

  /**
   * 渲染畫面（此模組目前不對應任何路由，暫無 UI）
   */
  render() {
    // TODO: 若未來開放郵件範本管理頁面，於此實作 UI
  }

  bindEvents() {
    // TODO: 綁定範本編輯、測試寄送等事件
  }

  /**
   * 儲存郵件範本
   * @param {Object} template
   */
  save(template) {
    // TODO: 實作範本儲存邏輯
    console.warn('[Email] save() 尚未實作', template);
  }

  /**
   * 刪除郵件範本
   * @param {string} id
   */
  delete(id) {
    // TODO: 實作範本刪除邏輯
    console.warn('[Email] delete() 尚未實作', id);
  }

  search(keyword) {
    // TODO: 依範本名稱搜尋
    console.warn('[Email] search() 尚未實作', keyword);
  }

  refresh() {
    // TODO: 重新載入範本清單
  }

  /**
   * 寄送調查邀請信（TODO：純前端無法直接寄信，需串接後端/第三方服務）
   * @param {Array<Object>} recipients
   * @param {string} templateId
   */
  async sendSurveyInvite(recipients, templateId) {
    // TODO: 串接實際寄信 API（例如後端 Email 服務或第三方 API）
    console.warn('[Email] sendSurveyInvite() 尚未實作', recipients, templateId);
  }
}

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.email = EmailModule;
})();
