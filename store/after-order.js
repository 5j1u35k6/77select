// 下單後的付款與取貨說明：匯款訂單顯示該筆金額的轉帳 QR Code，自取訂單顯示顧客選的取貨時間。
// 完成頁和「我的訂單」共用；帳號在商店後台「商店設定」修改。

import { pickupNote } from "./pickup.js?v=20261222-pickup1";

// 後台沒填匯款帳號時用這個。
export const DEFAULT_BANK = { code: "700", name: "中華郵政", account: "0021179 0725657" };

const text = (value) => String(value ?? "").trim();
const money = (n) => "NT$" + Math.round(Number(n) || 0).toLocaleString("en-US");
const el = (tag, cls, content) => { const e = document.createElement(tag); if (cls) e.className = cls; if (content != null) e.textContent = content; return e; };

// 銀行代碼和帳號要一起填才算數，避免新帳號配到舊銀行。
export function transferBank(settings = {}) {
  const code = text(settings.transferBankCode).replace(/\D/g, ""), account = text(settings.transferBankAccount);
  if (code.length === 3 && account.replace(/\D/g, "")) return { code, name: text(settings.transferBankName), account };
  return DEFAULT_BANK;
}

export const validAmount = (value) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 9999999;

// 台灣 Pay／TWQR 轉帳格式：D1 是金額乘以 100，D6 是補零到 16 碼的帳號，D10=901 是新台幣。
export function twqrPayload(amount, bank) {
  const account = bank.account.replace(/\D/g, "").padStart(16, "0");
  return `TWQRP://${bank.code}NTTransfer/158/02/V1?D1=${Number(amount) * 100}&D5=${bank.code}&D6=${account}&D10=901`;
}

// 宅配運費還沒確認時，總計不是最後金額，先不要請客人匯款。
export const feePending = (order) => order.deliveryMethod === "home" && !Number(order.shippingFee) && text(order.note).includes("宅配運費待 77 確認");
export const showsTransfer = (order) => order.paymentMethod === "transfer" && ["pending", "confirmed"].includes(order.status) && validAmount(order.total);
export const showsPickup = (order) => order.deliveryMethod === "pickup" && ["pending", "confirmed", "packing", "ready"].includes(order.status);

let qrLib = null;
function loadQr() {
  qrLib ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = new URL("../assets/vendor/qrcode-generator.js", import.meta.url).href;
    s.onload = () => resolve(window.qrcode);
    s.onerror = () => { qrLib = null; s.remove(); reject(new Error("QR Code 載入失敗")); };
    document.head.append(s);
  });
  return qrLib;
}

function transferBox(order, settings) {
  const box = el("section", "ao-box ao-transfer");
  box.append(el("h3", null, "銀行匯款"));
  if (feePending(order)) { box.append(el("p", "ao-note", "宅配運費還沒確認。77 會在 LINE 告訴你運費和總金額，收到後再匯款就可以了。")); return box; }
  const bank = transferBank(settings);
  box.append(el("p", "ao-amount", money(order.total)));
  const frame = el("div", "ao-qr"), img = el("img");
  img.alt = `匯款 ${money(order.total)} 的 QR Code`;
  frame.append(img);
  const save = el("a", "ghost", "下載 QR Code");
  save.download = `77select-${order.orderNo}-匯款.gif`;
  save.hidden = true;
  loadQr().then((qrcode) => {
    const code = qrcode(0, "M");
    code.addData(twqrPayload(order.total, bank));
    code.make();
    img.src = save.href = code.createDataURL(8, 32);
    save.hidden = false;
  }).catch((error) => { console.warn("77select transfer QR", error); frame.replaceWith(el("p", "ao-note", "QR Code 暫時無法顯示，請用下面的帳號匯款。")); });
  const info = el("dl", "ao-bank");
  const row = (k, v) => info.append(el("dt", null, k), el("dd", null, v));
  row("銀行", bank.name ? `${bank.name}（${bank.code}）` : bank.code);
  row("帳號", bank.account);
  const copy = el("button", "ghost", "複製帳號"); copy.type = "button";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(bank.account.replace(/\D/g, "")); copy.textContent = "已複製帳號"; } catch { copy.textContent = "無法複製，請長按上方帳號"; }
  });
  const buttons = el("div", "ao-btns"); buttons.append(save, copy);
  box.append(frame, info, buttons, el("p", "ao-note", "用銀行 App 的轉帳掃描功能讀取 QR Code；用同一支手機時，先下載再從相簿讀取。有些銀行不會帶入金額，請自己輸入。匯款後在 LINE 告訴 77 帳號末五碼。"));
  return box;
}

function pickupBox(order, settings) {
  const box = el("section", "ao-box ao-pickup");
  const eta = text(order.storeInfo);
  box.append(el("h3", null, eta ? "取貨時間" : "工作室自取"));
  if (eta) box.append(el("p", "ao-eta", eta));
  box.append(el("p", "ao-note", pickupNote(settings)));
  return box;
}

export function afterOrder(order, settings = {}) {
  const out = document.createDocumentFragment();
  if (showsTransfer(order)) out.append(transferBox(order, settings));
  if (showsPickup(order)) out.append(pickupBox(order, settings));
  return out;
}
