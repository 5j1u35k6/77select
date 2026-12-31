// 77select 商店回歸測試（從 77-waxing-site/tests/shop-bug-regression.cjs 搬過來的單元測試）。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const part = (file, start, end) => {
  const source = read(file), a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `${file}: function boundaries`);
  return source.slice(a, b);
};
const snap = (data, id = '') => ({ id, exists: () => data != null, data: () => data });

async function unitTests() {
  const series = await import(`data:text/javascript;base64,${Buffer.from(read('series.js')).toString('base64')}`);
  assert.equal(series.blackBottleSeries, '黑瓶\u267E\uFE0E修護系列', 'infinity uses text presentation');
  for (const name of ['黑瓶無限修護系列', '黑瓶♾️修護系列', '極致呵護無香系列']) {
    assert.equal(series.collectionKey(name), 'black-bottle', 'existing names retain their collection URL');
  }
  assert.equal(series.seriesSlogan('black-bottle', { 'black-bottle': '  店家標語  ' }), '店家標語');
  assert.equal(series.seriesSlogan('black-bottle', { 'black-bottle': '' }), series.seriesSlogan('black-bottle'));
  assert.equal(series.seriesSlogan('all'), '', 'only the individual series display slogans');
  {
    const file = 'index.html', html = read(file);
    assert.doesNotMatch(html, /<base\s/i, 'the storefront is served from the 77select site itself');
    assert.match(html, /<script type="module" src="\.\/store\/store\.js\?v=/, `${file}: loads the new storefront`);
    for (const id of ['cart-open', 'checkout-form', 'checkout-name', 'checkout-phone', 'qa-name', 'quiz', 'ask', 'hero-en', 'hero-zh'])
      assert.match(html, new RegExp(`id="${id}"`), `${file}: keeps #${id}`);
    assert.match(html, /data-member-trigger/, `${file}: member button`);
    assert.match(html, /data-tab="orders"/, `${file}: member center can open my orders`);
    assert.ok(html.indexOf('data-member-trigger') < html.indexOf('id="cart-open"'), `${file}: member button sits left of the cart`);
  }
  assert.match(read('store/store.js'), /\.id = "checkout-open"/, 'member login intercepts #checkout-open');
  const pickupUrl = `data:text/javascript;base64,${Buffer.from(read('store/pickup.js')).toString('base64')}`;
  const pickup = await import(pickupUrl);
  const lateNight = Date.parse('2026-12-22T23:30:00+08:00'), pastMidnight = Date.parse('2026-12-23T00:10:00+08:00');
  assert.deepEqual(pickup.pickupDates({}, lateNight)[0], { key: '2026-12-24', label: '2026/12/24（四）' }, 'earliest pickup is two days after the order, Taipei time');
  assert.equal(pickup.pickupDates({}, pastMidnight)[0].key, '2026-12-25', 'the earliest day moves on at midnight in Taipei');
  assert.equal(pickup.pickupDates({ pickupClosedDays: [4] }, lateNight)[0].key, '2026-12-25', 'closed weekdays are skipped');
  assert.deepEqual([pickup.pickupSlots({})[0], pickup.pickupSlots({}).at(-1)], ['08:00', '20:00']);
  assert.deepEqual(pickup.parseSlots('9:00，14:30、25:00 09:00'), ['09:00', '14:30']);
  assert.equal(pickup.pickupText({}, '2026-12-24', '14:00', lateNight), '2026/12/24（四）14:00');
  assert.equal(pickup.pickupText({}, '2026-12-24', '14:00', pastMidnight), '', 'a date that is no longer allowed is rejected on submit');
  assert.equal(pickup.pickupText({ pickupSlots: ['10:00'] }, '2026-12-24', '14:00', lateNight), '', 'a removed slot is rejected on submit');
  const after = await import(`data:text/javascript;base64,${Buffer.from(read('store/after-order.js').replace(/"\.\/pickup\.js[^"]*"/, JSON.stringify(pickupUrl))).toString('base64')}`);;
  assert.equal(after.twqrPayload(1440, after.transferBank({})), 'TWQRP://700NTTransfer/158/02/V1?D1=144000&D5=700&D6=0000211790725657&D10=901', 'transfer QR carries the order total and the shop account');
  assert.deepEqual(after.transferBank({ transferBankCode: '812', transferBankName: '台新', transferBankAccount: '1234-5678' }), { code: '812', name: '台新', account: '1234-5678' });
  assert.equal(after.transferBank({ transferBankCode: '812' }), after.DEFAULT_BANK, 'a bank code without an account is ignored');
  const placed = { paymentMethod: 'transfer', deliveryMethod: 'pickup', status: 'pending', total: 1440 };
  assert.ok(after.showsTransfer(placed) && after.showsPickup(placed), 'pickup paid by transfer shows both');
  assert.ok(!after.showsTransfer({ ...placed, paymentMethod: 'pickup_cash' }), 'cash on pickup has no transfer QR');
  assert.ok(!after.showsPickup({ ...placed, deliveryMethod: '7-11' }), 'store delivery has no pickup time');
  assert.ok(!after.showsTransfer({ ...placed, status: 'cancelled' }) && !after.showsPickup({ ...placed, status: 'cancelled' }), 'cancelled orders show neither');
  assert.ok(after.feePending({ deliveryMethod: 'home', shippingFee: 0, note: '宅配運費待 77 確認' }), 'no QR before the shipping fee is final');
  const pricing = await import(`data:text/javascript;base64,${Buffer.from(read('store/pricing.js')).toString('base64')}`);
  const trialVariant = { priceTWD: 380, bulkMinQty: 2, bulkPriceTWD: 250 };
  assert.equal(pricing.unitPriceTWD(trialVariant, 1), 380);
  assert.equal(pricing.unitPriceTWD(trialVariant, 2), 250, 'trial bottles use the bulk price from two pieces');
  assert.equal(pricing.unitPriceTWD({ ...trialVariant, bulkPriceTWD: 500 }, 3), 380, 'a bulk price above the base price is ignored');
  const full = { id: 'v', priceTWD: 1380 }, gel = { id: 'g', priceTWD: 3980 };
  assert.equal(pricing.variantGiftPoints({}, full), 1);
  assert.equal(pricing.variantGiftPoints({}, { id: 't', priceTWD: 380 }), 0, 'trial sizes earn no points');
  assert.equal(pricing.variantGiftPoints({ store: { bundle: true } }, { id: 'v', priceTWD: 2760 }), 0, 'sets never earn points');
  assert.equal(pricing.variantGiftPoints({ store: { bundle: true, giftPoints: { v: 3 } } }, { id: 'v', priceTWD: 2760 }), 0, 'a set override cannot add points');
  const singles = new Map([['toner', { id: 'toner', variants: [{ id: 'v', priceTWD: 1380 }] }], ['sun', { id: 'sun', variants: [{ id: 'v', priceTWD: 1380 }] }], ['c', { id: 'c', variants: [{ id: 't', priceTWD: 380 }] }]]);
  const set = { id: 'set', store: { bundle: true, components: { s: [{ productId: 'toner', variantId: 'v', qty: 1 }, { productId: 'sun', variantId: 'v', qty: 1 }, { productId: 'c', variantId: 't', qty: 1 }] } }, variants: [{ id: 's', priceTWD: 2380 }] };
  assert.equal(pricing.variantGiftPoints(set, { id: 's', priceTWD: 2380 }, 1380, (id) => singles.get(id)), 0, 'sets with full-size bottles inside still earn no points');
  const setMap = new Map([...singles, ['set', set]]);
  assert.equal(pricing.giftPointCheck([{ productId: 'set', variantId: 's', quantity: 2 }, { isGift: true, giftSource: 'points', giftPoints: 4, quantity: 1 }], setMap).ok, false, 'admin rejects point gifts on an order with only sets');
  assert.equal(pricing.variantGiftPoints({ store: { giftPoints: { g: 3 } } }, gel), 3, 'admin override wins');
  const promoSettings = { promotions: [{ id: 'ten', active: true, promotionType: 'any_qty_bundle', groups: [{ minQty: 10, items: [{ productId: 'a', variantId: 'v' }, { productId: 'b', variantId: 'v' }] }], discount: { bundlePriceTWD: 11500 } }] };
  const promo = pricing.promotionPricing([{ productId: 'a', variantId: 'v', unitPrice: 1380, qty: 6 }, { productId: 'b', variantId: 'v', unitPrice: 1380, qty: 5 }], promoSettings);
  assert.equal(promo.discountTotal, 13800 - 11500, 'ten-piece bundle discounts exactly one set');
  assert.equal(promo.total, 15180 - 2300);
  assert.equal(pricing.promotionPricing([{ productId: 'a', variantId: 'v', unitPrice: 1380, qty: 9 }], promoSettings).discountTotal, 0, 'nine pieces do not qualify');
  const productMap = new Map([['a', { variants: [{ id: 'v', priceTWD: 1380 }] }]]);
  assert.deepEqual(pricing.giftPointCheck([{ productId: 'a', variantId: 'v', quantity: 2 }, { isGift: true, giftSource: 'points', giftPoints: 2, quantity: 1 }], productMap), { earned: 2, used: 2, ok: true });
  assert.equal(pricing.giftPointCheck([{ productId: 'a', variantId: 'v', quantity: 1 }, { isGift: true, giftSource: 'points', giftPoints: 2, quantity: 1 }], productMap).ok, false, 'cannot redeem more points than earned');
  assert.equal(pricing.giftPointCheck([{ productId: 'a', variantId: 'v', quantity: 5 }, { isGift: true, giftSource: 'points', giftPoints: 1, quantity: 1 }], productMap, 1380, true).ok, false, 'promotion orders earn no points');

  let authCallback, permissionResolve, mounted = 0;
  const privateRoot = { innerHTML:'private order data' }, user = {uid:'A'};
  const identity = vm.createContext({ auth:{currentUser:user}, authVersion:0, currentUser:user,products:[],orders:[],messages:[],filteredOrderCache:[],
    $:()=>privateRoot,cleanupListeners(){},onAuthStateChanged:(_auth,callback)=>{authCallback=callback},
    db:{},ACCESS_NOTICE:{},renderSetup(){},adminAccess:()=>new Promise(resolve=>permissionResolve=resolve),mountAdmin:()=>mounted++,renderLogin:()=>{privateRoot.innerHTML='login'},signOut:async()=>{},lineCallback:Promise.resolve(null),loginNotice:'' });
  vm.runInContext(part('admin.js','onAuthStateChanged(auth, async (user)','document.addEventListener("input"'),identity);
  const oldPermission=authCallback(user);
  assert.doesNotMatch(privateRoot.innerHTML,/private order data/,'switching account hides private UI before checking permissions');
  identity.auth.currentUser=null;await authCallback(null);permissionResolve('ok');await oldPermission;assert.equal(mounted,0);
  const pendingImages=new Map(),normalized=[];
  const input={addEventListener(){}},field={classList:{add(){}},querySelector:selector=>selector==='#p-image-file'?input:{style:{}},innerHTML:''};
  const original={dataset:{},value:'',isConnected:true,closest:()=>field},formNode={dataset:{variantEnhanced:'1'},isConnected:true};
  const media=vm.createContext({activeEditId:'A',activeField:null,activeFormToken:'',mediaState:[],MAX_IMAGES:12,
    document:{querySelector:selector=>selector==='#p-image'?original:formNode},
    loadProduct:(_db,id)=>new Promise(resolve=>pendingImages.set(id,resolve)),
    normalizeMedia:product=>{normalized.push(product.name);return[{url:product.name}]},esc:value=>value,renderGalleryCards(){} });
  vm.runInContext(part('admin-media.js','async function enhanceImageField(','\ntry {'),media);
  const imageA=media.enhanceImageField({});media.activeEditId='B';const imageB=media.enhanceImageField({});
  assert.ok(pendingImages.has('B'),'switching product starts the new image read');
  pendingImages.get('B')({name:'B-image'});await imageB;pendingImages.get('A')({name:'A-image'});await imageA;
  assert.deepEqual(normalized,['B-image'],'late product A image cannot replace product B');

  const products = {
    p: { active: true, name: '商品', stock: 10, variants: [{ id: 'v', name: '一般', stock: 10, priceTWD: 100 }] },
    gift: { active: true, name: '贈品', stock: 10, variants: [{ id: 'g', name: '一般', stock: 10, priceTWD: 40 }] },
    legacy: { active: true, name: '舊商品', stock: 10, price: 75 },
  };
  let order, settings = {}, updates = [];
  const inventory = vm.createContext({ console, Map, Set, JSON, Promise, bundleParts: pricing.bundleParts,
    int: n => Math.max(0, Math.round(Number(n) || 0)),
    doc: (_db, col, id) => ({ col, id }), serverTimestamp: () => 1,
    runTransaction: async (_db, callback) => callback({
      get: async ref => snap(ref.col === 'shopOrders' ? order : ref.col === 'shopSettings' ? settings : products[ref.id], ref.id),
      update: (ref, data) => updates.push({ ref, data }),
    }),
  });
  vm.runInContext(part('admin-order-variants.js', 'function normalizeVariants(', 'async function audit(') + part('admin-order-variants.js', 'async function confirmVariantOrder(', 'function polishOrderUi('), inventory);
  order = { status: 'pending', items: [{ productId: 'legacy', variantId: 'default', quantity: 2, unitPrice: 75, region: 'TW' }], shippingFee: 0 };
  await inventory.confirmVariantOrder({}, 'old');
  assert.equal(updates.at(-1).data.total, 150, 'legacy default variant remains confirmable');
  const group = { minQty: 1, items: [{ productId: 'p', variantId: 'v' }] };
  settings = { promotions: [{ id: 'gift-promo', active: true, promotionType: 'gift', groups: [group, group], gift: { productId: 'gift', variantId: 'g', quantity: 1 } }] };
  const giftSummary = { subtotalBeforePromotions: 200, discountTotal: 0, adjustments: [], gifts: [{ promotionId: 'gift-promo', productId: 'gift', variantId: 'g', quantity: 1 }] };
  order = { status: 'pending', shippingFee: 60, subtotal: 200, total: 260, items: [
    { productId: 'p', variantId: 'v', region: 'TW', quantity: 2, unitPrice: 100, promotionSummary: giftSummary },
    { productId: 'gift', variantId: 'g', region: 'TW', quantity: 1, unitPrice: 0, isGift: true, promotionId: 'gift-promo' },
  ] };
  updates = [];
  await inventory.confirmVariantOrder({}, 'gift-order');
  let confirmed = updates.at(-1).data;
  assert.equal(confirmed.total, 260, 'a gift cannot become a paid item when confirmed');
  assert.equal(confirmed.items[1].unitPrice, 0);
  assert.equal(confirmed.items[1].isGift, true);
  assert.deepEqual(confirmed.items[0].promotionSummary, giftSummary);
  assert.equal(updates.find(row => row.ref.id === 'gift').data.stock, 9, 'zero-price gifts still consume stock');
  settings.promotions = [{ id: 'bundle', active: true, promotionType: 'bundle_price', groups: [group, group], discount: { bundlePriceTWD: 150 } }];
  order = { status: 'pending', shippingFee: 60, subtotal: 150, total: 210, items: [
    { productId: 'p', variantId: 'v', region: 'TW', quantity: 2, unitPrice: 100,
      promotionSummary: { subtotalBeforePromotions: 200, discountTotal: 50, adjustments: [{ id: 'bundle', type: 'bundle_price', setCount: 1, amount: 50, regularTotal: 200 }], gifts: [] } },
  ] };
  updates = [];
  await inventory.confirmVariantOrder({}, 'bundle-order');
  assert.equal(updates.at(-1).data.total, 210, 'confirmed bundle price includes the promotion');
  order.items[0].promotionSummary.discountTotal = 199;
  updates = [];
  await assert.rejects(inventory.confirmVariantOrder({}, 'tampered'), /促銷內容已變更/);
  assert.equal(updates.length, 0, 'invalid promotion cannot update stock');
  order.items[0].promotionSummary.discountTotal = 50;
  settings.promotions[0].active = false;
  await assert.rejects(inventory.confirmVariantOrder({}, 'expired'), /促銷內容已變更/);

  // 組合：接單時扣組合裡的單品（含贈送的試用瓶），組合本身不扣；取消時照訂單記錄加回。
  settings = {};
  Object.assign(products, {
    toner: { active: true, name: '穩膚水', variants: [{ id: 't', name: '正裝', stock: 5, priceTWD: 1380 }] },
    trial: { active: true, name: 'C粉', variants: [{ id: 'full', name: '正裝', stock: 9, priceTWD: 1380 }, { id: 'tr', name: '試用瓶', stock: 1, priceTWD: 380 }] },
    set: { active: true, name: '5 分鐘出門系列', variants: [{ id: 's', name: '組合', stock: 20, priceTWD: 2880 }],
      store: { bundle: true, components: { s: [{ productId: 'toner', variantId: 't', qty: 1 }, { productId: 'trial', variantId: 'tr', qty: 1 }] } } },
  });
  order = { status: 'pending', shippingFee: 0, items: [{ productId: 'set', variantId: 's', region: 'TW', quantity: 1, unitPrice: 2880 }] };
  updates = [];
  await inventory.confirmVariantOrder({}, 'set-order');
  const wrote = id => updates.find(row => row.ref.id === id)?.data;
  assert.equal(wrote('toner').variants[0].stock, 4, 'a bundle deducts its full-size component');
  assert.equal(wrote('trial').variants[1].stock, 0, 'a bundle deducts its free sample');
  assert.equal(wrote('set').variants[0].stock, 20, 'the bundle itself keeps its own stock field');
  const setItem = updates.at(-1).data.items[0];
  assert.deepEqual(setItem.components.map(c => [c.productId, c.variantId, c.qty]), [['toner', 't', 1], ['trial', 'tr', 1]], 'order records what was deducted');
  order = { status: 'pending', shippingFee: 0, items: [{ productId: 'set', variantId: 's', region: 'TW', quantity: 2, unitPrice: 2880 }] };
  updates = [];
  await assert.rejects(inventory.confirmVariantOrder({}, 'set-short'), /C粉｜試用瓶.*庫存不足/, 'a missing sample blocks the bundle');
  assert.equal(updates.length, 0);
  order = { status: 'confirmed', inventoryCommitted: true, items: [{ ...setItem, quantity: 1 }] };
  products.set.store.components.s = [{ productId: 'trial', variantId: 'full', qty: 1 }];
  updates = [];
  await inventory.cancelVariantOrder({}, 'set-cancel', '測試');
  assert.equal(wrote('toner').variants[0].stock, 6, 'cancel restores the recorded components');
  assert.equal(wrote('trial').variants[1].stock, 2);
  assert.equal(wrote('trial').variants[0].stock, 9, 'a later bundle edit does not change what cancel restores');
  assert.equal(wrote('set'), undefined, 'cancel does not touch the bundle stock');
  assert.equal(pricing.partsStock([{ productId: 'toner', variantId: 't', qty: 1 }, { productId: 'trial', variantId: 'tr', qty: 2 }], (p, v) => ({ 'toner::t': 5, 'trial::tr': 7 })[`${p}::${v}`]), 3, 'sellable sets = smallest component stock / qty');

  const transitions = vm.createContext({ doc: (_d, col, id) => ({ col, id }), db: {}, serverTimestamp: () => 1,
    runTransaction: async (_d, callback) => callback({ get: async () => snap({ status: 'completed' }), update() { throw Error('must not write'); } }) });
  vm.runInContext(part('admin.js', 'async function transitionOrder(', 'async function confirmOrder('), transitions);
  await assert.rejects(transitions.transitionOrder('o', 'packing', ['confirmed']), /狀態已變更/);

  let exported;
  const csv = vm.createContext({ filteredOrderCache: [], orders: [{ orderNo: 'private-unmatched' }], formatDate() {}, STATUS: {},
    Blob: class { constructor(parts) { exported = parts.join(''); } }, URL: { createObjectURL() { return 'blob:test'; }, revokeObjectURL() {} },
    document: { createElement() { return { click() {} }; } }, Date });
  vm.runInContext(part('admin.js', 'function exportOrders(', 'function renderMessages('), csv);
  csv.exportOrders();
  assert.ok(!exported.includes('private-unmatched'), 'zero-result filter must export no orders');
}

(async () => {
  await unitTests();
  console.log('PASS: 77select series, storefront markup, pricing and gift points (bundles 0), admin account isolation, image races, bundle inventory, order transitions and CSV export.');
})().catch(error => { console.error(error); process.exitCode = 1; });
