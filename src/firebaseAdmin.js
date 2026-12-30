// Admin ke liye Firebase SDK — ye bhari code sirf admin pages khulne par
// load hota hai, customer ko kabhi download nahi karna parta (30 Dec 2026).
import { initializeApp } from "firebase/app";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCQ0p5FVhr7CNFnqryCrOm9W-vdToQiXPM",
  authDomain: "my-shop-5e7e0.firebaseapp.com",
  projectId: "my-shop-5e7e0",
  storageBucket: "my-shop-5e7e0.firebasestorage.app",
  messagingSenderId: "675862469080",
  appId: "1:675862469080:web:48f9e1334a691448843aad",
  measurementId: "G-PDVCWCWVDS",
};
const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
export const auth = getAuth(app);
