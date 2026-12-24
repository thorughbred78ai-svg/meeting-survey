/* ============================================================
   scheduler.js - 排程模組
   用途：「調查到期提醒」排程檢查（已串接系統設定的提前天數）
   注意：此檔案透過 index.html 直接以 <script> 載入（非透過 router），
        因此系統一開啟就會自動執行一次到期檢查，不需等使用者切換頁面。
   TODO：「會議前自動通知」等其他排程工作，未來可依此架構擴充
   ============================================================ */

(function () {
  window.MS = window.MS || {};

  // 記錄本次瀏覽階段已提醒過的調查 id，避免同一調查在同一次瀏覽中被重複提醒轟炸
  // （宣告於 IIFE 層級、非 class 內，因此每次 new SchedulerModule() 皆共用同一份記錄）
  const remindedSurveyIds = new Set();

  class SchedulerModule {
    constructor() {
      this.jobs = []; // TODO: 未來若擴充多種排程工作，結構待設計 { id, type, cron, payload }
    }

    /**
     * 初始化排程模組
     */
    async init() {
      // TODO: 讀取其他排程設定（目前僅「調查到期提醒」單一工作，直接於 runDueJobsCheck 讀取設定）
    }

    /**
     * 渲染畫面（此模組目前不對應任何路由，暫無 UI）
     */
    render() {
      // TODO: 若未來開放獨立的排程管理頁面，於此實作 UI
    }

    bindEvents() {
      // TODO: 綁定排程啟用/停用開關等事件
    }

    save(job) {
      // TODO: 未來若支援自訂排程工作，於此實作新增邏輯
      console.warn('[Scheduler] save() 尚未實作', job);
    }

    delete(id) {
      // TODO: 未來若支援自訂排程工作，於此實作刪除邏輯
      console.warn('[Scheduler] delete() 尚未實作', id);
    }

    search(keyword) {
      // TODO: 未來若支援自訂排程工作，於此實作搜尋
      console.warn('[Scheduler] search() 尚未實作', keyword);
    }

    refresh() {
      return this.runDueJobsCheck();
    }

    /**
     * 執行「調查到期提醒」排程檢查：
     * 依系統設定的「到期提醒提前天數」，找出即將到期、且尚未全數回覆的調查，並跳出提醒 Toast。
     * 由 app.js 於系統啟動時自動呼叫一次；設定頁儲存後也會立即重新檢查一次。
     */
    async runDueJobsCheck() {
      try {
        const { dbGetAll } = window.MS.DB;
        const { STORE_NAMES, MEETING_STATUS } = window.MS.Config;
        const { showToast } = window.MS.Utils;

        const allSettings = await dbGetAll(STORE_NAMES.SETTINGS);
        const settings = allSettings.find((s) => s.id === 'system-settings');
        const reminderDays = settings?.defaultReminderDays ?? 3;

        const surveys = await dbGetAll(STORE_NAMES.SURVEYS);
        const now = Date.now();

        const dueSurveys = surveys.filter((s) => {
          if (!s.deadline) return false;
          if (s.status === MEETING_STATUS.DONE || s.status === MEETING_STATUS.CANCEL) return false;
          if (remindedSurveyIds.has(s.id)) return false;

          const daysLeft = (s.deadline - now) / 86400000;
          const notFullyResponded = (s.respondedCount || 0) < (s.sentCount || 0);
          return daysLeft >= 0 && daysLeft <= reminderDays && notFullyResponded;
        });

        dueSurveys.forEach((s) => {
          const daysLeft = Math.max(0, Math.ceil((s.deadline - now) / 86400000));
          const pendingCount = (s.sentCount || 0) - (s.respondedCount || 0);
          showToast(
            `⏰ 調查即將到期：「${s.title}」還有 ${daysLeft} 天截止，尚有 ${pendingCount} 位出席者未回覆`,
            'warning'
          );
          remindedSurveyIds.add(s.id);
        });

        return dueSurveys.length;
      } catch (err) {
        console.error('[Scheduler] 到期提醒排程檢查失敗', err);
        return 0;
      }
    }
  }

  window.MS.Modules = window.MS.Modules || {};
  window.MS.Modules.scheduler = SchedulerModule;
})();
