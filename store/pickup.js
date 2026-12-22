// 工作室自取的取貨日期與時段：顧客結帳時自己選，最快是下單後第 2 天（台北時間）。
// 時段與不開放的星期在商店後台「商店設定」修改（shopSettings/public.pickupSlots、pickupClosedDays）。
export const PICKUP_LEAD_DAYS = 2;
export const PICKUP_MAX_DAYS = 30;
export const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
// 預設和 77waxing 預約的營業時間一樣：08:00–20:00，每小時一個時段。
export const DEFAULT_PICKUP_SLOTS = Array.from({ length: 13 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);
export const DEFAULT_PICKUP_NOTE = "商品準備好後，77 會用 LINE 通知你。";
// 顧客自己選時間以前的說明文字，資料庫裡可能還是這句。
const OLD_NOTE = "工作室自取時間會在訂單確認後通知。";

// 接受逗號、頓號、空白或換行分隔；全部不合格時回傳空陣列。
export function parseSlots(value) {
  const list = Array.isArray(value) ? value : String(value ?? "").split(/[\s,，、]+/);
  const times = list.map((x) => String(x).trim().replace("：", ":").match(/^(\d{1,2}):([0-5]\d)$/)).filter((m) => m && Number(m[1]) < 24);
  return [...new Set(times.map((m) => `${m[1].padStart(2, "0")}:${m[2]}`))].sort();
}
export function pickupSlots(settings = {}) {
  const slots = parseSlots(settings.pickupSlots);
  return slots.length ? slots : DEFAULT_PICKUP_SLOTS;
}
export const closedDays = (settings = {}) => (Array.isArray(settings.pickupClosedDays) ? settings.pickupClosedDays.map(Number) : []);
export function pickupNote(settings = {}) {
  const note = String(settings.pickupNote ?? "").trim();
  return !note || note === OLD_NOTE ? DEFAULT_PICKUP_NOTE : note;
}
export function pickupDates(settings = {}, now = Date.now()) {
  const closed = closedDays(settings), today = new Date(now + 8 * 3600000), out = []; // 台灣沒有日光節約時間
  for (let i = PICKUP_LEAD_DAYS; i <= PICKUP_MAX_DAYS; i += 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + i));
    if (closed.includes(d.getUTCDay())) continue;
    const key = d.toISOString().slice(0, 10);
    out.push({ key, label: `${key.replace(/-/g, "/")}（${WEEKDAYS[d.getUTCDay()]}）` });
  }
  return out;
}
// 回傳存進訂單 storeInfo 的文字，例如「2026/12/24（四）14:00」；選的時間已經不開放就回傳空字串。
export function pickupText(settings, dateKey, time, now = Date.now()) {
  const date = pickupDates(settings, now).find((d) => d.key === dateKey);
  return date && pickupSlots(settings).includes(time) ? `${date.label}${time}` : "";
}
