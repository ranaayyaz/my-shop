import { useEffect, useState } from "react";
import { collection, getDocsFromServer, query, orderBy, limit } from "firebase/firestore";
import { db, getProductsCached, onProductsUpdated, cardImage } from "../firebase";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useCart } from "../context/CartContext";
import Header from "../components/Header";
// Home page ke barray banners (carousel) — image ya text badalna ho to sirf yahin se badle ga
const SLIDES = [
  {
    image: "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1200&q=75",
    tag: "Home Essentials",
    title: "Everything Your Home Needs",
    text: "Smart daily-use essentials for your kitchen and home — delivered straight to your doorstep.",
    cta: "Shop Home & Kitchen",
    category: "Home & Kitchen",
  },
  {
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=75",
    tag: "Latest Tech",
    title: "Gadgets That Upgrade Your Life",
    text: "Headphones, gadgets and much more — genuine products at prices you will love.",
    cta: "Shop Gadgets",
    category: "Gadgets & Electronics",
  },
  {
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=75",
    tag: "Fashion & Accessories",
    title: "Details That Complete Your Look",
    text: "Watches and accessories crafted to stand out — finish your style the right way.",
    cta: "Shop Fashion",
    category: "Fashion & Accessories",
  },
  {
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=75",
    tag: "Season Sale",
    title: "Big Savings, Every Single Week",
    text: "Fresh deals on selected products — grab your favourites before they are gone.",
    cta: "Shop Now",
    category: "All",
  },
];

// Home page ki 3 categories (Featured Products se upar wala section) —
// card par click karne se usi category ke products filter ho jate hain
const CATEGORIES = [
  {
    name: "Home & Kitchen",
    tagline: "Daily home essentials",
    image: "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=75",
  },
  {
    name: "Gadgets & Electronics",
    tagline: "Gadgets & devices",
    image: "https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=75",
  },
  {
    name: "Fashion & Accessories",
    tagline: "Watches, shades & style",
    image: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=600&q=75",
  },
];

// Kitna time pehle — social proof popup ke liye (e.g. "2 hours ago")
const timeAgo = (seconds) => {
  if (!seconds) return "recently";
  const diff = Date.now() / 1000 - seconds;
  if (diff < 3600) return "just now";
  if (diff < 86400) return `${Math.floor(diff / 3600)} hour${diff >= 7200 ? "s" : ""} ago`;
  return `${Math.floor(diff / 86400)} day${diff >= 172800 ? "s" : ""} ago`;
};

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

// Product ke naam ko URL ke qabil banana (e.g. "Slogan Print T-Shirt" -> "slogan-print-t-shirt")
const slugify = (t) =>
  (t || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Kisi bhi product ka saaf URL: /product/<category>/<product-name>
const productPath = (p) => `/product/${slugify(p.category || "products")}/${slugify(p.name)}`;
const fmt = (n) => "Rs " + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
// Top products: oil comb sab se pehle, phir knee, phir baqi — baqi order same rehta hai
const isOilCombProduct = (p) => { const name = (p.name || "").toLowerCase(); return name.includes("oil") && name.includes("comb"); }; const isKneeProduct = (p) => (p.name || "").toLowerCase().includes("knee") || isOilCombProduct(p);
const kneeFirst = (list) => [...list].sort((a, b) => { const priority = (p) => (isOilCombProduct(p) ? 0 : isKneeProduct(p) ? 1 : 2); return priority(a) - priority(b); });

export default function Shop() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  // Social proof — asal recent orders ki chhoti khabar
  const [recentOrders, setRecentOrders] = useState([]);
  const [proofIdx, setProofIdx] = useState(0);
  const [proofShow, setProofShow] = useState(false);
  const [proofClosed, setProofClosed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [showSearch, setShowSearch] = useState(false); // Search bar toggle karne ke liye

  // Cart ab shared hai (CartContext se) — add yahan karo, Cart page par nazar ayega
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const showAll = new URLSearchParams(location.search).get("view") === "all";
  useEffect(() => {
    if (showAll) setTimeout(() => document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }), 100);
  }, [showAll, location.key]);
  // Buy Now — product cart me daal kar seedha Cart (checkout) page par le jao
  const buyNow = (p) => { addToCart(p); navigate("/cart"); };

  useEffect(() => {
    const applyProducts = (docs) => {
      setProducts(docs.map(data => {
        let price = Number(data.price);
        let oldPrice = data.oldPrice ? Number(data.oldPrice) : null;
        // Ulti bhari hui prices ko dikhane se pehle khud seedha kar do
        if (oldPrice && oldPrice < price) {
          const temp = price;
          price = oldPrice;
          oldPrice = temp;
        }
        return { ...data, price, oldPrice };
      }));
    };
    // SPEED: products pehle cache se foran nazar aate hain, phir peeche se
    // fresh list aa kar screen khud update ho jati hai (price/sale foran)
    getProductsCached().then(docs => { applyProducts(docs); setProductsLoading(false); }).catch(() => setProductsLoading(false));
    return onProductsUpdated(docs => { applyProducts(docs); setProductsLoading(false); });
  }, []);

  // Banner carousel — har 5 second mein khud agli slide, hover par ruk jata hai
  const [currentSlide, setCurrentSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setCurrentSlide(s => (s + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(t);
  }, [paused]);

  // Search likhte hi page khud products wale hisse par chala jaye — warna results boht neeche hote hain
  // aur customer ko lagta hai ke search kaam hi nahi kar rahi
  useEffect(() => {
    if (searchTerm) document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  }, [searchTerm]);

  const goToCategory = (cat) => {
    setSelectedCategory(cat);
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  };

  // Asal recent orders lao (pichlay 7 din ke) — social proof ke liye
  useEffect(() => {
    (async () => {
      try {
        // getDocsFromServer: hamesha taaza orders — persistent cache purane na de de
        const snap = await getDocsFromServer(query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(30)));
        const nowSec = Date.now() / 1000;
        const list = snap.docs
          .map(d => d.data())
          .filter(o => o.createdAt?.seconds && nowSec - o.createdAt.seconds < 7 * 86400 && o.items?.[0]?.name)
          .sort((a, b) => b.createdAt.seconds - a.createdAt.seconds)
          .slice(0, 8)
          .map(o => ({
            city: o.city || (o.address || "").split(",").pop().trim() || "Pakistan",
            item: o.items[0].name,
            seconds: o.createdAt.seconds,
          }));
        setRecentOrders(list);
      } catch (e) {
        // Orders na milen to popup chup rahe ga — koi error nahi dikhana
      }
    })();
  }, []);

  // Popup ka cycle: pehle 6 second baad, phir har 18 second me agli khabar, 5 second dikha kar chhupa do
  useEffect(() => {
    if (proofClosed || recentOrders.length === 0) return;
    const first = setTimeout(() => setProofShow(true), 6000);
    const iv = setInterval(() => {
      setProofIdx(i => (i + 1) % recentOrders.length);
      setProofShow(true);
    }, 18000);
    return () => { clearTimeout(first); clearInterval(iv); };
  }, [recentOrders, proofClosed]);

  useEffect(() => {
    if (!proofShow) return;
    const t = setTimeout(() => setProofShow(false), 5000);
    return () => clearTimeout(t);
  }, [proofShow, proofIdx]);

  // Search filter
 const filteredProducts = products.filter(p =>
  (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || (p.category || "").toLowerCase().includes(searchTerm.toLowerCase())) &&
  (selectedCategory === "All" || p.category === selectedCategory)
);

  // Neeche walay baray Featured section ke liye — knee product pehle, warna Headphones
  const spotlight = products.find(isKneeProduct)
    || products.find(p => (p.name || "").toLowerCase().includes("bluetooth headphones"));

  // Home (All) par sirf pehli 8 products dikhao — baqi sirf category click par (rush na ho)
  // Knee product sort ke baad sab se pehle, taake pehli 8 mein lazmi aye aur top par ho
  const homeProducts = kneeFirst([...filteredProducts]
    .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)))
    .slice(0, 8);
  const displayedProducts = (selectedCategory === "All" && !searchTerm && !showAll) ? homeProducts : kneeFirst(filteredProducts);
  // Home page ke khaas sections
  const saleProducts = kneeFirst(products.filter(x => x.oldPrice && Number(x.oldPrice) > Number(x.price))).slice(0, 4);
  const newArrivals = kneeFirst([...products]
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)))
    .slice(0, 4);


  // Product card — main grid aur neeche walay sections, sab me aik hi design
  const renderCard = (p) => {
              const onSale = p.oldPrice && Number(p.oldPrice) > Number(p.price);
              const discount = onSale ? Math.round((1 - Number(p.price) / Number(p.oldPrice)) * 100) : 0;
              return (
                <div key={p.id} className="group bg-white rounded-[1.25rem] overflow-hidden ring-1 ring-violet-100 border border-violet-50 shadow-[0_2px_18px_rgba(6,78,59,0.08)] hover:ring-amber-400/60 hover:shadow-[0_16px_40px_rgba(6,78,59,0.16)] hover:-translate-y-1 transition-all duration-300 flex flex-col">
                  <div className="relative overflow-hidden bg-white">
                    <Link to={productPath(p)}>
                      <img
                        src={cardImage(p.image)}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full aspect-[4/3] object-cover bg-white group-hover:scale-[1.04] transition-transform duration-500"
                      />
                    </Link>
                  </div>
                  <div className="px-3 pt-2 pb-2.5 flex flex-col flex-grow">
                    {p.category && (
                      <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-gray-400">{p.category}</span>
                    )}
                    <Link to={productPath(p)}>
                      <h3 className="font-medium text-gray-800 text-sm leading-snug mt-1 line-clamp-2 hover:text-violet-900">{p.name}</h3>
                    </Link>
                    {/* Rating — 5 yellow stars + 5.0 (design placeholder) */}
                    <div className="flex items-center gap-0.5 mt-1">
                      {[...Array(5)].map((_, i) => (
                        <svg key={i} xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-amber-400" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.05 10.1c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                        </svg>
                      ))}
                      <span className="text-xs font-bold text-gray-700 ml-1.5">5.0</span>
                    </div>
                    <div className="mt-auto pt-1.5 flex items-baseline gap-2 flex-wrap">
                      <p className="font-bold text-gray-900 text-base md:text-lg leading-tight">{fmt(p.price)}</p>
                      {onSale && (
                        <p className="text-xs text-gray-400 line-through">{fmt(p.oldPrice)}</p>
                      )}
                    </div>
                    {/* Order buttons — ab image ke upar nahi, card ke neeche saaf patti me.
                        Mobile par Buy Now pehle (upar), Add to Cart neeche; baray screen par dono sath sath. */}
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() => addToCart(p)}
                        aria-label="Add to Cart" title="Add to Cart" className="order-2 w-11 shrink-0 bg-violet-50 text-violet-900 py-2 rounded-full hover:bg-violet-100 transition flex items-center justify-center"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => buyNow(p)}
                        className="order-1 flex-1 whitespace-nowrap bg-violet-900 text-white text-xs font-bold py-2 px-2 rounded-full hover:bg-violet-800 transition flex items-center justify-center gap-1.5"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              );
  };

  return (
    <div className="min-h-screen bg-white font-sans">

      <Header
        searchTerm={searchTerm}
        onSearchChange={(e) => setSearchTerm(e.target.value)}
        showSearch={showSearch}
        onToggleSearch={() => setShowSearch(!showSearch)}
      />

      {/* Hero Banner Carousel */}
      <section
        className="relative overflow-hidden bg-violet-950 max-w-[1600px] mx-3 xl:mx-auto mt-3 md:mt-5 rounded-[1.75rem] ring-1 ring-amber-500/30 shadow-[0_18px_45px_rgba(6,78,59,0.18)]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
        >
          {SLIDES.map((s, idx) => (
            <div key={idx} className="relative w-full shrink-0 h-[230px] md:h-[520px]">
              <img src={s.image} alt={s.title} loading={idx === 0 ? "eager" : "lazy"} decoding="async" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-r from-violet-950/85 via-violet-950/50 to-transparent"></div>
              <div className="relative max-w-[1600px] mx-auto px-14 md:px-16 h-full flex flex-col justify-center">
                <span className="text-amber-400 font-bold tracking-[0.25em] uppercase text-xs md:text-sm mb-3">{s.tag}</span>
                <h2 className="text-xl md:text-5xl font-bold tracking-tight text-white leading-snug md:leading-tight mb-2 md:mb-3 max-w-2xl">{s.title}</h2>
                <p className="text-violet-100 text-sm md:text-lg mb-4 md:mb-7 max-w-xl">{s.text}</p>
                <div>
                  <button
                    onClick={() => goToCategory(s.category)}
                    className="bg-amber-500 text-violet-950 px-6 py-2.5 md:px-8 md:py-3.5 rounded-full font-extrabold text-sm md:text-base hover:bg-amber-400 transition shadow-xl"
                  >
                    {s.cta}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Pichli / Agli slide ke arrows */}
        <button
          onClick={() => setCurrentSlide(s => (s - 1 + SLIDES.length) % SLIDES.length)}
          className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/10 hover:bg-white/25 backdrop-blur-sm text-white flex items-center justify-center transition"
          aria-label="Previous slide"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 md:h-6 md:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <button
          onClick={() => setCurrentSlide(s => (s + 1) % SLIDES.length)}
          className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/10 hover:bg-white/25 backdrop-blur-sm text-white flex items-center justify-center transition"
          aria-label="Next slide"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 md:h-6 md:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </button>

        {/* Neeche wale dots — konsi slide chal rahi hai */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-2">
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              className={`h-2.5 rounded-full transition-all ${currentSlide === idx ? "w-8 bg-amber-400" : "w-2.5 bg-white/50 hover:bg-white"}`}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* Trust strip — customer ko pehli nazar mein bharosa */}
      <section className="border-b border-violet-50 bg-white">
        <div className="max-w-[1600px] mx-auto px-4 md:px-10 py-3.5 flex flex-wrap items-center justify-center gap-x-8 gap-y-1.5 text-[13px] font-medium text-gray-600">
          <span>🚚 FREE Delivery in Pakistan</span>
          <span>💵 Cash on Delivery</span>
          <span>🕐 Open 24 Hours</span>
        </div>
      </section>

      {/* Categories Section — card par click = usi category ke products */}
      <section>
        <div className="max-w-[1600px] mx-auto px-4 md:px-10 py-5 md:py-12">
          <div className="text-center mb-4 md:mb-7">
            <span className="text-violet-600 font-semibold tracking-[0.2em] uppercase text-xs">Shop by Category</span>
            <h2 className="text-lg md:text-3xl font-bold tracking-tight text-gray-900 mt-1.5">Browse Categories</h2>
            <p className="text-gray-500 mt-2">Choose your favourite category — products will filter automatically</p>
          </div>
          <div className="grid grid-cols-3 gap-3 md:gap-12 max-w-5xl mx-auto">
            {CATEGORIES.map((c) => (
              <div
                key={c.name}
                onClick={() => goToCategory(c.name)}
                className="group text-center cursor-pointer"
              >
                <div className="relative mx-auto w-24 h-24 sm:w-36 sm:h-36 md:w-56 md:h-56 rounded-full overflow-hidden ring-2 ring-amber-500/50 ring-offset-2 ring-offset-white shadow-[0_10px_30px_rgba(6,78,59,0.16)] transition-all duration-300 group-hover:-translate-y-1 group-hover:ring-amber-500">
                  <img
                    src={c.image}
                    alt={c.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <h3 className="text-violet-950 text-sm sm:text-base md:text-lg font-extrabold mt-3 leading-snug">{c.name}</h3>
                <p className="hidden sm:block text-gray-500 text-sm mt-0.5">{c.tagline}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* On Sale Section */}
      {(!searchTerm && products.length >= 5 && saleProducts.length > 0) && (
        <section>
          <div className="max-w-[1600px] mx-auto px-4 md:px-10 py-5 md:py-12">
            <div className="mb-6">
              <span className="text-violet-600 font-semibold tracking-[0.2em] uppercase text-xs">Limited Deals</span>
              <h2 className="text-lg md:text-3xl font-bold tracking-tight text-gray-900 mt-1.5">On Sale</h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
              {saleProducts.map(renderCard)}
            </div>
          </div>
        </section>
      )}

      {/* New Arrivals Section */}
      {(!searchTerm && products.length >= 5) && (
        <section>
          <div className="max-w-[1600px] mx-auto px-4 md:px-10 py-5 md:py-12">
            <div className="mb-6">
              <span className="text-violet-600 font-semibold tracking-[0.2em] uppercase text-xs">Just Landed</span>
              <h2 className="text-lg md:text-3xl font-bold tracking-tight text-gray-900 mt-1.5">New Arrivals</h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
              {newArrivals.map(renderCard)}
            </div>
          </div>
        </section>
      )}

           {/* Products Section */}
      <section id="products">
        <div className="max-w-[1600px] mx-auto px-4 md:px-10 py-5 md:py-14">

          {/* Section Header */}
          <div className="mb-7">
            <span className="text-violet-600 font-semibold tracking-[0.2em] uppercase text-xs">Our Collection</span>
            <h2 className="text-lg md:text-3xl font-bold tracking-tight text-gray-900 mt-1.5">{showAll ? "All Products" : "Featured Products"}</h2>
            <p className="text-gray-500 mt-2">
              {productsLoading ? "Loading products..." : <>{searchTerm ? `Search results for "${searchTerm}" — ` : showAll ? "All our products in one place — " : "Handpicked just for you — "}{displayedProducts.length} product{displayedProducts.length !== 1 ? "s" : ""}</>}
            </p>
          </div>

          {/* Products Grid */}
          {productsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6" aria-label="Loading products">
              {[...Array(10)].map((_, i) => (
                <div key={i} className="bg-white rounded-[1.25rem] ring-1 ring-violet-100 overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-violet-50" />
                  <div className="p-3 space-y-2"><div className="h-3 bg-gray-100 rounded w-1/3" /><div className="h-4 bg-gray-100 rounded" /><div className="h-4 bg-gray-100 rounded w-2/3" /></div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-8 md:py-16 bg-white rounded-3xl border-2 border-gray-200 shadow-sm">
              <div className="w-16 h-16 mx-auto mb-4 bg-violet-100 rounded-full flex items-center justify-center text-2xl">🔍</div>
              <p className="text-gray-700 font-bold text-lg">No products found</p>
              <p className="text-gray-500 text-sm mt-1">Try a different search or category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
              {displayedProducts.map(renderCard)}
            </div>
          )}
          {selectedCategory === "All" && !searchTerm && filteredProducts.length > displayedProducts.length && (
            <p className="text-center text-gray-500 mt-8">Showing our top picks — tap a category above to explore all products.</p>
          )}
        </div>
      </section>

      {/* Featured Spotlight — aik product baray size me (Virtual Market style) */}
      {spotlight && (
        <section>
          <div className="max-w-[1600px] mx-auto px-4 md:px-10 pb-10 md:pb-14">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-violet-950 via-violet-900 to-violet-800 shadow-xl">
              <div className="grid md:grid-cols-2">
                <div className="order-2 md:order-1 p-8 md:p-12 flex flex-col justify-center">
                  <span className="text-amber-400 font-bold tracking-[0.25em] uppercase text-xs">Featured Product</span>
                  <h2 className="text-xl md:text-4xl font-extrabold text-white mt-2 md:mt-3">{spotlight.name}</h2>
                  <p className="text-violet-200 mt-3 line-clamp-3">{spotlight.description}</p>
                  <div className="flex items-center gap-4 mt-6">
                    <span className="text-xl md:text-3xl font-extrabold text-amber-400">{fmt(spotlight.price)}</span>
                    {spotlight.oldPrice && (
                      <span className="text-violet-300 line-through text-lg">{fmt(spotlight.oldPrice)}</span>
                    )}
                  </div>
                  <div>
                    <Link to={productPath(spotlight)} className="inline-block mt-7 bg-amber-500 hover:bg-amber-400 text-violet-950 font-extrabold px-8 py-3.5 rounded-full transition shadow-lg">
                      Order Now →
                    </Link>
                  </div>
                </div>
                <div className="order-1 md:order-2 relative min-h-[180px] md:min-h-[380px]">
                  <img src={cardImage(spotlight.image, 1000)} alt={spotlight.name} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Why Choose Us — footer se upar wala section */}
      <section>
        <div className="max-w-[1600px] mx-auto px-4 md:px-10 py-5 md:py-12">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-violet-600 font-semibold tracking-[0.2em] uppercase text-xs">Why Choose Us</span>
            <h2 className="text-lg md:text-3xl font-bold tracking-tight text-gray-900 mt-1.5">Why Shop With Aura Store?</h2>
            <p className="text-gray-500 mt-3">We make online shopping simple, safe and worry-free — just the way it should be.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6 mt-10">
            {WHY_FEATURES.map(f => (
              <div key={f.title} className="bg-violet-50/60 rounded-[1.75rem] ring-1 ring-violet-100 p-6 text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-white ring-1 ring-violet-100 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-violet-900" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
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

      {/* Social Proof — asal recent order ki khabar (neeche-left) */}
      {proofShow && !proofClosed && recentOrders[proofIdx] && (
        <div className="fixed bottom-4 left-4 z-40 bg-white rounded-2xl shadow-2xl border border-gray-100 p-3.5 pr-9 flex items-center gap-3 max-w-[300px]">
          <span className="w-10 h-10 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-violet-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </span>
          <div className="text-[13px] leading-snug">
            <p className="text-gray-800">
              Someone in <strong>{recentOrders[proofIdx].city}</strong> ordered <strong>{recentOrders[proofIdx].item}</strong>
            </p>
            <p className="text-green-600 font-semibold text-xs mt-0.5">✓ Verified order · {timeAgo(recentOrders[proofIdx].seconds)}</p>
          </div>
          <button
            onClick={() => setProofClosed(true)}
            className="absolute top-1.5 right-2 text-gray-300 hover:text-gray-500 text-base leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>
      )}

    </div>
  );
}
