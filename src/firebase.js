// SPEED (30 Dec 2026): Customer pages par Firebase ka bhari SDK (654KB)
// load NAHI hota. Products/orders seedha halki REST request se ate/jate hain.
// Admin pages ke liye SDK alag file firebaseAdmin.js me hai, sirf admin khulta
// hai to load hota hai. Customer ka mobile data aur time dono bachte hain.
const PROJECT = "my-shop-5e7e0";
const API_KEY = "AIzaSyCQ0p5FVhr7CNFnqryCrOm9W-vdToQiXPM";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

// Firestore REST ka field format <-> aam JS value
function decodeValue(v) {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) {
    const d = new Date(v.timestampValue);
    return { seconds: Math.floor(d.getTime() / 1000), toDate: () => d };
  }
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  if ("mapValue" in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
function decodeFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = decodeValue(v);
  return out;
}
function encodeValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  const fields = {};
  for (const [k, val] of Object.entries(v)) fields[k] = encodeValue(val);
  return { mapValue: { fields } };
}

// Order/message bhejna: pehle mobile me save (queue), phir background me
// server par. Net band ho ya tab band ho jaye to agli dafa site khulne par
// khud bhej diya jata hai — order gum nahi hota.
const QUEUE_KEY = "aura_pending_docs";
function readQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch (e) { return []; }
}
function writeQueue(q) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch (e) { /* ignore */ }
}
async function sendDoc(item) {
  const fields = {};
  for (const [k, v] of Object.entries(item.data)) fields[k] = encodeValue(v);
  const res = await fetch(`${BASE}/${item.collection}?key=${API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
    keepalive: true,
  });
  if (!res.ok) throw new Error("Firestore " + res.status);
}
let flushing = false;
export async function flushPendingDocs() {
  if (flushing) return;
  flushing = true;
  try {
    let q = readQueue();
    while (q.length) {
      await sendDoc(q[0]);
      q = q.slice(1);
      writeQueue(q);
    }
  } catch (e) { /* net slow hai, queue me rehne do, agli dafa phir try hoga */ }
  flushing = false;
}
export function addDocument(collectionName, data) {
  const item = { collection: collectionName, data: { ...data, createdAt: new Date().toISOString() } };
  // createdAt ko timestamp banana hai, string nahi — encode se pehle Date me badlo
  item.data.createdAt = new Date();
  const q = readQueue();
  // Date JSON me string ban jata hai; queue se wapas ate waqt pehchan ke liye nishan
  q.push({ collection: collectionName, data: { ...data, createdAt: { __ts: new Date().toISOString() } } });
  writeQueue(q);
  return flushPendingDocs();
}
// Queue wala __ts nishan asal timestamp me badalna (sendDoc se pehle)
const _sendDoc = sendDoc;
sendDoc = async function (item) {
  const data = { ...item.data };
  if (data.createdAt && data.createdAt.__ts) data.createdAt = new Date(data.createdAt.__ts);
  return _sendDoc({ ...item, data });
};
if (typeof window !== "undefined") {
  window.addEventListener("online", flushPendingDocs);
  setTimeout(flushPendingDocs, 3000);
}

// ---------- Products Cache (SPEED + FORAN UPDATE) ----------
let productsCache = null;
let productsCacheTime = 0;
let refreshing = null;
const REFRESH_GAP = 15 * 1000;
const productListeners = new Set();
export function onProductsUpdated(cb) {
  productListeners.add(cb);
  return () => productListeners.delete(cb);
}
export function clearProductsCache() {
  productsCache = null;
  productsCacheTime = 0;
  try { localStorage.removeItem("aura_products"); sessionStorage.removeItem("aura_products"); } catch (e) { /* ignore */ }
}
function saveProductsCache(list) {
  productsCache = list;
  productsCacheTime = Date.now();
  try { localStorage.setItem("aura_products", JSON.stringify({ time: productsCacheTime, list })); } catch (e) { /* ignore */ }
}
async function fetchFreshProducts() {
  const res = await fetch(`${BASE}/products?pageSize=300&key=${API_KEY}`);
  if (!res.ok) throw new Error("Firestore " + res.status);
  const json = await res.json();
  const list = (json.documents || []).map(d => ({ id: d.name.split("/").pop(), ...decodeFields(d.fields) }));
  saveProductsCache(list);
  productListeners.forEach(cb => { try { cb(list); } catch (e) { /* ignore */ } });
  return list;
}
function refreshInBackground() {
  if (refreshing) return;
  if (Date.now() - productsCacheTime < REFRESH_GAP) return;
  refreshing = fetchFreshProducts().catch(() => {}).finally(() => { refreshing = null; });
}
export async function getProductsCached(force = false) {
  if (force) return fetchFreshProducts();
  if (productsCache) { refreshInBackground(); return productsCache; }
  try {
    const raw = localStorage.getItem("aura_products") || sessionStorage.getItem("aura_products");
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && Array.isArray(saved.list) && saved.list.length) {
        productsCache = saved.list;
        productsCacheTime = saved.time || 0;
        refreshInBackground();
        return productsCache;
      }
    }
  } catch (e) { /* ignore */ }
  return fetchFreshProducts();
}

// Recent orders (social proof popup) — halki REST query, SDK nahi
export async function getRecentOrders() {
  const res = await fetch(`${BASE}:runQuery?key=${API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: "orders" }],
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
      limit: 30,
    } }),
  });
  if (!res.ok) throw new Error("Firestore " + res.status);
  const rows = await res.json();
  return rows.filter(r => r.document).map(r => decodeFields(r.document.fields));
}

// ---------- Card Image Chhota Karna (SPEED) ----------
// Product photo Cloudinary par 1000px ki saved hai. Card chhota hota hai —
// wahan 600px ki photo hi bhejo, mobile data aur time dono bachte hain,
// photo ki quality me koi farq nazar nahi aata.
export function cardImage(url, w = 600) {
  if (!url || !url.includes("res.cloudinary.com")) return url;
  return url.replace("/image/upload/f_auto,q_auto,w_1000,c_limit/", `/image/upload/f_auto,q_auto,w_${w},c_limit/`);
}

// ---------- Customer Details Yaad Rakhna (EASY CHECKOUT) ----------
// Jo customer aik dafa order kar le, us ki details browser me save kar do —
// agli dafa form pehle se bhara mile ga, bas "Complete Order" dabana hai.
const CUSTOMER_KEY = "aura_customer";

export function loadSavedCustomer() {
  try {
    const raw = localStorage.getItem(CUSTOMER_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data && (data.name || data.phone || data.address || data.city)) {
      // Jo field save na ho wo khali mile — form ke inputs kabhi undefined na hon
      return { name: "", phone: "", address: "", city: "", ...data };
    }
  } catch (e) { /* ignore */ }
  return null;
}

export function saveCustomer(details) {
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(details));
  } catch (e) { /* ignore */ }
}

// Phone number ki checking — sirf Pakistani mobile: 03xx se shuru, kul 11 digit
// (masalan 03001234567). +92 wala andaaz (923001234567) bhi theek mana jata hai.
// Ghalat number par form mein foran laal warning aati hai aur order ruk jata hai.
export function cleanPhone(p) {
  return (p || "").replace(/[\s-]/g, "");
}
export function isValidPhone(p) {
  const digits = cleanPhone(p).replace(/^\+/, "");
  return /^(03\d{9}|923\d{9})$/.test(digits);
}
