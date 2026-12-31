# 77select｜目前正式基準

> 修改前先閱讀本檔。這裡只記錄「現在仍有效」的規則。

## 架構

- 77select 是獨立網站：`https://77select.win/`（本 repo 的 GitHub Pages，網域在 `CNAME`；舊的 `5j1u35k6.github.io/77select/` 由 GitHub 自動轉過來）。前台 `index.html`、商店後台 `admin.html`、訂購／退換貨與隱私說明 `policies.html`。
- 所有程式、樣式、圖片都在本 repo；不得再從 77waxing 網站（`77-waxing-site`）載入任何 JavaScript／CSS／圖片，也不用 `<base href>`。`tests/static-check.cjs` 會擋下。
- 首頁 `index.html` 由 `tools/select-store/build.py` 產生：版面改 `tools/select-store/page.template.txt`，肌膚小測驗改 `tools/select-store/quiz.html`。
- 上線蓋板（店家 2026-12-31）：`store/launch-cover.js`＋`launch-cover.css`＋`store/img/launch-77.webp`，與 77-waxing-site `assets/` 那份內容相同，改一邊要同步；規則寫在 77-waxing-site 的 `PROJECT_STATE.md`。下架：移除 `page.template.txt` 裡的 script 與 css 兩行再執行 build.py。
- `assets/` 是從 77waxing 複製來的會員登入模組（只有 LINE 登入），之後兩邊各自維護。
- 會員全名：登入後沒有 `memberProfiles/{uid}.fullName` 就請顧客輸入全名並再確認一次；和 77waxing 共用，其中一站填過就不再問。LINE 暱稱不帶進結帳姓名欄。瀏覽器測試在 77-waxing-site：`TEST_SITE_ROOT=../77select node tests/member-full-name-browser.cjs`。
- 仍與 77waxing 共用的後端：Firebase 專案 `waxing-86909`（Firestore 規則在 77-waxing-site `firebase/firestore.rules`，`admins` 名單、會員帳號共用）、Apps Script 訂單 LINE 通知、LINE 登入 channel（回呼頁是本站自己的 `line-auth/`，與 77waxing 那份內容相同，兩邊要一起改；網址要在 LINE Developers 與 77-waxing-site `apps-script/LineAuth.gs`、`cloudflare/line-auth-proxy.js` 的允許清單裡）與 Cloudflare `line-auth-proxy`。
- 換網域前存進資料庫的 `https://5j1u35k6.github.io/77-waxing-site/shop/...` 與 `https://5j1u35k6.github.io/77select/...` 圖片網址：前台讀取時自動轉成本站相對路徑；後台第一次開啟時會一次性改寫資料（`storefront.migrations.domainMove`）。

## 登入與通知（2026-12-09 起）

- 前台會員只用 LINE 登入；商店後台與前台編輯（`?edit`）用帳號密碼登入（店家 2026-12-31）。不得再加 Email、Google、WhatsApp 登入或 Email 欄位。
- 後台登入與「管理員」頁在 `admin-accounts.js`，與 77waxing 的 `assets/admin-accounts.js` 內容相同，改一邊要同步；後端是 77-waxing-site 的 `apps-script/AdminAccounts.gs`，帳號兩個後台共用。`admin-line-login.js` 只給還沒設定帳號的現有管理員確認身分。
- 結帳與留言不再收 Email；訂單通知只走 LINE 官方帳號（Apps Script `LineNotify.gs`），每次狀態更新都把訂單資訊傳給顧客與所有管理員（店家 2026-12-31），網址存在 `shopSettings/public.appsScriptUrl`。

## 前台

- 響應式：手機單欄、平板放大商品圖、桌機 1100px、≥1440px 放寬到 1280px、≥1920px 到 1440px；任何寬度不得出現橫向捲軸。
- 首頁主視覺使用無字版 `store/img/hero-photo.webp`，圖片置中，左右空白以同一張圖的柔焦背景自動填滿；`77 SELECT, EVERYDAY／款款心動，瓶瓶用空。` 為 HTML 文字，固定在主視覺右下角。
- 贈品點數：只有購買正貨單品才有點數（NT$1,380 = 1 點，試用瓶 0 點）；組合一律 0 點，後台也不能覆寫；套用折扣活動的訂單沒有點數。點數限當次訂單使用完畢、不累積；還有可選的贈品時不能結帳，不再由 77 代選。
- 下單後（完成頁與「我的訂單」，`store/after-order.js`）：匯款訂單顯示該筆總計的台灣 Pay 轉帳 QR Code 與帳號，自取訂單顯示顧客選的取貨時間。店主 2026-12-22 確認帳號與 77waxing 定金相同（郵局 700，0021179 0725657）；後台「商店設定」可改匯款帳號（`shopSettings/public.transferBank*`）。
- 自取由顧客結帳時選日期與時段（`store/pickup.js`，店主 2026-12-22）：最快下單後第 2 天（台北時間），最多 30 天內；預設 08:00–20:00 每小時一個時段，後台「商店設定」可改時段與不開放的星期（`pickupSlots`、`pickupClosedDays`）。選的時間以文字存在訂單 `storeInfo`（例如 `2026/12/24（四）14:00`），LINE 通知也讀這個欄位。

## 編輯

- 首頁標語、主視覺文字、關於、明星商品、常見問題、客人好評與客人照片只在前台編輯（網址加 `?edit`，`store/store-edit.js`）；與商店後台共用 `77waxing-shop-admin` 登入，需在 `admins` 名單內。
- 客人照片以上傳檔案壓縮後存在 `shopSettings/rvphoto-*`（`dataUrl`），清單存 `storefront.reviewPhotos`；從清單移除時一併刪除照片文件。
- 商品頁名稱、分類文字、特色與介紹也可在前台編輯；價格、庫存、規格與商品圖片在商店後台「前台編輯」。
- 後台「基本設定」的贈品點數表用商品卡片呈現：每個單品規格一張卡，填「需要點數」就是贈品（留白＝不送），接單扣該規格庫存；沒有庫存規格的小樣放在「其他贈品」。
- 後台「基本設定」儲存時只 merge 基本設定與贈品／推薦，不得覆寫前台編輯的首頁內容。

## 後台外觀

- 2026-12-09 起後台沿用新版前台風格：奶油底、深咖啡字、鏽紅按鈕與選取狀態、Noto Serif TC 標題；側欄是淺色底＋鏽紅 t 標誌（同前台頁首）。`admin-theme.css` 最後載入，其他後台 CSS 的舊灰色已換成前台色票。

## 發布

- 店家 2026-12-08 指示：修改完成並通過檢查後，直接合併進 `main` 讓正式網站（GitHub Pages）更新，不需要再問店家同意。

## 檢查

- `node tests/static-check.cjs`：語法、所有引用檔案存在、沒有從 77waxing 載入資源、台灣用語。
- `node tests/shop-regression.cjs`：計價、點數、後台帳號切換、組合扣庫存、訂單狀態與匯出。
