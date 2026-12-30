import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  getDocsFromServer,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyCQ0p5FVhr7CNFnqryCrOm9W-vdToQiXPM",
    authDomain: "my-shop-5e7e0.firebaseapp.com",
    projectId: "my-shop-5e7e0",
    storageBucket: "my-shop-5e7e0.firebasestorage.app",
    messagingSenderId: "675862469080",
    appId: "1:675862469080:web:48f9e1334a691448843aad",
    measurementId: "G-PDVCWCWVDS"
};

const app = initializeApp(firebaseConfig);

// Ye 2 lines sab se zaroori hain jahan hum db aur auth export kar rahe hain
//
// PERSISTENT CACHE (ORDER SPEED FIX, 2026-12-10):
// Pehle order ka button dabane par customer ko server ke jawab ka wait karna
// parta tha — slow net par kai seconds lag jate thay. Ab order pehle customer
// ke browser me save ho jata hai aur background me khud server par chala jata
// hai, is liye "Order Confirmed" foran nazar aata hai. Tab band ho jaye tab
// bhi order gum nahi hota — agli dafa site khulne par sync ho jata hai.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
export const auth = getAuth(app);

// NOTE: Firebase Storage hata diya hai — photos Cloudinary par hain, storage ka code
// har customer ke liye fazool load hota tha (site slow hoti thi).

// ---------- Products Cache (SPEED + FORAN UPDATE) ----------
// Page foran khulne ke liye products pehle cache se dikhate hain, lekin
// peeche (background me) server se fresh list la kar screen khud update
// kar dete hain. Is se site tez bhi rehti hai aur admin ki price/sale
// wali tabdeeli ~1 second me nazar aa jati hai — 5 minute wala wait khatam
// (2026-12-10: Ayyaz ki shikayat ke update bohat late hota hai).
let productsCache = null;
let productsCacheTime = 0;
let refreshing = null;
const REFRESH_GAP = 15 * 1000; // background refresh zyada se zyada har 15 second me
const productListeners = new Set();

// Pages is se fresh list milte hi apni screen update kar lete hain
export function onProductsUpdated(cb) {
  productListeners.add(cb);
  return () => productListeners.delete(cb);
}

// Jab admin product add/edit/delete kare to cache foran saaf kar do —
// agli dafa list seedha server se fresh ayegi
export function clearProductsCache() {
  productsCache = null;
  productsCacheTime = 0;
  try {
    localStorage.removeItem("aura_products"); sessionStorage.removeItem("aura_products");
  } catch (e) { /* ignore */ }
}

function saveProductsCache(list) {
  productsCache = list;
  productsCacheTime = Date.now();
  try {
    localStorage.setItem("aura_products", JSON.stringify({ time: productsCacheTime, list }));
  } catch (e) { /* ignore */ }
}

async function fetchFreshProducts() {
  // getDocsFromServer: hamesha server se fresh list — persistent cache
  // kabhi purani products list na de de
  const snap = await getDocsFromServer(collection(db, "products"));
  const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  saveProductsCache(list);
  productListeners.forEach(cb => { try { cb(list); } catch (e) { /* ignore */ } });
  return list;
}

function refreshInBackground() {
  if (refreshing) return;
  if (Date.now() - productsCacheTime < REFRESH_GAP) return;
  refreshing = fetchFreshProducts()
    .catch(() => { /* net slow ho to purani list hi chalti rahe gi */ })
    .finally(() => { refreshing = null; });
}

export async function getProductsCached(force = false) {
  if (force) return fetchFreshProducts();
  if (productsCache) {
    refreshInBackground();
    return productsCache;
  }
  // Pichli dafa ki list foran de do (page foran khule), peeche se fresh
  // list la kar screen khud update ho jayegi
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
  } catch (e) { /* sessionStorage band ho to ignore kar do */ }
  return fetchFreshProducts();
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
