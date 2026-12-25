import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";

// Website ka shared header — har page par bilkul aik jaisa nazar ata hai.
// Search sirf Home (Shop) page par kaam karti hai, is liye wahan se search ki values ati hain.
// Baaki pages par sirf logo, cart aur Back to Shop ayega — design bilkul same rahega.
export default function Header({ searchTerm, onSearchChange, showSearch, onToggleSearch, showBack = false }) {
  const { totalItems } = useCart();
  const hasSearch = typeof onSearchChange === "function";

  return (
    <>
      {/* Top Announcement Bar */}
      <div className="bg-violet-950 text-amber-300 text-[10px] md:text-[11px] py-1.5 px-4 text-center tracking-[0.18em] font-semibold uppercase">
        Free Delivery in Pakistan · Cash on Delivery · Open 24 Hours
      </div>

      {/* Premium Header */}
      <header className="bg-white/95 backdrop-blur text-violet-950 sticky top-0 z-20 border-b border-amber-500/30 shadow-[0_2px_18px_rgba(6,78,59,0.08)]">
        <div className="max-w-[1600px] mx-auto px-4 md:px-10">
          {/* Main Row: Logo + Search + Icons */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-6 py-2.5 relative">

            <nav className="col-start-1 row-start-1 hidden lg:flex items-center gap-2 text-sm font-semibold">
              <Link to="/" className="px-5 py-2 rounded-full ring-1 ring-amber-500/40 text-violet-950 hover:bg-violet-950 hover:text-amber-300 hover:ring-violet-950 transition-all duration-300">Home</Link>
              <Link to="/?view=all#products" className="px-5 py-2 rounded-full bg-violet-950 text-amber-300 ring-1 ring-violet-950 shadow-[0_6px_18px_rgba(6,78,59,0.25)] hover:bg-amber-500 hover:text-violet-950 hover:ring-amber-500 transition-all duration-300">Shop</Link>
              <Link to="/contact" className="px-5 py-2 rounded-full ring-1 ring-amber-500/40 text-violet-950 hover:bg-violet-950 hover:text-amber-300 hover:ring-violet-950 transition-all duration-300">Contact</Link>
            </nav>
            {/* Logo — center, elegant sample style */}
            <Link to="/" className="col-start-2 row-start-1 flex flex-col items-center gap-0.5 shrink-0 text-center">
              <span className="leading-none">
                <span className="block text-xl md:text-2xl font-extrabold tracking-[0.08em] text-violet-950">
                  Aura <span className="text-amber-500">Store</span>
                </span>
                <span className="block text-[8px] md:text-[9px] font-semibold tracking-[0.42em] uppercase text-amber-600 mt-1">
                  Premium Shopping
                </span>
              </span>
            </Link>

            {/* Search Bar (Desktop — sirf Home page par, jahan search kaam karti hai) */}
            {hasSearch && (
              <div className="hidden xl:block col-start-3 row-start-1 justify-self-end relative w-72 mr-14">
                <input
                  type="text"
                  placeholder="Search products..."
                  value={searchTerm}
                  onChange={onSearchChange}
                  className="w-full bg-violet-50 border border-violet-100 rounded-full py-2 pl-5 pr-12 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-amber-500 transition"
                />
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute right-4 top-2 text-violet-800 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            )}

            {/* Icons */}
            <div className="col-start-3 row-start-1 flex items-center justify-end gap-1.5 md:gap-3 shrink-0">

              {/* Back to Shop (Home ke ilawa baaki pages par) */}
              {showBack && (
                <Link to="/" className="hidden sm:block text-sm font-semibold hover:text-amber-400 transition mr-1">
                  &larr; Back to Shop
                </Link>
              )}

              {/* Search Icon (sirf mobile par aur sirf Home page par) */}
              {hasSearch && (
                <button onClick={onToggleSearch} className="md:hidden w-9 h-9 rounded-full hover:bg-violet-50 flex items-center justify-center transition" title="Search">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </button>
              )}

              {/* Cart — Cart page kholta hai */}
              <Link to="/cart" className="relative w-9 h-9 md:w-10 md:h-10 rounded-full hover:bg-violet-50 flex items-center justify-center transition" title="Your Cart">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 md:h-6 md:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                {/* Cart Count Badge */}
                {totalItems > 0 && (
                  <span className="absolute top-0 right-0 bg-amber-500 text-white text-[10px] font-bold h-5 w-5 flex items-center justify-center rounded-full ring-2 ring-white">
                    {totalItems}
                  </span>
                )}
              </Link>
            </div>
          </div>
          <nav className="lg:hidden flex items-center justify-center gap-2 pb-2.5 text-sm font-semibold">
            <Link to="/" className="px-4 py-1.5 rounded-full ring-1 ring-amber-500/40 hover:bg-violet-950 hover:text-amber-300 transition">Home</Link>
            <Link to="/?view=all#products" className="px-4 py-1.5 rounded-full bg-violet-950 text-amber-300 ring-1 ring-violet-950">Shop</Link>
            <Link to="/contact" className="px-4 py-1.5 rounded-full ring-1 ring-amber-500/40 hover:bg-violet-950 hover:text-amber-300 transition">Contact</Link>
          </nav>
        </div>

        {/* Dropdown Search Bar (Mobile — icon click par, sirf Home page par) */}
        {hasSearch && showSearch && (
          <div className="md:hidden absolute top-full left-0 w-full bg-white border-t border-violet-100 p-4 shadow-xl">
            <div className="max-w-3xl mx-auto relative">
              <input
                type="text"
                placeholder="Search products..."
                value={searchTerm}
                onChange={onSearchChange}
                className="w-full bg-violet-50 text-gray-900 border border-violet-100 rounded-full py-2.5 px-4 pl-11 focus:outline-none focus:border-amber-500 placeholder:text-gray-400 transition"
              />
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-4 top-3 text-violet-800" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
