import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db, getProductsCached, onProductsUpdated, cardImage, loadSavedCustomer, saveCustomer, isValidPhone } from "../firebase";
import { trackTikTokEvent, productEventParams } from "../tiktokPixel";
import Header from "../components/Header";

// Delivery charges — FILHAL FREE hain (Ayyaz ki hidayat, 2026-11-03).
// Kabhi charges lagane hon to sirf yahan 250 kar dein, baqi sab khud theek ho jayega.
const SHIPPING = 0;
// Is amount ya zyada ke order par delivery FREE hai
const FREE_LIMIT = 3000;
// Expected delivery date (aaj se 4 din baad) — customer ko dikhane ke liye
const expectedDate = () =>
  new Date(Date.now() + 4 * 24 * 3600 * 1000).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

// Price ko Rs.1,000.00 wale format mein dikhane ke liye
const fmt = (n) => "Rs " + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

// Product ke naam ko URL ke qabil banana (e.g. "Slogan Print T-Shirt" -> "slogan-print-t-shirt")
const slugify = (t) =>
  (t || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Kisi bhi product ka saaf URL: /product/<category>/<product-name>
const productPath = (p) => `/product/${slugify(p.category || "products")}/${slugify(p.name)}`;


// Why Choose Us section ke 4 points (footer se upar wala section — isi file ke andar hai)
const WHY_FEATURES = [
  {
    title: "Fast Nationwide Delivery",
    text: "Your order is packed with care and delivered to your doorstep, anywhere in Pakistan.",
    icon: (
      <>
        <path d="M14 17V6a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1" />
        <path d="M14 9h4l3.2 3.2a1 1 0 0 1 .3.7V16a1 1 0 0 1-1 1h-1.5" />
        <path d="M9 17h5" />
        <circle cx="6.5" cy="17.5" r="1.8" />
        <circle cx="16.5" cy="17.5" r="1.8" />
      </>
    ),
  },
  {
    title: "Cash on Delivery",
    text: "No advance payment needed — pay in cash only when your order arrives at your door.",
    icon: (
      <>
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.4" />
        <path d="M6 12h.01M18 12h.01" strokeWidth={3} />
      </>
    ),
  },
  {
    title: "Premium Quality",
    text: "Every product is carefully selected and quality-checked before it is dispatched to you.",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 12.2l2.4 2.4 4.6-5" />
      </>
    ),
  },
  {
    title: "Friendly Support",
    text: "Questions about your order? Reach us anytime — we are available 24/7 on call, email or WhatsApp.",
    icon: (
      <>
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
      </>
    ),
  },
];

export default function ProductDetail() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placing, setPlacing] = useState(false);
  // Wapas aane wale customer ki details pehle se bhari milti hain — bas Order dabana hai
  const [form, setForm] = useState(() => loadSavedCustomer() || { name: "", phone: "", address: "", city: "" });
  const [formError, setFormError] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  // Ghalat number par foran laal warning — likhte waqt hi, order dabane ka wait nahi.
  // Adhoora number likhte waqt warning nahi aati, sirf jab number pura ho kar bhi
  // ghalat ho, 03 se shuru na ho, ya customer field se bahir nikal jaye (blur).
  const phoneClean = form.phone.replace(/[\s-]/g, "");
  const phoneInvalid = phoneClean.length > 0 && !isValidPhone(form.phone) &&
    (phoneTouched || phoneClean.length >= 11 ||
     (phoneClean.length >= 2 && !phoneClean.startsWith("03") && !phoneClean.startsWith("+92") && !phoneClean.startsWith("92")));
  const [related, setRelated] = useState([]);
  // Offer countdown — aaj raat 12 baje (midnight) tak, har second update
  const [offerLeft, setOfferLeft] = useState("");
  useEffect(() => {
    const tick = () => {
      const end = new Date(); end.setHours(23, 59, 59, 999);
      let diff = Math.max(0, Math.floor((end - Date.now()) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, "0");
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
      const sec = String(diff % 60).padStart(2, "0");
      setOfferLeft(`${h}:${m}:${sec}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setLoading(true);
    setQty(1);
    setShowForm(false);
    setOrderPlaced(false);
    // URL wale naam (slug) se product dhundo — link ab /product/<category>/<name> hai
    // SPEED: list pehle cache se foran aati hai, phir peeche se fresh list
    // aa kar price/sale khud update ho jata hai
    const applyList = (list) => {
      const norm = list.map(data => {
        let price = Number(data.price);
        let oldPrice = data.oldPrice ? Number(data.oldPrice) : null;
        if (oldPrice && oldPrice < price) { const t = price; price = oldPrice; oldPrice = t; }
        return { ...data, price, oldPrice };
      });
      const found = norm.find(x => slugify(x.name) === slug);
      list = norm;
      if (found) {
        setProduct(found);
        // Related Products: usi category ki baqi products
        setRelated(list.filter(x => x.id !== found.id && x.category === found.category).slice(0, 4));
      }
      setLoading(false);
    };
    getProductsCached().then(applyList);
    return onProductsUpdated(applyList);
  }, [slug]);

  // TikTok Pixel: product dekhne ki khabar TikTok ko (har product par aik dafa)
  useEffect(() => {
    if (product) document.title = `${product.name} — Rs ${Number(product.price).toLocaleString()} | Aura Store`;
    return () => { document.title = "Aura Store — Premium Shopping in Pakistan"; };
  }, [product?.id, product?.name, product?.price]);

  useEffect(() => {
    if (product) trackTikTokEvent("ViewContent", productEventParams(product));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 font-sans" aria-busy="true">
        <div className="max-w-6xl mx-auto px-4 py-3 md:py-16 animate-pulse">
          <div className="h-10 w-44 bg-emerald-100 rounded-full mb-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10">
            <div className="w-full h-52 md:h-[450px] bg-white rounded-3xl shadow" />
            <div>
              <div className="h-6 w-32 bg-emerald-100 rounded-full mb-3" />
              <div className="h-8 w-full bg-gray-200 rounded-xl mb-2" />
              <div className="h-8 w-2/3 bg-gray-200 rounded-xl mb-4" />
              <div className="h-9 w-40 bg-amber-100 rounded-xl mb-4" />
              <div className="h-12 w-full bg-emerald-200 rounded-full" />
              <p className="text-center text-sm font-bold text-emerald-800 mt-3">Aura Store — FREE Delivery · Cash on Delivery</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-gray-500 text-lg">Product not found.</p>
        <Link to="/" className="text-violet-900 font-bold hover:underline">&larr; Back to Shop</Link>
      </div>
    );
  }

  const subtotal = product.price * qty;
  const shippingFee = subtotal >= FREE_LIMIT ? 0 : SHIPPING;
  const total = subtotal + shippingFee;

  const placeOrder = async () => {
    // Guard: order save ho raha ho to dobara click par naya order nahi banna chahiye
    if (placing) return;
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim() || !form.city.trim()) {
      setFormError("Please fill in all the details — name, phone, address and city.");
      return;
    }
    if (!isValidPhone(form.phone)) {
      setPhoneTouched(true);
      setFormError("Please enter a correct mobile number (e.g. 03001234567) — we call this number to confirm your order.");
      return;
    }
    setFormError("");
    setPlacing(true);
    try {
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
      items: [{ name: product.name, qty, price: product.price }],
      shipping: shippingFee,
      total,
      status: "pending",
      createdAt: serverTimestamp(),
    }).catch(err => console.error("Order sync error:", err));
    // Details yaad kar lo — agli dafa is customer ko form nahi bharna pare ga
    saveCustomer(form);
    // TikTok Pixel: order ho gaya — TikTok ko khabar (ad ka result yahi hai)
    // COD store: order placed ≠ payment received, so only PlaceAnOrder fires.
    trackTikTokEvent("PlaceAnOrder", productEventParams(product, qty));
    // Confirmation popup foran dikhao — customer ko wait nahi karna chahiye
    setOrderPlaced(true);
    } catch (err) {
      console.error("Order error:", err);
      setPlacing(false);
      setFormError("Sorry, your order could not be placed. Please check your internet and try again, or order on WhatsApp.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans pb-24 md:pb-0">
      <style>{`
        @keyframes aura-spin { to { transform: rotate(360deg); } }
        @keyframes aura-shine { 0% { left: -80%; } 55%, 100% { left: 130%; } }
        @keyframes aura-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.02); } }
        .aura-order-wrap { position: relative; border-radius: 9999px; padding: 3px; overflow: hidden; isolation: isolate; box-shadow: 0 10px 25px rgba(5,150,105,.40); animation: aura-pulse 1.8s ease-in-out infinite; }
        .aura-order-wrap::before { content: ""; position: absolute; inset: -160%; z-index: -1; background: conic-gradient(from 0deg, transparent 0deg, transparent 55deg, #fbbf24 85deg, #fff7cc 105deg, #f59e0b 125deg, transparent 160deg, transparent 235deg, #fbbf24 265deg, #fff7cc 285deg, transparent 320deg); animation: aura-spin 2.2s linear infinite; }
        .aura-order-btn { position: relative; overflow: hidden; width: 100%; background: linear-gradient(90deg,#047857,#10b981 45%,#059669); color: #fff; }
        .aura-order-btn::after { content: ""; position: absolute; top: 0; left: -80%; width: 55%; height: 100%; background: linear-gradient(105deg, transparent, rgba(255,255,255,.55), transparent); transform: skewX(-20deg); animation: aura-shine 2.2s ease-in-out infinite; pointer-events: none; }
        @media (prefers-reduced-motion: reduce) { .aura-order-wrap, .aura-order-wrap::before, .aura-order-btn::after { animation: none; } }
      `}</style>
      <Header showBack />

      {/* Product Detail */}
      <div className="max-w-6xl mx-auto px-4 py-3 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10">
          {/* Image Side */}
          <div>
            <img
              src={cardImage(product.image, 800)}
              alt={product.name}
              fetchPriority="high"
              decoding="async"
              className="w-full h-52 md:h-[450px] object-contain bg-white rounded-3xl shadow-xl"
            />
          </div>

          {/* Details Side */}
          <div>
            {product.category && (
              <span className="inline-block bg-violet-100 text-violet-900 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-1.5">
                {product.category}
              </span>
            )}
            <h1 className="text-lg md:text-4xl font-extrabold text-gray-900 leading-snug mb-1 md:mb-3">{product.name}</h1>
            <div className="flex items-baseline gap-2 md:gap-3 flex-wrap mb-2 md:mb-5">
              <p className="text-xl md:text-3xl font-extrabold text-violet-900">{fmt(product.price)}</p>
              {product.oldPrice && Number(product.oldPrice) > Number(product.price) && (<>
                <p className="text-sm md:text-lg text-gray-400 line-through">{fmt(product.oldPrice)}</p>
                <span className="bg-amber-500 text-violet-950 text-xs font-extrabold px-2.5 py-1 rounded-full">-{Math.round((1 - Number(product.price) / Number(product.oldPrice)) * 100)}% OFF</span>
              </>)}
            </div>
            <p className="text-sm md:text-base text-gray-600 leading-snug md:leading-relaxed mb-3 md:mb-6">{product.description}</p>

            {/* Quantity Selector */}
            <div className="flex items-center gap-3 md:gap-4 mb-3 md:mb-6">
              <span className="font-bold text-gray-800">Quantity:</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  className="w-8 h-8 md:w-10 md:h-10 rounded-full border border-gray-300 bg-white font-bold text-xl hover:border-violet-500 hover:text-violet-900 transition"
                >
                  −
                </button>
                <span className="font-extrabold text-base md:text-xl w-6 md:w-8 text-center">{qty}</span>
                <button
                  onClick={() => setQty(q => q + 1)}
                  className="w-8 h-8 md:w-10 md:h-10 rounded-full border border-gray-300 bg-white font-bold text-xl hover:border-violet-500 hover:text-violet-900 transition"
                >
                  +
                </button>
              </div>
              <span className="font-bold text-gray-900">Subtotal: {fmt(subtotal)}</span>
            </div>

            <div className="bg-white border-2 border-emerald-200 rounded-xl px-3 py-2.5 mb-3 text-sm">
              <div className="flex justify-between"><span className="text-gray-600">Price</span><strong>{fmt(subtotal)}</strong></div>
              <div className="flex justify-between mt-0.5"><span className="text-gray-600">Delivery</span><strong className="text-green-600">FREE</strong></div>
              <div className="flex justify-between mt-1 pt-1.5 border-t border-emerald-100 text-base"><span className="font-extrabold text-gray-900">Total payable on delivery</span><span className="font-extrabold text-emerald-800">{fmt(total)}</span></div>
            </div>

            {/* Expected delivery — customer ko date nazar aati hai */}
            <div className="flex items-center gap-2.5 bg-green-50 border border-green-200 text-green-800 rounded-xl px-3 py-2 md:px-4 md:py-3 mb-3 md:mb-5">
              <span className="text-xl">🚚</span>
              <p className="text-xs md:text-sm">
                Order today — expected delivery by <strong>{expectedDate()}</strong>
                <> · <strong>And your delivery is absolutely FREE! 🎉</strong></>
              </p>
            </div>

            {/* Limited stock + offer timer — customer ki nazar seedha order par */}
            <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-3">
              <span className="text-xs md:text-sm font-extrabold text-red-600">🔥 Limited Stock Available</span>
              <span className="text-xs md:text-sm font-bold text-gray-700 whitespace-nowrap">Offer ends in <span className="inline-block bg-red-600 text-white font-extrabold tabular-nums px-2 py-0.5 rounded-md ml-1">{offerLeft}</span></span>
            </div>
            <div className="aura-order-wrap">
            <button
              onClick={() => {
                setShowForm(true);
                // TikTok Pixel: customer ne order form khola — InitiateCheckout
                trackTikTokEvent("InitiateCheckout", productEventParams(product, qty));
              }}
              className="aura-order-btn py-3 md:py-3.5 rounded-full font-extrabold text-base md:text-lg tracking-wide"
            >
              🛒 Order Now — FREE Delivery
            </button>
            </div>
            <p className="text-center text-xs text-gray-400 mt-3">Cash on Delivery — Pay when your order arrives</p>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mt-3 text-center">
              <p className="text-sm font-extrabold text-emerald-800">📦 Parcel khol kar pehle product check karein, phir payment karein</p>
              <p className="text-xs font-bold text-emerald-700 mt-0.5">Open parcel &amp; check first — pay only if satisfied · 100% Original Product</p>
            </div>

            {/* Bharosay wali strip — Order Now ke bilkul paas */}
            <div className="grid grid-cols-3 gap-2 mt-3 md:mt-5">
              <div className="bg-white border border-gray-200 rounded-xl py-2 md:py-3 px-1 text-center">
                <p className="text-lg">💵</p>
                <p className="text-[11px] font-bold text-gray-700 mt-1 leading-tight">Cash on Delivery</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl py-2 md:py-3 px-1 text-center">
                <p className="text-lg">🚚</p>
                <p className="text-[11px] font-bold text-gray-700 mt-1 leading-tight">FREE Delivery in 2–5 Days</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl py-2 md:py-3 px-1 text-center">
                <p className="text-lg">↩️</p>
                <p className="text-[11px] font-bold text-gray-700 mt-1 leading-tight">7-Day Easy Exchange</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 md:px-8 pb-8 md:pb-14">
          <div className="flex items-end justify-between mb-3 md:mb-6">
            <div>
              <span className="text-amber-500 font-bold tracking-[0.25em] uppercase text-xs">More to Explore</span>
              <h2 className="text-lg md:text-3xl font-extrabold text-gray-900 mt-1 md:mt-1.5">You May Also Like</h2>
            </div>
            <Link to="/" className="text-sm font-bold text-violet-900 hover:text-amber-500 transition whitespace-nowrap">View All →</Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 md:gap-7">
            {related.map(p => {
              const pOnSale = p.oldPrice && Number(p.oldPrice) > Number(p.price);
              return (
                <Link key={p.id} to={productPath(p)} className="group bg-white rounded-3xl border-2 border-gray-200 hover:border-amber-500/70 shadow-md transition-colors duration-300 overflow-hidden flex flex-col">
                  <div className="relative overflow-hidden">
                    <img src={cardImage(p.image)} alt={p.name} loading="lazy" decoding="async" className="w-full aspect-[4/3] object-contain bg-white group-hover:scale-105 transition-transform duration-500" />
                  </div>
                  <div className="p-4">
                    {p.category && <span className="text-[11px] font-bold tracking-wider uppercase text-violet-600">{p.category}</span>}
                    <h3 className="font-semibold text-gray-900 text-sm md:text-base leading-snug mt-1 line-clamp-2 min-h-10 md:min-h-12">{p.name}</h3>
                    <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                      <p className="font-extrabold text-violet-900 text-base md:text-lg leading-tight">{fmt(p.price)}</p>
                      {pOnSale && (
                        <p className="text-xs text-gray-400 line-through">{fmt(p.oldPrice)}</p>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Why Choose Us — footer se upar wala section */}
      <section className="bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 md:py-16">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-amber-500 font-bold tracking-[0.25em] uppercase text-xs">Why Choose Us</span>
            <h2 className="text-xl md:text-4xl font-extrabold text-gray-900 mt-1.5 md:mt-2">Why Shop With Aura Store?</h2>
            <p className="text-sm md:text-base text-gray-500 mt-2 md:mt-3">We make online shopping simple, safe and worry-free — just the way it should be.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mt-5 md:mt-10">
            {WHY_FEATURES.map(f => (
              <div key={f.title} className="bg-white rounded-3xl border-2 border-gray-200 hover:border-violet-500 shadow-sm transition-colors duration-300 p-4 md:p-6 text-center">
                <div className="w-14 h-14 mx-auto rounded-full bg-violet-900 flex items-center justify-center shadow-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                    {f.icon}
                  </svg>
                </div>
                <h3 className="font-extrabold text-gray-900 mt-4">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed mt-1.5">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sticky Order bar — mobile par bina scroll Order Now hamesha nazar aye */}
      {!showForm && (
        <div className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white/95 backdrop-blur border-t border-amber-500/40 shadow-[0_-4px_20px_rgba(6,78,59,0.15)] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center gap-3">
          <div className="shrink-0">
            <p className="text-base font-extrabold text-violet-900 leading-none">{fmt(product.price)}</p>
            <p className="text-[10px] font-semibold text-green-600 mt-1">FREE Delivery · COD</p>
            <p className="text-[10px] font-extrabold text-red-600 mt-0.5 whitespace-nowrap">🔥 Limited Stock · {offerLeft}</p>
          </div>
          <div className="aura-order-wrap flex-1">
          <button
            onClick={() => { setShowForm(true); trackTikTokEvent("InitiateCheckout", productEventParams(product, qty)); }}
            className="aura-order-btn py-3 rounded-full font-extrabold text-base tracking-wide"
          >
            🛒 Order Now
          </button>
          </div>
        </div>
      )}

      {/* Order Popup (Modal) — Cash on Delivery design */}
      {showForm && (
        <div className="fixed inset-0 bg-violet-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[96dvh] flex flex-col overflow-hidden shadow-2xl border border-violet-100">

            {!orderPlaced ? (
              <>
                {/* Popup Header — website theme: violet gradient + amber line */}
                <div className="relative shrink-0 bg-gradient-to-r from-violet-950 via-violet-900 to-violet-800 px-4 py-2">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500"></div>
                  <div className="flex items-center gap-3">
                    <span className="bg-amber-500 rounded-xl p-2 shadow-md shrink-0">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-violet-950" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                      </svg>
                    </span>
                    <div>
                      <h2 className="text-base md:text-lg font-extrabold tracking-wide text-white uppercase leading-tight">Cash on Delivery</h2>
                      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-amber-400 mt-0.5">Aura Store · Pay at your doorstep</p>
                    </div>
                    <button onClick={() => setShowForm(false)} className="ml-auto bg-white/10 hover:bg-white/20 text-white rounded-full p-1.5 transition shrink-0">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="px-4 pt-2.5 pb-24 overflow-y-auto flex-1 overscroll-contain scroll-smooth [-webkit-overflow-scrolling:touch]">
                  {/* Product Box */}
                  <div className="flex gap-3 border-2 border-violet-100 bg-violet-50/60 rounded-2xl p-2 mb-2">
                    <div className="relative shrink-0">
                      <img src={product.image} alt={product.name} className="w-11 h-11 object-cover rounded-xl" />
                      <span className="absolute -top-2 -right-2 bg-violet-900 text-white text-[10px] font-bold h-5 w-5 flex items-center justify-center rounded-full">
                        {qty}
                      </span>
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 text-sm leading-snug">{product.name}</p>
                      <p className="text-sm font-extrabold text-violet-900 mt-0.5">{fmt(product.price)}</p>
                      <div className="inline-flex items-center border border-violet-200 bg-white rounded-full mt-1 shadow-sm">
                        <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-2.5 py-0.5 font-bold text-violet-900 hover:bg-violet-100 rounded-full">−</button>
                        <span className="w-8 text-center text-sm font-bold">{qty}</span>
                        <button onClick={() => setQty(q => q + 1)} className="px-2.5 py-0.5 font-bold text-violet-900 hover:bg-violet-100 rounded-full">+</button>
                      </div>
                    </div>
                  </div>

                  {/* Price Summary */}
                  <div className="bg-violet-50 border border-violet-100 rounded-2xl px-3 py-2 mb-2 text-[13px] space-y-0.5">
                    <div className="flex justify-between">
                      <span className="text-gray-700">Subtotal</span>
                      <span className="text-gray-900">{fmt(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-700">Shipping</span>
                      <span className={shippingFee === 0 ? "font-bold text-green-600" : "text-gray-900"}>{shippingFee === 0 ? "FREE" : fmt(shippingFee)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-base border-t border-violet-200 mt-0.5 pt-1.5">
                      <span className="text-violet-950">Total</span>
                      <span className="text-violet-900">{fmt(total)}</span>
                    </div>
                  </div>

                  {/* Shipping Method */}
                  <p className="text-[13px] font-bold text-gray-800 mb-1">Shipping method</p>
                  <div className="flex items-center gap-3 border-2 border-violet-600 bg-violet-50 rounded-2xl px-3 py-1.5 mb-2.5 shadow-sm">
                    <input type="radio" checked readOnly className="w-5 h-5 accent-violet-700" />
                    <span><span className="font-bold text-violet-950 block leading-tight">Standard</span><span className="text-xs text-gray-500">Expected delivery by {expectedDate()} (2–5 days)</span></span>
                    <span className={`ml-auto ${shippingFee === 0 ? "font-bold text-green-600" : "text-gray-600"}`}>{shippingFee === 0 ? "FREE" : fmt(shippingFee)}</span>
                  </div>

                  {/* Address Form */}
                  <div className="text-center mb-2">
                    <h3 className="font-extrabold text-gray-900">Enter your shipping address</h3>
                    <div className="w-10 h-1 bg-amber-500 rounded-full mx-auto mt-1"></div>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-semibold text-gray-800 mb-0.5">Full Name <span className="text-red-500">*</span></label>
                      <div className="relative">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-2 text-violet-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                        </svg>
                        <input
                          placeholder="Full Name"
                          autoComplete="name"
                          value={form.name}
                          onChange={e => setForm({ ...form, name: e.target.value })}
                          className="w-full border border-gray-300 bg-white rounded-xl p-2 pl-10 text-[15px] shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600 transition placeholder:text-gray-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-800 mb-0.5">Contact Number <span className="text-red-500">*</span></label>
                      <div className="relative">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-2 text-violet-500" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                        </svg>
                        <input
                          placeholder="03001234567"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          maxLength={13}
                          aria-invalid={phoneInvalid}
                          value={form.phone}
                          onChange={e => setForm({ ...form, phone: e.target.value })}
                          onBlur={() => setPhoneTouched(true)}
                          className={`w-full border bg-white rounded-xl p-2 pl-10 text-[15px] shadow-sm focus:outline-none focus:ring-2 transition placeholder:text-gray-400 ${phoneInvalid ? "border-red-500 focus:ring-red-500 focus:border-red-500" : "border-gray-300 focus:ring-violet-600 focus:border-violet-600"}`}
                        />
                      </div>
                      {phoneInvalid && (
                        <p className="text-red-600 text-xs font-semibold mt-1">Please enter a correct mobile number — 11 digits starting with 03 (e.g. 03001234567).</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-800 mb-0.5">Complete Address <span className="text-red-500">*</span></label>
                      <div className="relative">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-2 text-violet-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                        </svg>
                        <input
                          placeholder="Address"
                          autoComplete="street-address"
                          value={form.address}
                          onChange={e => setForm({ ...form, address: e.target.value })}
                          className="w-full border border-gray-300 bg-white rounded-xl p-2 pl-10 text-[15px] shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600 transition placeholder:text-gray-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-800 mb-0.5">City <span className="text-red-500">*</span></label>
                      <div className="relative">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-3 top-2 text-violet-500" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                        </svg>
                        <input
                          placeholder="City"
                          autoComplete="address-level2"
                          value={form.city}
                          onChange={e => setForm({ ...form, city: e.target.value })}
                          className="w-full border border-gray-300 bg-white rounded-xl p-2 pl-10 text-[15px] shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600 transition placeholder:text-gray-400"
                        />
                      </div>
                    </div>
                  </div>

                  {formError && (
                    <p className="text-red-600 text-sm font-semibold bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-4">{formError}</p>
                  )}

                </div>
<div className="shrink-0 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur border-t border-violet-100">
                  <button
                    onClick={placeOrder}
                    disabled={placing}
                    className="w-full bg-gradient-to-r from-violet-900 to-violet-700 text-white py-2.5 rounded-full font-extrabold uppercase tracking-wide hover:from-violet-800 hover:to-violet-600 transition shadow-lg shadow-violet-900/25 disabled:opacity-60"
                  >
                    {placing ? "Placing Order..." : `Complete Order - ${fmt(total)}`}
                  </button>
                  <p className="text-center text-[11px] text-gray-400 mt-1.5">Cash on Delivery · Expected delivery by {expectedDate()}</p>
                  </div>

              </>
            ) : (
              <>
                {/* Professional Confirmation */}
                <div className="text-center px-6 py-8 overflow-y-auto">
                  <div className="w-20 h-20 mx-auto mb-5 bg-green-500 rounded-full flex items-center justify-center shadow-lg shadow-green-500/30 ring-8 ring-green-100">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 mb-2">Order Confirmed!</h2>
                  <p className="text-gray-500 mb-4">
                    Thank you, {form.name}. Your order has been placed successfully. We will contact you shortly on {form.phone} to confirm your delivery.
                  </p>
                  <p className="inline-block bg-green-50 border border-green-200 text-green-800 text-sm font-semibold rounded-full px-4 py-1.5 mb-6">
                    🚚 Expected delivery by {expectedDate()}
                  </p>

                  <div className="bg-violet-50 border border-violet-100 rounded-2xl p-4 mb-6 text-sm space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-gray-700">{product.name} × {qty}</span>
                      <span className="text-gray-900">{fmt(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-700">Shipping</span>
                      <span className={shippingFee === 0 ? "font-bold text-green-600" : "text-gray-900"}>{shippingFee === 0 ? "FREE" : fmt(shippingFee)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-base border-t border-violet-200 mt-1 pt-2.5">
                      <span className="text-violet-950">Total (Cash on Delivery)</span>
                      <span className="text-violet-900">{fmt(total)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => nav("/")}
                    className="w-full bg-gradient-to-r from-violet-900 to-violet-700 text-white py-3.5 rounded-full font-bold hover:from-violet-800 hover:to-violet-600 transition shadow-lg shadow-violet-900/25"
                  >
                    Continue Shopping
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
