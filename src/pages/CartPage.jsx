import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db, loadSavedCustomer, saveCustomer, isValidPhone, cardImage } from "../firebase";
import Header from "../components/Header";
import { useCart } from "../context/CartContext";
import { trackTikTokEvent } from "../tiktokPixel";

// Delivery charges — FILHAL FREE hain (Ayyaz ki hidayat, 2026-11-03).
// Kabhi charges lagane hon to sirf yahan 250 kar dein.
const SHIPPING = 0;
// Is amount ya zyada ke order par delivery FREE hai
const FREE_LIMIT = 3000;
// Expected delivery date (aaj se 4 din baad)
const expectedDate = () =>
  new Date(Date.now() + 4 * 24 * 3600 * 1000).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

// Price ko Rs.1,000.00 wale format mein dikhane ke liye

// Product ke naam ko URL ke qabil banana (e.g. "Slogan Print T-Shirt" -> "slogan-print-t-shirt")
const slugify = (t) =>
  (t || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Kisi bhi product ka saaf URL: /product/<category>/<product-name>
const productPath = (p) => `/product/${slugify(p.category || "products")}/${slugify(p.name)}`;

const fmt = (n) => "Rs " + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

export default function CartPage() {
  const nav = useNavigate();
  const { cart, removeFromCart, updateQty, clearCart, subtotal, totalItems } = useCart();
  // Wapas aane wale customer ki details pehle se bhari milti hain — bas Complete Order dabana hai
  const [form, setForm] = useState(() => loadSavedCustomer() || { name: "", phone: "", address: "", city: "" });
  const [formError, setFormError] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  // Ghalat number par foran laal warning — likhte waqt hi (ProductDetail popup jaisa)
  const phoneClean = form.phone.replace(/[\s-]/g, "");
  const phoneInvalid = phoneClean.length > 0 && !isValidPhone(form.phone) &&
    (phoneTouched || phoneClean.length >= 11 ||
     (phoneClean.length >= 2 && !phoneClean.startsWith("03") && !phoneClean.startsWith("+92") && !phoneClean.startsWith("92")));
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  // Order lagte hi page sab se upar le jao — warna customer wahi neeche (footer ke paas) atka rehta hai
  // aur "Order Confirmed" wala hissa use nazar hi nahi ata
  useEffect(() => {
    if (placedOrder) window.scrollTo(0, 0);
  }, [placedOrder]);

  // TikTok Pixel: customer order page par aya — InitiateCheckout
  useEffect(() => {
    if (cart.length > 0) {
      trackTikTokEvent("InitiateCheckout", {
        content_id: String(cart[0].id || cart[0].name),
        content_type: "product",
        contents: cart.map(i => ({
          content_id: String(i.id || i.name),
          content_type: "product",
          content_name: i.name,
        })),
        value: subtotal,
        currency: "PKR",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shippingFee = cart.length === 0 ? 0 : subtotal >= FREE_LIMIT ? 0 : SHIPPING;
  const total = subtotal + shippingFee;

  const placeOrder = async () => {
    // Guard: order save ho raha ho to dobara click par naya order nahi banna chahiye
    if (placing) return;
    if (cart.length === 0) return;
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim() || !form.city.trim()) {
      setFormError("Please fill in all the details — name, phone, address and city.");
      document.getElementById("delivery-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!isValidPhone(form.phone)) {
      setPhoneTouched(true);
      setFormError("Please enter a correct mobile number (e.g. 03001234567) — we call this number to confirm your order.");
      document.getElementById("delivery-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setFormError("");
    setPlacing(true);
    try {
    const orderItems = cart.map(i => ({ name: i.name, qty: i.qty, price: i.price }));
    // ORDER SPEED FIX (2026-12-10): pehle yahan "await" tha — customer ko
    // server ke jawab tak seconds wait karna parta tha. Ab order pehle
    // customer ke browser me save hota hai (persistent cache, firebase.js)
    // aur background me server par chala jata hai, is liye confirmation
    // FORAN dikhate hain. Net slow ho ya tab band ho jaye, order phir bhi
    // pohanch jata hai.
    addDoc(collection(db, "orders"), {
      customerName: form.name,
      phone: form.phone,
      address: form.address + ", " + form.city,
      city: form.city,
      items: orderItems,
      shipping: shippingFee,
      total,
      status: "pending",
      createdAt: serverTimestamp(),
    }).catch(err => console.error("Order sync error:", err));
    // Details yaad kar lo — agli dafa is customer ko form nahi bharna pare ga
    saveCustomer(form);
    // TikTok Pixel: order ho gaya — TikTok ko khabar (ad ka result yahi hai)
    const orderParams = {
      content_id: String(cart[0]?.id || cart[0]?.name || ""),
      content_type: "product",
      contents: cart.map(i => ({
        content_id: String(i.id || i.name),
        content_type: "product",
        content_name: i.name,
      })),
      value: total,
      currency: "PKR",
    };
    // COD store: order placed ≠ payment received, so only PlaceAnOrder fires.
    trackTikTokEvent("PlaceAnOrder", orderParams);
    // Confirmation ke liye order ki copy rakho, phir cart khali kar do
    setPlacedOrder({ name: form.name, phone: form.phone, items: orderItems, shipping: shippingFee, total });
    clearCart();
    } catch (err) {
      console.error("Order error:", err);
      setPlacing(false);
      setFormError("Sorry, your order could not be placed. Please check your internet and try again, or order on WhatsApp.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <Header showBack />

      {placedOrder ? (
        /* ===== Order Confirmed ===== */
        <div className="max-w-xl mx-auto px-4 py-6 md:py-14">
          <div className="bg-white rounded-3xl shadow-xl border border-violet-100 p-6 md:p-8 text-center">
            <div className="w-14 h-14 md:w-20 md:h-20 mx-auto mb-3 md:mb-5 bg-green-500 rounded-full flex items-center justify-center shadow-lg shadow-green-500/30 ring-8 ring-green-100">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl md:text-3xl font-extrabold text-gray-900 mb-2">Order Confirmed!</h2>
            <p className="text-gray-500 mb-4">
              Thank you, {placedOrder.name}. Your order has been placed successfully. We will contact you shortly on {placedOrder.phone} to confirm your delivery.
            </p>
            <p className="inline-block bg-green-50 border border-green-200 text-green-800 text-sm font-semibold rounded-full px-4 py-1.5 mb-6">
              🚚 Expected delivery by {expectedDate()}
            </p>

            <div className="bg-violet-50 border border-violet-100 rounded-2xl p-4 mb-6 text-sm space-y-1.5 text-left">
              {placedOrder.items.map((i, idx) => (
                <div key={idx} className="flex justify-between">
                  <span className="text-gray-700">{i.name} × {i.qty}</span>
                  <span className="text-gray-900">{fmt(i.price * i.qty)}</span>
                </div>
              ))}
              <div className="flex justify-between">
                <span className="text-gray-700">Shipping</span>
                <span className={placedOrder.shipping === 0 ? "font-bold text-green-600" : "text-gray-900"}>{placedOrder.shipping === 0 ? "FREE" : fmt(placedOrder.shipping)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-base border-t border-violet-200 mt-1 pt-2.5">
                <span className="text-violet-950">Total (Cash on Delivery)</span>
                <span className="text-violet-900">{fmt(placedOrder.total)}</span>
              </div>
            </div>

            <button
              onClick={() => nav("/")}
              className="w-full bg-gradient-to-r from-violet-900 to-violet-700 text-white py-3.5 rounded-full font-bold hover:from-violet-800 hover:to-violet-600 transition shadow-lg shadow-violet-900/25"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      ) : cart.length === 0 ? (
        /* ===== Empty Cart ===== */
        <div className="max-w-xl mx-auto px-4 py-10 md:py-20 text-center">
          <div className="w-14 h-14 md:w-20 md:h-20 mx-auto mb-3 md:mb-5 bg-violet-100 rounded-full flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-violet-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 mb-2">Your cart is empty</h2>
          <p className="text-gray-500 mb-6">Add some products and they will show up here.</p>
          <Link to="/" className="inline-block bg-gradient-to-r from-violet-900 to-violet-700 text-white px-8 py-3 rounded-full font-bold hover:from-violet-800 hover:to-violet-600 transition shadow-lg shadow-violet-900/25">
            Continue Shopping
          </Link>
        </div>
      ) : (
        /* ===== Cart Page — SHORT: sirf order details + price, customer confuse na ho ===== */
        <div className="max-w-xl mx-auto px-4 pt-5 pb-28 lg:pb-10">
          <h1 className="text-xl font-extrabold text-gray-900 mb-4">Complete Your Order</h1>

          {/* Items — aik chhoti si line har product ki */}
          <div className="bg-white rounded-2xl border-2 border-gray-200 shadow-sm px-4 py-3 mb-4 divide-y divide-gray-100">
            {cart.map(i => (
              <div key={i.id} className="flex items-center gap-3 py-2">
                <img src={cardImage(i.image, 300)} alt={i.name} loading="lazy" decoding="async" className="w-12 h-12 object-cover rounded-xl border border-gray-100 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-900 text-sm leading-snug line-clamp-1">{i.name}</p>
                  <div className="inline-flex items-center border border-violet-200 rounded-full mt-1">
                    <button onClick={() => updateQty(i.id, i.qty - 1)} className="px-2.5 py-0.5 font-bold text-violet-900">−</button>
                    <span className="w-6 text-center text-xs font-bold">{i.qty}</span>
                    <button onClick={() => updateQty(i.id, i.qty + 1)} className="px-2.5 py-0.5 font-bold text-violet-900">+</button>
                  </div>
                </div>
                <p className="font-extrabold text-violet-900 text-sm shrink-0">{fmt(i.price * i.qty)}</p>
                <button onClick={() => removeFromCart(i.id)} className="shrink-0 text-red-400 hover:text-red-600" title="Remove item">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            ))}
          </div>

          {/* Order details form */}
          <div id="delivery-form" className="bg-white rounded-2xl border-2 border-gray-200 shadow-sm p-4 mb-4">
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">Full Name <span className="text-red-500">*</span></label>
                <input placeholder="Full Name" autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full border border-gray-300 bg-white rounded-xl p-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-600 placeholder:text-gray-400" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">Contact Number <span className="text-red-500">*</span></label>
                <input placeholder="03001234567" type="tel" inputMode="tel" autoComplete="tel" maxLength={13} aria-invalid={phoneInvalid} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} onBlur={() => setPhoneTouched(true)} className={`w-full border bg-white rounded-xl p-3 shadow-sm focus:outline-none focus:ring-2 placeholder:text-gray-400 ${phoneInvalid ? "border-red-500 focus:ring-red-500" : "border-gray-300 focus:ring-violet-600"}`} />
                {phoneInvalid && (
                  <p className="text-red-600 text-xs font-semibold mt-1">Please enter a correct mobile number — 11 digits starting with 03 (e.g. 03001234567).</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">Complete Address <span className="text-red-500">*</span></label>
                <input placeholder="Address" autoComplete="street-address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full border border-gray-300 bg-white rounded-xl p-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-600 placeholder:text-gray-400" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">City <span className="text-red-500">*</span></label>
                <input placeholder="City" autoComplete="address-level2" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} className="w-full border border-gray-300 bg-white rounded-xl p-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-600 placeholder:text-gray-400" />
              </div>
            </div>
            {formError && (
              <p className="text-red-600 text-sm font-semibold bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-3">{formError}</p>
            )}
          </div>

          {/* Price */}
          <div className="bg-white rounded-2xl border-2 border-gray-200 shadow-sm px-4 py-3 mb-4 text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gray-700">Subtotal</span>
              <span className="text-gray-900">{fmt(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-700">Delivery</span>
              <span className={shippingFee === 0 ? "font-bold text-green-600" : "text-gray-900"}>{shippingFee === 0 ? "FREE" : fmt(shippingFee)}</span>
            </div>
            <div className="flex justify-between font-extrabold text-base border-t border-gray-100 pt-2">
              <span className="text-violet-950">Total (Cash on Delivery)</span>
              <span className="text-violet-900">{fmt(total)}</span>
            </div>
            <p className="text-xs text-gray-500 pt-1">🚚 Expected delivery by {expectedDate()} (2–5 days)</p>
          </div>

          <button
            onClick={placeOrder}
            disabled={placing}
            className="hidden lg:block w-full bg-gradient-to-r from-violet-900 to-violet-700 text-white py-3.5 rounded-full font-extrabold uppercase tracking-wide shadow-lg shadow-violet-900/25 disabled:opacity-60"
          >
            {placing ? "Placing Order..." : `Complete Order - ${fmt(total)}`}
          </button>

          {/* Mobile sticky order bar — button hamesha ungli ke neeche */}
          <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 backdrop-blur border-t border-gray-200 shadow-[0_-4px_24px_rgba(0,0,0,0.10)] px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <p className="text-[11px] text-gray-500 leading-tight">Total</p>
                <p className="font-extrabold text-violet-900 leading-tight">{fmt(total)}</p>
              </div>
              <button
                onClick={placeOrder}
                disabled={placing}
                className="flex-1 bg-gradient-to-r from-violet-900 to-violet-700 text-white py-3 rounded-full font-extrabold uppercase text-sm tracking-wide shadow-lg shadow-violet-900/25 disabled:opacity-60"
              >
                {placing ? "Placing..." : "Complete Order"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
