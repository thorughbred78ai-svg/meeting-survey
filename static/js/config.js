/* ============================================================
   config.js - 系統全域設定
   注意：改為傳統 <script> 全域變數寫法（非 ES6 Module），
   以支援使用者直接雙擊 index.html（file:// 通訊協定）開啟。
   所有內容掛載於 window.MS.Config 命名空間下。
   ============================================================ */

(function () {
  window.MS = window.MS || {};

  // 系統基本資訊
  const APP_CONFIG = {
    appName: '會議調查管理系統',
    version: '0.1.0-skeleton',
    dbName: 'MeetingSurveyDB',
    dbVersion: 2, // v2：新增 checkins 表格（簽到功能）。日後只要新增 Object Store，務必將此版本號 +1
  };

  // IndexedDB Object Store 名稱清單
  const STORE_NAMES = {
    ATTENDEES: 'attendees',
    MEETING_ROOMS: 'meetingRooms',
    CONTACTS: 'contacts',
    MEETINGS: 'meetings',
    SURVEYS: 'surveys',
    RESPONSES: 'responses',
    SETTINGS: 'settings',
    CHECKINS: 'checkins',
  };

  // 路由對應表：路由名稱 -> 模組檔案路徑（供 router.js 以 <script> 動態載入）
  const ROUTES = {
    dashboard: 'modules/dashboard.js',
    attendees: 'modules/attendees.js',
    meetingrooms: 'modules/meetingrooms.js',
    contacts: 'modules/contacts.js',
    meetings: 'modules/meetings.js',
    survey: 'modules/survey.js',
    statistics: 'modules/statistics.js',
    reports: 'modules/reports.js',
    settings: 'modules/settings.js',
    respond: 'modules/respond.js', // 出席者填答頁，透過調查連結存取，不在側邊選單顯示
    checkin: 'modules/checkin.js', // 現場簽到頁，透過 QRCode／連結存取，不在側邊選單顯示
  };

  // 預設路由
  const DEFAULT_ROUTE = 'dashboard';

  // 會議 / 調查狀態列舉
  const MEETING_STATUS = {
    PENDING: 'pending',   // 待調查
    PROGRESS: 'progress', // 調查中
    DONE: 'done',         // 已完成
    CANCEL: 'cancel',     // 已取消
  };

  const MEETING_STATUS_LABEL = {
    [MEETING_STATUS.PENDING]: '待調查',
    [MEETING_STATUS.PROGRESS]: '調查中',
    [MEETING_STATUS.DONE]: '已完成',
    [MEETING_STATUS.CANCEL]: '已取消',
  };

  window.MS.Config = {
    APP_CONFIG,
    STORE_NAMES,
    ROUTES,
    DEFAULT_ROUTE,
    MEETING_STATUS,
    MEETING_STATUS_LABEL,
  };
})();
