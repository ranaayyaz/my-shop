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

// ---------- Products Cache (SPEED) ----------
// Pehle har page poori products list Firestore se dobara download karta tha —
// is liye site dair se khulti thi. Ab pehli dafa list lao, phir 5 minute tak
// memory + sessionStorage se do: page badlo ya wapas ao, products foran nazar aate hain.
let productsCache = null;
let productsCacheTime = 0;
const PRODUCTS_TTL = 5 * 60 * 1000; // 5 minute

// Jab admin product add/edit/delete kare to cache foran saaf kar do —
// warna home page 5 minute tak purani price/sale dikhata rehta hai
// (2026-12-10: Knee Warmer ki sale edit me ON thi, home par nazar nahi ayi)
export function clearProductsCache() {
  productsCache = null;
  productsCacheTime = 0;
  try {
    sessionStorage.removeItem("aura_products");
  } catch (e) { /* ignore */ }
}

export async function getProductsCached(force = false) {
  const now = Date.now();
  if (!force && productsCache && now - productsCacheTime < PRODUCTS_TTL) {
    return productsCache;
  }
  if (!force) {
    try {
      const raw = sessionStorage.getItem("aura_products");
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.list) && now - saved.time < PRODUCTS_TTL) {
          productsCache = saved.list;
          productsCacheTime = saved.time;
          return productsCache;
        }
      }
    } catch (e) { /* sessionStorage band ho to ignore kar do */ }
  }
  // getDocsFromServer: hamesha server se fresh list lao — persistent cache
  // kabhi purani products list na de de (nayi product foran nazar aani chahiye)
  const snap = await getDocsFromServer(collection(db, "products"));
  const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  productsCache = list;
  productsCacheTime = Date.now();
  try {
    sessionStorage.setItem("aura_products", JSON.stringify({ time: productsCacheTime, list }));
  } catch (e) { /* ignore */ }
  return list;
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
    if (data && data.name && data.phone) return data;
  } catch (e) { /* ignore */ }
  return null;
}

export function saveCustomer(details) {
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(details));
  } catch (e) { /* ignore */ }
}

// Phone number ki saada checking — ghalat number par order nahi rukta tha,
// ab customer ko wahi par naram si warning mil jati hai
export function cleanPhone(p) {
  return (p || "").replace(/[\s-]/g, "");
}
export function isValidPhone(p) {
  const digits = cleanPhone(p).replace(/^\+/, "");
  return /^(\d{11}|92\d{10})$/.test(digits);
}
