import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect, useState, lazy, Suspense } from "react";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";
import { CartProvider } from "./context/CartContext";
import { initTikTokPixel, trackTikTokPageView } from "./tiktokPixel";

// TikTok Pixel: har customer page khulne par TikTok ko khabar jati hai
// (admin pages par nahi). Pixel ID set na ho to ye kuch nahi karta.
function TikTokPixelTracker() {
  const location = useLocation();
  useEffect(() => {
    if (location.pathname.startsWith("/admin")) return;
    initTikTokPixel();
    trackTikTokPageView();
  }, [location.pathname]);
  return null;
}

// SPEED: Admin aur baqi secondary pages ab alag chhote hisso (chunks) me load hote hain —
// customer ko sirf Shop / Product / Cart ka code download karna parta hai,
// admin panel ka bhari code us ke mobile par fazool load nahi hota.
// SPEED: har page alag chunk — TikTok se product page par ane wale ko
// Shop/Cart ka code download nahi karna parta, sirf product page khulta hai.
const Shop = lazy(() => import("./pages/Shop"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const CartPage = lazy(() => import("./pages/CartPage"));
const Contact = lazy(() => import("./pages/Contact"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AddProduct = lazy(() => import("./pages/AddProduct"));
const AdminMessages = lazy(() => import("./pages/AdminMessages"));
const PrivacyPolicy = lazy(() => import("./pages/Policies").then(m => ({ default: m.PrivacyPolicy })));
const RefundPolicy = lazy(() => import("./pages/Policies").then(m => ({ default: m.RefundPolicy })));
const ShippingInfo = lazy(() => import("./pages/Policies").then(m => ({ default: m.ShippingInfo })));

// Lazy page load hote waqt ki chhoti si loading screen
function PageLoading() {
  return <div className="min-h-screen flex items-center justify-center font-bold text-xl">Loading...</div>;
}

// Footer sirf customer pages par — admin pages (/admin...) par nahi
function FooterGate() {
  const location = useLocation();
  // Footer admin pages aur cart/order page par nahi — order page saaf, aik hi page,
  // customer confuse na ho, Complete Order button hamesha nazar aye
  if (location.pathname.startsWith("/admin") || location.pathname === "/cart") return null;
  return <Footer />;
}


// Admin pages ki hifazat — sirf yehi pages login ka intezar karte hain.
// Pehle POORI site (customer sameet) Firebase Auth ke jawab tak ruki rehti thi,
// jis se har customer ko khali "Loading..." dikhta tha. Ab store foran khulta hai.
function AdminGuard({ children }) {
  const [user, setUser] = useState(undefined);
  // Firebase Auth ka bhari code sirf admin page khulne par load hota hai
  useEffect(() => {
    let unsub;
    Promise.all([import("firebase/auth"), import("./firebaseAdmin")]).then(([{ onAuthStateChanged }, { auth }]) => {
      unsub = onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
    });
    return () => { if (unsub) unsub(); };
  }, []);
  if (user === undefined) return <PageLoading />;
  if (!user) return <Navigate to="/admin/login" />;
  return children;
}

export default function App() {

  return (
    <BrowserRouter>
      <ScrollToTop />
      <TikTokPixelTracker />
      <CartProvider>
      <Suspense fallback={<PageLoading />}>
      <Routes>
        {/* Customer Store */}
        <Route path="/" element={<Shop />} />
        <Route path="/product/:category/:slug" element={<ProductDetail />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/refund-policy" element={<RefundPolicy />} />
        <Route path="/shipping-info" element={<ShippingInfo />} />

        {/* Admin Login */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* Admin Panel (Protected - sirf login hone par khulega) */}
        <Route
          path="/admin"
          element={<AdminGuard><AdminPanel /></AdminGuard>}
        />
        <Route
          path="/admin/add-product"
          element={<AdminGuard><AddProduct /></AdminGuard>}
        />
        <Route path="/contact" element={<Contact />} />
        <Route path="/admin/messages" element={<AdminGuard><AdminMessages /></AdminGuard>} />
      </Routes>
      </Suspense>

      {/* Footer — customer pages par (admin par nahi) */}
      <FooterGate />
      </CartProvider>
    </BrowserRouter>
  );
}
