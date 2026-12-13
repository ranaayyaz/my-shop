import { Link } from "react-router-dom";


export default function Footer() {
  return (
    <footer className="bg-gradient-to-b from-violet-950 to-violet-900 text-violet-200">
      {/* Upar wali amber line — header jaisi pehchan */}
      <div className="h-1 bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500"></div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-14 pb-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">

        {/* Brand + Social */}
        <div>
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <span className="w-11 h-11 bg-gradient-to-br from-amber-400 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-violet-950" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </span>
            <span className="leading-tight">
              <span className="block text-2xl font-extrabold tracking-tight">
                <span className="text-white">Aura</span><span className="text-amber-400">Store</span>
              </span>
              <span className="block text-[10px] font-bold tracking-[0.3em] text-violet-300 uppercase">Premium Shopping</span>
            </span>
          </Link>
          <p className="text-sm text-violet-300 leading-relaxed mt-5">
            Premium quality products at prices you will love — delivered to your doorstep with Cash on Delivery, anywhere in Pakistan.
          </p>
          {/* Social Icons */}
          <div className="flex items-center gap-3 mt-6">
            <a
              href="https://www.instagram.com/aurastorepk.vercel.app"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 flex items-center justify-center shadow-lg hover:scale-110 transition"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>
            <a
              href="https://www.facebook.com/profile.php?id=61596205256844"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="w-10 h-10 rounded-full bg-violet-800 flex items-center justify-center shadow-lg hover:bg-violet-700 hover:scale-110 transition"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
            <a
              href="https://x.com/"
              target="_blank"
              rel="noreferrer"
              aria-label="X (Twitter)"
              className="w-10 h-10 rounded-full bg-violet-800 flex items-center justify-center shadow-lg hover:bg-violet-700 hover:scale-110 transition"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-white font-extrabold mb-5 text-sm uppercase tracking-[0.2em]">Quick Links</h3>
          <ul className="space-y-3 text-sm">
            <li><Link to="/" className="hover:text-amber-400 transition">Home</Link></li>
            <li><Link to="/cart" className="hover:text-amber-400 transition">My Cart</Link></li>
            <li><Link to="/contact" className="hover:text-amber-400 transition">Contact Us</Link></li>
            <li><Link to="/shipping-info" className="hover:text-amber-400 transition">Shipping & Delivery</Link></li>
            <li><Link to="/refund-policy" className="hover:text-amber-400 transition">Refund & Exchange</Link></li>
            <li><Link to="/privacy-policy" className="hover:text-amber-400 transition">Privacy Policy</Link></li>
          </ul>
        </div>

        {/* Categories */}
        <div>
          <h3 className="text-white font-extrabold mb-5 text-sm uppercase tracking-[0.2em]">Categories</h3>
          <ul className="space-y-3 text-sm">
            <li><Link to="/" className="hover:text-amber-400 transition">Home & Kitchen</Link></li>
            <li><Link to="/" className="hover:text-amber-400 transition">Gadgets & Electronics</Link></li>
            <li><Link to="/" className="hover:text-amber-400 transition">Fashion & Accessories</Link></li>
            <li><Link to="/" className="hover:text-amber-400 transition">All Products</Link></li>
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h3 className="text-white font-extrabold mb-5 text-sm uppercase tracking-[0.2em]">Get in Touch</h3>
          <ul className="space-y-3.5 text-sm">
            <li className="flex items-center gap-3">
              <span className="text-amber-400">📍</span> Lahore, Pakistan
            </li>
            <li className="flex items-center gap-3">
              <span className="text-amber-400">🕐</span> Open 24 Hours — 7 Days a Week
            </li>
          </ul>
          {/* Payment Icons — professional websites ki tarha */}
          <div className="mt-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300 mb-3">We Accept</p>
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-14 bg-white rounded-md flex items-center justify-center shadow" title="Visa">
                <span className="text-[#1A1F71] font-black italic text-sm tracking-tight">VISA</span>
              </span>
              <span className="h-9 w-14 bg-white rounded-md flex items-center justify-center shadow" title="Mastercard">
                <span className="relative flex items-center">
                  <span className="w-6 h-6 rounded-full bg-[#EB001B]"></span>
                  <span className="w-6 h-6 rounded-full bg-[#F79E1B] -ml-2.5 mix-blend-multiply"></span>
                </span>
              </span>
              <span className="h-9 w-14 bg-white rounded-md flex items-center justify-center shadow" title="Cash on Delivery">
                <span className="text-green-700 font-black text-xs tracking-wide">COD</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright Bar */}
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 flex flex-col md:flex-row items-center justify-between gap-2 text-xs text-violet-300">
          <p>&copy; {new Date().getFullYear()} Aura Store. All rights reserved.</p>
          <p className="font-semibold text-violet-200">🚚 Cash on Delivery available across Pakistan</p>
        </div>
      </div>
    </footer>
  );
}
