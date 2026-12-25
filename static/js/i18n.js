/* i18n: Traditional Chinese / English instant toggle.
   Dictionary-based DOM translation layer: existing logic, APIs and stored
   data values are untouched. Option values and input/textarea values are
   never rewritten; only visible text, placeholder/title/aria-label,
   document title, alert/confirm messages and Chart.js labels translate.
   User-entered / seed data and proper nouns not in the dictionary stay
   in the original language. Preference persists in localStorage. */
(function () {
  var STORAGE_KEY = 'meeting-survey-lang';
  var DICT = {"一月": "January", "七月": "July", "三月": "March", "上午": "Morning", "下午": "Afternoon", "下週一": "Next Monday", "不可借用設定": "Unavailability settings", "不拘": "No preference", "九月": "September", "二月": "February", "五月": "May", "人），請確認會議室是否足夠": "people); please confirm the meeting room is large enough", "今日會議": "Today's meetings", "位出席者": "attendees", "位出席者，超過「": "attendees, exceeding the \"", "位置": "Location", "使用行事曆": "Usage calendar", "供停車證安排使用": "For parking permit arrangements", "個候選時段": "candidate time slots", "個已被其他會議佔用的日期時段": "date/time slots already occupied by other meetings", "停車資訊": "Parking information", "停車資訊圖片": "Parking information image", "停車資訊圖片（選填，例如停車場配置圖或位置示意圖）": "Parking information image (optional, e.g. parking layout or location diagram)", "備註": "Notes", "儲存": "Save", "儲存不可借用設定失敗": "Failed to save unavailability settings", "儲存失敗": "Save failed", "先在上方行事曆點選一個或多個日期（可複選），再勾選欲封鎖的時段並填寫原因後套用。三個時段皆未勾選時視為「全天」。": "First select one or more dates on the calendar above (multiple selection allowed), then check the time slots to block, enter a reason, and apply. If none of the three time slots is checked, it is treated as all day.", "全天": "All day", "全選搜尋結果": "Select all search results", "八月": "August", "六月": "June", "出席意願": "Attendance willingness", "出席意願調查": "Attendance willingness survey", "出席者": "Attendee", "出席者已刪除": "Attendee deleted", "出席者已新增": "Attendee added", "出席者已更新": "Attendee updated", "出席者皆已設定），是否要直接建立出席意願調查？": "and attendees are set). Create an attendance willingness survey directly?", "出席者管理": "Attendee management", "出席者身分": "Attendee identity", "切換深色模式": "Toggle dark mode", "別館": "Annex building", "刪除": "Delete", "刪除失敗": "Delete failed", "創建者": "Creator", "加入調查候選（套用至已選日期）": "Add to survey candidates (apply to selected dates)", "十一月": "November", "十二月": "December", "十月": "October", "原因": "Reason", "原因，例如：例假日、防汛開設": "Reason, e.g. public holiday, flood-prevention activation", "原因，例如：清潔保養": "Reason, e.g. cleaning and maintenance", "取消": "Cancel", "受邀出席者姓名": "Invited attendee name", "可配合時段": "Available time slots", "單位": "Unit", "單選": "Single choice", "四月": "April", "回收進度": "Response progress", "回覆時間": "Response time", "圖片檔案較大（超過 2MB），仍會繼續上傳，但建議壓縮後再上傳": "The image file is large (over 2MB); upload will continue, but compressing before uploading is recommended", "圖片讀取失敗，請重新選擇": "Image failed to load; please select again", "圖表資料串接中": "Chart data integration in progress", "地點": "Location", "夜間": "Evening", "大禮堂": "Auditorium", "天不可借用或已被佔用的日期": "days that are unavailable or already occupied", "套用設定": "Apply settings", "姓名": "Name", "學歷、曾任職務等背景資料": "Background such as education and previous positions", "學經歷": "Education and experience", "完成調查數": "Completed surveys", "容納": "Capacity", "容納人數": "Capacity", "容納人數（": "capacity (", "專員": "Specialist", "專長": "Expertise", "對應會議": "Corresponding meeting", "對應調查": "Corresponding survey", "尚未上傳圖片": "No image uploaded yet", "尚未實作": "Not yet implemented", "尚未新增任何時段，請選擇時間後按「新增時段」": "No time slots added yet; select a time and click \"Add time slot\"", "尚未設定任何不可借用規則": "No unavailability rules set yet", "尚未設定候選時段": "No candidate time slots set yet", "尚未選擇任何出席者": "No attendees selected yet", "尚未選擇任何調查候選日期時段": "No survey candidate date/time slots selected yet", "尚無會議室資料": "No meeting room data yet", "已全選": "All selected", "已刪除的出席者": "Deleted attendee", "已加入調查候選": "Added to survey candidates", "已取消": "Cancelled", "已回覆": "Responded", "已回覆「": "Responded to \"", "已套用不可借用設定": "Unavailability settings applied", "已完成": "Completed", "已新增不可借用規則": "Unavailability rule added", "已略過": "Skipped", "已確認時段": "Confirmed time slot", "已確認會議日期：": "Confirmed meeting date: ", "已確認會議時段": "Confirmed meeting time slot", "已簽到": "Checked in", "已自動選取": "Automatically selected", "已被其他會議佔用": "Already occupied by another meeting", "已選擇": "Selected", "已邀請": "Invited", "常用：": "Common: ", "建立會議": "Create meeting", "建立調查": "Create survey", "建立調查失敗": "Failed to create survey", "建議圖片檔案小於 2MB，避免佔用過多本機儲存空間。": "Image files under 2MB are recommended to avoid using too much local storage.", "待調查": "Pending survey", "必填": "Required", "快速設定": "Quick settings", "快速選取：": "Quick select: ", "感謝您的出席，祝會議順利。": "Thank you for attending; wishing you a smooth meeting.", "截止日": "Deadline", "所屬機關": "Affiliated agency", "才能建立調查": "before creating a survey", "找不到對應的回覆資料（可能已被刪除）": "Corresponding response data not found (may have been deleted)", "找不到對應的會議資料": "Corresponding meeting data not found", "找不到對應的調查": "Corresponding survey not found", "找不到對應的調查資料（可能已被刪除）": "Corresponding survey data not found (may have been deleted)", "找不到路由：": "Route not found: ", "技正": "Senior Technical Specialist", "換下一位簽到": "Next person check-in", "搜尋名稱 / 位置 / 設備": "Search name / location / equipment", "搜尋姓名": "Search name", "搜尋姓名 / 單位 / 職稱": "Search name / unit / title", "搜尋姓名 / 機關 / 角色": "Search name / agency / role", "搜尋姓名／單位／職稱／專長": "Search name / unit / title / expertise", "搜尋會議名稱 / 會議室 / 窗口": "Search meeting name / meeting room / contact", "操作": "Actions", "新增/編輯基本資料不影響已設定的不可借用規則": "Adding/editing basic information does not affect configured unavailability rules", "新增出席者": "Add attendee", "新增時段": "Add time slot", "新增會議": "Add meeting", "新增會議室": "Add meeting room", "新增會議窗口": "Add meeting contact", "新增窗口": "Add contact", "新增規則": "Add rule", "新增調查": "Add survey", "日期": "Date", "日期時段": "Date and time slot", "是否需要停車位": "Parking space needed?", "時間": "Time", "會議名稱": "Meeting name", "會議名稱：": "Meeting name: ", "會議室": "Meeting room", "會議室不可借用": "Meeting room unavailable", "會議室使用行事曆": "Meeting room usage calendar", "會議室可借用行事曆 — 選擇要調查的日期與時段": "Meeting room availability calendar — select dates and time slots to survey", "會議室名稱": "Meeting room name", "會議室已刪除": "Meeting room deleted", "會議室已新增": "Meeting room added", "會議室已更新": "Meeting room updated", "會議室管理": "Meeting room management", "會議室設定不可借用": "Meeting room set as unavailable", "會議已刪除": "Meeting deleted", "會議已建立": "Meeting created", "會議已更新": "Meeting updated", "會議時間": "Meeting time", "會議狀態": "Meeting status", "會議確認通知": "Meeting confirmation notice", "會議窗口": "Meeting contact", "會議聯絡窗口": "Meeting contact person", "會議調查管理系統": "Meeting Survey Management System", "會議調查管理系統 Meeting Survey System": "Meeting Survey Management System", "有無其他建議事項": "Any other suggestions?", "未來5個工作日": "Next 5 business days", "未來7天": "Next 7 days", "未勾選週六/週日時，規則將套用於「每天」。": "If Saturday/Sunday are not checked, the rule applies to every day.", "未指定": "Not specified", "未設定": "Not set", "未邀請": "Not invited", "本館": "Main building", "查無符合的出席者": "No matching attendees", "查無資料": "No data found", "查看使用行事曆": "View usage calendar", "查看簽到狀況": "View check-in status", "標題": "Title", "模組未正確註冊": "Module not registered correctly", "模組載入失敗": "Module failed to load", "此日期會議室設定為不可借用": "The meeting room is set as unavailable on this date", "此會議已具備建立調查的條件（會議室": "This meeting meets the conditions to create a survey (meeting room", "此會議調查已建立或已完成，無法重複建立": "The survey for this meeting has already been created or completed and cannot be created again", "此簽到連結可能已失效，或調查已被刪除，請確認連結是否正確，或聯繫主辦單位。": "This check-in link may have expired or the survey has been deleted; please confirm the link is correct or contact the organizer.", "此頁面無刪除功能": "This page has no delete function", "此頁面無搜尋功能": "This page has no search function", "每天": "Every day", "每週六": "Every Saturday", "每週日": "Every Sunday", "清除簽名": "Clear signature", "清除選擇": "Clear selection", "無提供資訊": "No information provided", "無法出席": "Unable to attend", "狀態": "Status", "現場簽到": "On-site check-in", "現場簽名": "On-site signature", "現場電子簽名": "On-site electronic signature", "產生簽到 QRCode": "Generate check-in QR code", "略過": "Skipped", "登出": "Log out", "登出功能尚未實作": "Log-out function not yet implemented", "皆未勾選": "None selected", "目前尚無人簽到": "No one has checked in yet", "目前搜尋結果沒有可選取的出席者": "No selectable attendees in the current search results", "目前沒有符合的會議": "No matching meetings at present", "目前沒有通知": "No notifications at present", "目前簽到狀況": "Current check-in status", "目前設定清單": "Current settings list", "目前調查候選清單": "Current survey candidate list", "相同會議名稱已建立過調查，無法重複建立，將為您導向該筆調查": "A survey has already been created for the same meeting name and cannot be created again; redirecting you to that survey", "確定仍要將此日期加入調查候選嗎？": "Still add this date to the survey candidates?", "確定要刪除此出席者嗎？": "Delete this attendee?", "確定要刪除此會議嗎？": "Delete this meeting?", "確定要刪除此會議室嗎？相關不可借用設定也會一併刪除。": "Delete this meeting room? Related unavailability settings will also be deleted.", "確定要刪除此會議窗口嗎？": "Delete this meeting contact?", "確定要刪除此規則嗎？": "Delete this rule?", "確定要執行此操作嗎？": "Are you sure you want to perform this action?", "確認簽到": "Confirm check-in", "科長": "Section Chief", "移除圖片": "Remove image", "窗口": "Contact", "窗口已刪除": "Contact deleted", "窗口已新增": "Contact added", "窗口資料已更新": "Contact updated", "窗口：": "Contact: ", "第一會議室": "Meeting Room 1", "第三會議室（視訊）": "Meeting Room 3 (Video)", "第二會議室": "Meeting Room 2", "管理員": "Administrator", "管理者": "Manager", "管理者姓名": "Manager name", "管理者電話": "Manager phone", "簽到 QRCode": "Check-in QR code", "簽到失敗，請稍後再試": "Check-in failed; please try again later", "簽到成功": "Check-in successful", "簽到時間": "Check-in time", "簽到狀況": "Check-in status", "簽名": "Signature", "系統設定": "System settings", "素食": "Vegetarian", "統計報表": "Statistics reports", "網址格式：": "URL format: ", "編輯": "Edit", "編輯出席者": "Edit attendee", "編輯會議": "Edit meeting", "編輯會議室": "Edit meeting room", "編輯會議窗口": "Edit meeting contact", "編輯調查內容": "Edit survey content", "職稱": "Title", "自動開啟會議編輯表單失敗": "Failed to automatically open the meeting edit form", "葷食": "Non-vegetarian", "蛋奶素": "Lacto-ovo vegetarian", "行事曆選取（可點選多個日期）": "Calendar selection (multiple dates can be selected)", "複製失敗，請手動選取複製": "Copy failed; please select and copy manually", "複製連結": "Copy link", "規則已刪除": "Rule deleted", "角色": "Role", "設備": "Equipment", "設定不可借用時段": "Set unavailable time slots", "該會議室已被其他會議安排時段，無法選取": "That meeting room already has a time slot arranged by another meeting and cannot be selected", "該會議室已設定不可借用（": "That meeting room is set as unavailable (", "調查": "Survey", "調查中": "Survey in progress", "調查候選時段": "Survey candidate time slots", "調查名稱": "Survey name", "調查完成趨勢": "Survey completion trend", "調查已建立，即將為您開啟編輯調查內容": "Survey created; opening survey content editing for you", "調查已發送（": "Survey sent (", "調查時段": "Survey time slots", "調查管理": "Survey management", "調查統計": "Survey statistics", "請先在行事曆上點選至少一個日期": "Please select at least one date on the calendar first", "請先完成設定：": "Please complete the settings first: ", "請先新增至少一個候選時段": "Add at least one candidate time slot first", "請先設定：": "Please set first: ", "請先選擇會議室，即可顯示該會議室的可借用行事曆": "Select a meeting room first to show its availability calendar", "請先選擇會議室，才能使用快速選取": "Select a meeting room first to use quick select", "請先選擇會議室；接著直接在行事曆上點選一個或多個日期（可複選），新增欲調查的時段（可新增多個）後按「加入調查候選」。已被其他會議佔用或會議室設定不可借用的日期將無法選取。": "Select a meeting room first; then click one or more dates directly on the calendar (multiple selection allowed), add the time slots to survey (multiple can be added), and click \"Add to survey candidates\". Dates already occupied by other meetings or set as unavailable for the meeting room cannot be selected.", "請於下方完成簽名": "Please sign below", "請輸入不可借用原因": "Please enter the reason for unavailability", "請輸入姓名": "Please enter a name", "請選擇": "Please select", "請選擇您的姓名": "Please select your name", "資料庫初始化失敗，請確認瀏覽器是否支援 IndexedDB": "Database initialization failed; please confirm your browser supports IndexedDB", "車牌號碼": "License plate number", "近期通知": "Recent notifications", "返回簽到": "Back to check-in", "送出簽到": "Submit check-in", "通知詳情": "Notification details", "連結": "Link", "連結已複製到剪貼簿": "Link copied to clipboard", "週一": "Monday", "週三": "Wednesday", "週二": "Tuesday", "週五": "Friday", "週六": "Saturday", "週四": "Thursday", "週日": "Sunday", "選擇受邀出席者": "Select invited attendee", "邀請": "Invited", "邀請人數": "Number invited", "邀請出席者": "Invite attendees", "邀請出席者（可搜尋複選，用於後續調查參加意願）": "Invite attendees (searchable multi-select, for the later attendance survey)", "重新整理": "Refresh", "關閉": "Close", "電話": "Phone", "頁面載入失敗：": "Page failed to load: ", "項限制": "restrictions", "預設 7 天後截止": "Defaults to closing in 7 days", "願意出席": "Will attend", "飲品喜好": "Drink preference", "餐點喜好": "Meal preference", "首頁": "Home", "首頁總覽": "Home overview", "點選行事曆上的事件即可查看詳細資訊": "Click an event on the calendar to view details", "報表中心": "Report center", "搜尋報表名稱 / 類型": "Search report name / type", "產生新報表": "Generate new report", "演算法待實作": "Algorithm to be implemented", "報表名稱": "Report name", "類型": "Type", "建立時間": "Creation time", "尚無報表": "No reports yet", "檢視（TODO）": "View (TODO)", "匯出（TODO）": "Export (TODO)", "報表檢視功能尚未實作": "Report viewing not yet implemented", "報表匯出功能尚未實作": "Report export not yet implemented", "報表產生功能尚未實作": "Report generation not yet implemented", "確定要刪除此報表嗎？": "Delete this report?", "報表已刪除": "Report deleted", "季報": "Quarterly report", "專案報表": "Project report", "報表": "Report", "此連結可能已失效，或調查已被刪除，請確認連結是否正確，或聯繫主辦單位。": "This link may have expired or the survey has been deleted; please confirm the link is correct or contact the organizer.", "感謝您的填答！": "Thank you for your response!", "您的出席意願已成功送出，主辦單位將依統計結果安排會議日期。": "Your attendance willingness has been submitted successfully; the organizer will arrange the meeting date based on the statistics.", "請輸入您的姓名，系統將為您帶出對應的邀請資料。": "Please enter your name; the system will bring up your invitation information.", "您的姓名": "Your name", "請輸入您的姓名": "Please enter your name", "下一步": "Next", "重新輸入姓名": "Re-enter name", "您先前已填答過此調查，已為您帶入上次的內容，如有異動請直接修改後重新送出即可。": "You have previously responded to this survey; your last content has been loaded. If anything changed, edit and resubmit.", "會議調查日期與時段": "Meeting survey dates and time slots", "出席者資訊確認（如有異動請直接修改）": "Attendee information confirmation (edit directly if changed)", "餐飲喜好確認": "Meal and drink preference confirmation", "是否願意出席": "Will you attend?", "請直接點選上方行事曆中的時段以勾選您可配合的時間（可複選，綠色為已勾選），不需先選擇出席意願。": "Click time slots in the calendar above to check times you can make (multiple selection; green means checked); no need to select attendance willingness first.", "下一步：確認內容": "Next: confirm content", "查無此姓名，請確認輸入是否與邀請名單一致": "Name not found; please confirm the input matches the invitation list", "請再次確認您的填答內容": "Please confirm your response content again", "餐點": "Meal", "未勾選任何時段": "No time slots checked", "請確認以上內容無誤，送出後主辦單位將依此統計出席意願，如需修改請點選「返回修改」。": "Please confirm the above is correct. After submission the organizer will tally attendance willingness accordingly; to edit, click \"Back to edit\".", "返回修改": "Back to edit", "確認送出": "Confirm submission", "回覆已送出，感謝您的填答": "Response submitted; thank you for your response", "送出失敗，請稍後再試": "Submission failed; please try again later", "送出": "Submit", "其他建議事項": "Other suggestions", "調查即將到期：「": "Survey expiring soon: \"", "還有": "in", "天截止，尚有": "days until closing, with", "位出席者未回覆": "attendees not yet responded", "到期提醒排程檢查失敗": "Expiry reminder schedule check failed", "基本設定": "Basic settings", "機關名稱": "Agency name", "機關地址": "Agency address", "機關總機": "Agency main line", "系統管理員窗口": "System administrator contact", "分機": "Extension", "調查預設期限（天）": "Default survey period (days)", "到期提醒提前天數": "Expiry reminder advance days", "系統啟動時會自動檢查即將到期（未全數回覆）的調查，並跳出提醒。": "When the system starts, it automatically checks surveys expiring soon (not fully responded) and shows a reminder.", "預設啟用深色模式": "Enable dark mode by default", "儲存設定": "Save settings", "資料管理": "Data management", "進階功能待實作": "Advanced features to be implemented", "匯出所有資料（TODO）": "Export all data (TODO)", "匯入資料（TODO）": "Import data (TODO)", "清空所有資料（TODO）": "Clear all data (TODO)", "匯出資料功能尚未實作": "Data export not yet implemented", "匯入資料功能尚未實作": "Data import not yet implemented", "清空資料功能尚未實作": "Data clearing not yet implemented", "系統設定已儲存": "System settings saved", "匯出 Excel": "Export Excel", "調查明細資料表": "Survey detail data table", "搜尋調查名稱 / 會議 / 會議室 / 窗口": "Search survey name / meeting / meeting room / contact", "調查回收率分佈": "Survey response-rate distribution", "尚無已發送的調查": "No surveys sent yet", "會議室使用率": "Meeting room utilization", "未回覆": "Not responded", "使用次數": "Usage count", "匯出元件載入失敗，請確認網路連線後重新整理頁面": "Export component failed to load; please check your network connection and refresh the page", "目前尚無調查資料可匯出": "No survey data available to export at present", "發送人數": "Number sent", "回覆人數": "Number responded", "回收率": "Response rate", "已匯出 Excel 檔案": "Excel file exported", "匯出失敗，請稍後再試": "Export failed; please try again later", "簡答": "Short answer", "詳答": "Long answer", "複選": "Multiple choice", "滿意度評分": "Satisfaction rating", "滿意度調查": "Satisfaction survey", "意見調查": "Opinion survey", "搜尋調查名稱 / 會議名稱 / 窗口": "Search survey name / meeting name / contact", "查看回覆統計": "View response statistics", "需先於回覆統計確認會議日期，才能產生簽到 QRCode": "Confirm the meeting date in response statistics first to generate the check-in QR code", "此調查已有": "This survey already has", "位邀請對象，是否要直接確認發送？": "invitees. Confirm sending directly?", "自動開啟編輯調查內容失敗": "Failed to automatically open survey content editing", "編輯調查": "Edit survey", "截止日期": "Closing date", "發送對象、候選日期時段與問卷題目請於清單頁點選": "Set recipients, candidate date/time slots and questionnaire items by clicking", "編輯調查內容」設定；": "\"Edit survey content\" on the list page;", "回覆統計請點選": "For response statistics, click", "查看回覆統計」查看。": "\"View response statistics\".", "調查已更新": "Survey updated", "調查已新增": "Survey added", "確定要刪除此調查嗎？相關回覆資料將不會自動清除": "Delete this survey? Related response data will not be cleared automatically", "調查已刪除": "Survey deleted", "將發送給出席者的調查資訊": "Survey information to be sent to attendees", "會議室：": "Meeting room: ", "會議窗口：": "Meeting contact: ", "安排區間：": "Arrangement period: ", "發送對象（": "Recipients (", "此會議尚未邀請任何出席者": "No attendees have been invited to this meeting yet", "候選日期時段（供出席者勾選可配合時段）": "Candidate date/time slots (for attendees to check available slots)", "額外問題（選填，附加於標準出席意願調查之後）": "Additional questions (optional, appended after the standard attendance survey)", "題型": "Question type", "簡答（單行文字）": "Short answer (single-line text)", "詳答（多行文字）": "Long answer (multi-line text)", "單選題": "Single-choice question", "複選題": "Multiple-choice question", "滿意度評分（1": "Satisfaction rating (1", "分）": "points)", "題目內容": "Question content", "請輸入題目文字": "Please enter question text", "新增題目": "Add question", "選項（每行一個，僅適用單選": "Options (one per line; only for single-choice", "複選題）": "/ multiple-choice questions)", "選項一": "Option 1", "選項二": "Option 2", "選項三": "Option 3", "快速範本：": "Quick templates: ", "是否需視訊參與": "Video participation needed?", "調查連結（請透過 Email 或其他方式發送給出席者）": "Survey link (send to attendees via email or other means)", "出席者點選連結後，輸入姓名即可填答出席意願與可配合日期時段。": "After clicking the link, attendees enter their name to respond with attendance willingness and available date/time slots.", "確認發送": "Confirm sending", "確認後將產生本次調查的專屬連結，供您透過 Email 發送給上方": "After confirmation, a dedicated link for this survey will be generated for you to email to the above", "位出席者。": "attendees.", "確認發送調查": "Confirm sending survey", "此調查尚未有邀請對象，請先至「建立會議」設定邀請名單後重新建立調查。": "This survey has no invitees yet; go to \"Create meeting\" to set the invitation list, then recreate the survey.", "此調查尚未有邀請對象，無法發送": "This survey has no invitees yet and cannot be sent", "調查連結已產生，請複製後透過 Email 發送給出席者": "Survey link generated; copy it and email it to attendees", "發送失敗，請稍後再試": "Sending failed; please try again later", "尚未於「建立會議」的行事曆上選定候選日期時段，出席者填答時將改為安排區間內的每一天全部時段可選。建議回到會議編輯畫面選定較精確的候選時段。": "No candidate date/time slots have been selected on the \"Create meeting\" calendar; when responding, attendees will instead be able to select all time slots on every day in the arrangement period. It is recommended to return to the meeting edit screen to select more precise candidate slots.", "尚未新增任何題目": "No questions added yet", "選項：": "Options: ", "上移": "Move up", "下移": "Move down", "請輸入題目內容": "Please enter question content", "複選題至少需要 2 個選項": "Multiple-choice questions need at least 2 options", "題目已新增": "Question added", "需要": "Needed", "不需要": "Not needed", "是否需要視訊參與方式": "Is video participation needed?", "是": "Yes", "否": "No", "已加入範本題目：": "Template question added: ", "確定要刪除此題目嗎？": "Delete this question?", "題目已刪除": "Question deleted", "儲存問卷題目失敗": "Failed to save questionnaire questions", "請先於「查看回覆統計」確認會議日期，才能產生簽到 QRCode": "Confirm the meeting date in \"View response statistics\" first to generate the check-in QR code", "產生中": "Generating", "簽到連結（可供無法掃描 QRCode 的出席者手動輸入）": "Check-in link (for attendees unable to scan the QR code to enter manually)", "建議將 QRCode 列印張貼或投影於會場入口，出席者掃描後即可線上簽到並電子簽名；也可點選簽到頁上的「簽到狀況」即時查看目前已簽到人數。": "It is recommended to print and post the QR code or project it at the venue entrance; attendees can scan to check in online and sign electronically. You can also click \"Check-in status\" on the check-in page to see the current number checked in in real time.", "圖片元件載入失敗，請重新整理頁面後再試一次": "Image component failed to load; please refresh the page and try again", "不影響使用：您也可以直接複製上方連結，用其他方式（例如貼到通訊軟體、或自行用線上 QRCode 產生器）提供給出席者。": "This does not affect use: you can also copy the link above directly and provide it to attendees by other means (e.g. paste into a messaging app, or use an online QR code generator yourself).", "簽到QRCode": "Check-in QR code", "下載 QRCode 圖片": "Download QR code image", "產生失敗": "Generation failed", "回覆統計": "Response statistics", "位（受邀": "(invited", "可確認會議日期": "Meeting date can be confirmed", "尚未達確認資格": "Confirmation criteria not yet met", "需「受邀者全部回覆」或「已過截止日隔日」，才能確認會議日期時段並發送通知。": "Confirmation requires either \"all invitees have responded\" or \"the day after the closing date has passed\" before the meeting date/time slot can be confirmed and notice sent.", "目前截止日：": "Current deadline: ", "各出席者填答明細": "Each attendee's response details", "時段可配合人數彙整（僅計願意出席者）": "Summary of available headcount per time slot (willing attendees only)", "目前尚無出席者回覆": "No attendee responses yet", "可配合日期時段": "Available date/time slots", "尚無可配合日期時段的回覆資料": "No response data for available date/time slots yet", "時段": "Time slot", "可配合人數": "Available headcount", "名單": "List", "推薦": "Recommended", "已選定": "Selected", "選擇此時段": "Select this time slot", "請於上方彙整表點選「選擇此時段」以確認會議日期。": "Click \"Select this time slot\" in the summary table above to confirm the meeting date.", "會議確認資訊": "Meeting confirmation information", "日期與時段": "Date and time slot", "窗口資訊": "Contact information", "雲端審閱連結網址（選填，例如會議資料雲端硬碟連結）": "Cloud review link URL (optional, e.g. meeting-materials cloud drive link)", "輸入後通知內容會即時更新，不需另外按產生。": "After entering, the notice content updates in real time; no need to click generate separately.", "通知內容（已自動產生，可複製後貼到 Email，或直接開啟郵件軟體）": "Notice content (auto-generated; copy and paste into email, or open your mail app directly)", "複製內容": "Copy content", "開啟郵件軟體寄送": "Open mail app to send", "已於": "At", "複製或開啟過通知": "notice copied or opened", "會議日期已確認，可產生現場簽到用的 QRCode": "Meeting date confirmed; you can generate the on-site check-in QR code", "日期與時段：": "Date and time slot: ", "地點：": "Location: ", "窗口資訊：": "Contact information: ", "停車資訊：": "Parking information: ", "附停車位置圖，請至系統查看或洽窗口索取）": "parking location map attached; view it in the system or ask the contact for it)", "雲端審閱連結：": "Cloud review link: ", "請準時出席，如有問題請聯繫上方窗口，謝謝。": "Please attend on time; if you have questions, contact the contact above. Thank you.", "取消確認時，先前產生的通知內容也一併視為失效": "When confirmation is cancelled, previously generated notice content is also void", "已取消選定此時段": "Selection of this time slot cancelled", "已選定會議日期時段": "Meeting date/time slot selected", "通知內容已複製到剪貼簿": "Notice content copied to clipboard", "產生簽到 QRCode／連結": "Generate check-in QR code / link", "新增": "Add", "搜尋": "Search", "清單": "List", "詳情": "Details", "查看": "View", "匯出": "Export", "匯入": "Import", "清空": "Clear", "全部": "All", "選填": "Optional", "例如：": "e.g. ", "機關": "Agency", "會議": "Meeting", "問卷": "Questionnaire", "題目": "Question", "選項": "Options", "回覆": "Response", "通知": "Notification", "行事曆": "Calendar", "不可借用": "Unavailable", "已確認": "Confirmed", "候選": "Candidate", "人數": "Headcount", "寄送紀錄": "Sending records", "無糖綠茶": "Sugar-free green tea", "無糖豆漿": "Sugar-free soy milk", "黑咖啡": "Black coffee", "地下水補注": "groundwater recharge", "下水道規劃設計": "sewer planning and design", "伏流水工程": "subsurface-flow engineering", "下水道系統規劃設計": "sewer system planning and design", "物聯網監測系統": "IoT monitoring systems", "資料視覺化": "data visualization", "本館地下停車場，憑會議通知單可折抵2小時": "Main-building basement parking; 2 hours can be validated with the meeting notice", "別館路邊臨停格，數量有限建議搭乘大眾運輸": "Annex roadside temporary parking spaces; limited quantity, public transport recommended", "投影機": "Projector", "視訊設備": "video conferencing equipment", "電視螢幕": "TV screen", "雙螢幕視訊系統": "Dual-screen video system", "音響": "Audio system", "舞台燈光": "stage lighting", "水利工程科": "Hydraulic Engineering Section", "下水道工程科": "Sewer Engineering Section", "資訊室": "Information Office", "水利署第十河川局": "Water Resources Agency Tenth River Management Office", "環保局": "Environmental Protection Bureau", "縣政府水利處": "County Government Water Resources Department", " 位": " persons", " 人": " persons", " 天": " days", " 筆": " records", " 題": " questions", "發送對象": "Recipients", "額外問題": "Additional questions", "會議資訊": "Meeting information", "排程檢查失敗": "Schedule check failed", "資料庫初始化完成": "Database initialization complete", "資料庫初始化失敗": "Database initialization failed", "載入模組失敗": "Failed to load module", "查看目前簽到狀況": "View current check-in status", "個人資訊": "Personal information", "餐飲喜好": "Meal and drink preferences", "填答頁": "response page", "資料庫": "Database", "模組": "module", "系統": "System", "目前": "Current", "尚未": "Not yet", "已": "Already", "請": "Please", "選擇": "Select", "確認": "Confirm", "修改": "Edit", "顯示": "Display", "清單顯示": "List display", "熱門會議室": "Popular meeting rooms", "圖表區": "Chart area", "統計卡": "Statistics cards", "詳細清單": "detailed list", "詳細內容": "detailed content", "詳細資訊": "detailed information", "可用": "Available", "可借用": "Available for booking", "不可": "Unavailable", "規則": "Rule", "設定": "Settings", "表單": "Form", "清單頁": "List page", "回覆統計資料": "Response statistics data", "問卷題目編輯器": "Questionnaire question editor", "編輯器": "Editor", "114年度水資源政策協調會議": "2025 (ROC 114) Water Resources Policy Coordination Meeting", "下水道系統規劃設計標案審查會": "Sewer System Planning and Design Tender Review Meeting", "再生水推動會議滿意度分析": "Reclaimed Water Promotion Meeting Satisfaction Analysis", "114年第一季會議調查總覽": "2025 (ROC 114) Q1 Meeting Survey Overview"};
  var keys = Object.keys(DICT).sort(function (a, b) { return b.length - a.length; });
  var CJK = /[\u3400-\u9fff]/;
  var PUNCT = { '，': ', ', '。': '. ', '：': ': ', '；': '; ', '？': '? ', '！': '! ',
    '（': ' (', '）': ') ', '、': ', ', '「': '"', '」': '"', '『': '"', '』': '"',
    '／': ' / ', '｜': ' | ', '…': '...', '○○': 'XX', '○': 'X', '【': '[', '】': '] ',
    '＝': ' = ', '＋': '+', '－': '-', '　': ' ' };
  var lang = 'zh';
  try { lang = localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'zh'; } catch (e) {}
  var textOrig = new WeakMap();   // text node -> {orig, applied}
  var attrOrig = new WeakMap();   // element -> {attr: {orig, applied}}
  var titleOrig = document.title;
  var applying = false;

  function translate(s) {
    if (typeof s !== 'string' || !CJK.test(s)) return s;
    var trimmed = s.trim();
    if (Object.prototype.hasOwnProperty.call(DICT, trimmed)) {
      return s.replace(trimmed, DICT[trimmed]);
    }
    var out = s;
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].length < 2) continue; // single-char entries: exact match only
      if (out.indexOf(keys[i]) !== -1) out = out.split(keys[i]).join(DICT[keys[i]]);
    }
    Object.keys(PUNCT).forEach(function (p) {
      if (out.indexOf(p) !== -1) out = out.split(p).join(PUNCT[p]);
    });
    return out.replace(/[ ]{2,}/g, ' ').replace(/ ([,.;:!?%)])/g, '$1').replace(/([(]) /g, '$1');
  }

  function skipNode(node) {
    var el = node.parentElement;
    while (el) {
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'CODE' || tag === 'PRE') return true;
      if (el.hasAttribute && el.hasAttribute('data-i18n-skip')) return true;
      if (el.id === 'i18nToggleBtn') return true;
      el = el.parentElement;
    }
    return false;
  }

  function applyTextNode(node) {
    if (skipNode(node)) return;
    var rec = textOrig.get(node);
    var cur = node.nodeValue;
    if (!rec || (cur !== rec.applied && cur !== rec.orig)) {
      rec = { orig: cur, applied: cur };
      textOrig.set(node, rec);
    }
    var next = lang === 'en' ? translate(rec.orig) : rec.orig;
    if (node.nodeValue !== next) node.nodeValue = next;
    rec.applied = next;
  }

  var ATTRS = ['placeholder', 'title', 'aria-label'];
  function applyAttrs(el) {
    if (!el.getAttribute) return;
    if (el.id === 'i18nToggleBtn') return;
    // Preserve implicit option values before translating visible text,
    // so stored data keeps the original (Chinese) value in English mode.
    if (el.tagName === 'OPTION' && !el.hasAttribute('value')) {
      el.setAttribute('value', el.textContent);
    }
    var rec = attrOrig.get(el) || {};
    ATTRS.forEach(function (a) {
      var cur = el.getAttribute(a);
      if (cur === null) return;
      var r = rec[a];
      if (!r || (cur !== r.applied && cur !== r.orig)) r = { orig: cur, applied: cur };
      var next = lang === 'en' ? translate(r.orig) : r.orig;
      if (cur !== next) el.setAttribute(a, next);
      r.applied = next;
      rec[a] = r;
    });
    // Button-like inputs: value is the visible label.
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/.test(el.type || '')) {
      var r2 = rec.__value;
      if (!r2 || (el.value !== r2.applied && el.value !== r2.orig)) r2 = { orig: el.value, applied: el.value };
      var n2 = lang === 'en' ? translate(r2.orig) : r2.orig;
      if (el.value !== n2) el.value = n2;
      r2.applied = n2;
      rec.__value = r2;
    }
    attrOrig.set(el, rec);
  }

  function applyAll(root) {
    if (!document.body) return;
    applying = true;
    try {
      var scope = root && root.nodeType === 1 ? root : document.body;
      if (scope === document.body || scope.tagName) applyAttrs(scope);
      scope.querySelectorAll('*').forEach(applyAttrs);
      var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(applyTextNode);
      document.title = lang === 'en' ? translate(titleOrig) : titleOrig;
      document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
    } finally { applying = false; }
  }

  function translateChart(chart) {
    try {
      var data = chart.config && chart.config.data;
      if (!data) return;
      if (!chart.$i18nOrig) {
        chart.$i18nOrig = JSON.stringify({
          labels: data.labels || null,
          ds: (data.datasets || []).map(function (d) { return d.label || null; })
        });
      }
      var orig = JSON.parse(chart.$i18nOrig);
      if (orig.labels) data.labels = orig.labels.map(function (l) {
        return lang === 'en' && typeof l === 'string' ? translate(l) : l;
      });
      (data.datasets || []).forEach(function (d, i) {
        if (orig.ds[i]) d.label = lang === 'en' ? translate(orig.ds[i]) : orig.ds[i];
      });
      chart.update('none');
    } catch (e) { /* chart label translation is best-effort */ }
  }
  function applyCharts() {
    if (window.Chart && Chart.instances) {
      Object.keys(Chart.instances).forEach(function (k) { translateChart(Chart.instances[k]); });
    }
  }

  var btn = null;
  function renderBtn() {
    if (!btn) return;
    btn.textContent = lang === 'en' ? '繁體中文' : 'English';
    btn.title = lang === 'en' ? '切換為繁體中文' : 'Switch to English';
    btn.setAttribute('aria-label', btn.title);
  }
  function ensureBtn() {
    if (document.getElementById('i18nToggleBtn')) { btn = document.getElementById('i18nToggleBtn'); renderBtn(); return; }
    if (!document.body) return;
    btn = document.createElement('button');
    btn.id = 'i18nToggleBtn';
    btn.type = 'button';
    btn.className = 'no-print';
    btn.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:99999;' +
      'padding:8px 16px;border-radius:999px;border:1px solid #075985;' +
      'background:#075985;color:#fff;font-size:14px;cursor:pointer;' +
      'box-shadow:0 2px 8px rgba(0,0,0,.25)';
    btn.addEventListener('click', function () { setLang(lang === 'en' ? 'zh' : 'en'); });
    document.body.appendChild(btn);
    renderBtn();
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'zh';
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    ensureBtn();
    applyAll();
    applyCharts();
    renderBtn();
    document.dispatchEvent(new CustomEvent('i18n:languagechange', { detail: { lang: lang } }));
  }

  // Translate alert/confirm messages (error/confirmation strings).
  var origAlert = window.alert.bind(window);
  var origConfirm = window.confirm.bind(window);
  window.alert = function (msg) { return origAlert(lang === 'en' ? translate(String(msg)) : msg); };
  window.confirm = function (msg) { return origConfirm(lang === 'en' ? translate(String(msg)) : msg); };

  // Translate Excel export headers / sheet names when SheetJS is present.
  if (window.XLSX && XLSX.utils && !XLSX.utils.__i18nWrapped) {
    var origJsonToSheet = XLSX.utils.json_to_sheet;
    XLSX.utils.json_to_sheet = function (rows, opts) {
      if (lang === 'en' && Array.isArray(rows)) {
        rows = rows.map(function (r) {
          var o = {};
          Object.keys(r).forEach(function (k) { o[translate(k)] = r[k]; });
          return o;
        });
      }
      return origJsonToSheet.call(this, rows, opts);
    };
    var origAppend = XLSX.utils.book_append_sheet;
    XLSX.utils.book_append_sheet = function (wb, ws, name) {
      return origAppend.call(this, wb, ws, lang === 'en' && name ? translate(name) : name);
    };
    XLSX.utils.__i18nWrapped = true;
  }

  var pending = false;
  function schedule() {
    if (pending || applying) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; ensureBtn(); applyAll(); applyCharts(); });
  }
  function start() {
    ensureBtn();
    applyAll();
    applyCharts();
    new MutationObserver(function (muts) {
      if (applying) return;
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].type === 'childList' || muts[i].type === 'characterData' || muts[i].type === 'attributes') {
          schedule(); return;
        }
      }
    }).observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.I18N = {
    get lang() { return lang; },
    setLang: setLang,
    t: function (s) { return lang === 'en' ? translate(String(s)) : s; },
    apply: applyAll
  };
})();
