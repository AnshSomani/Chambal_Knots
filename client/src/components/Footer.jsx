import { Link } from 'react-router-dom';
import { MapPin, Mail, Heart } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-sand bg-charcoal text-linen/90">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
        <div>
          <h3 className="font-display text-2xl font-bold text-white">Chambal Knots</h3>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-linen/70">
            Slow, small-batch handmade crochet stitched with natural cotton yarn in Kota,
            Rajasthan. Every piece carries the warmth of human hands.
          </p>
        </div>

        <div>
          <h4 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-terracotta-light">
            Explore
          </h4>
          <ul className="mt-4 space-y-2.5 text-sm text-linen/75">
            <li>
              <Link to="/shop" className="transition hover:text-white">
                Shop All Pieces
              </Link>
            </li>
            <li>
              <Link to="/shop?fulfillment_type=READY_TO_SHIP" className="transition hover:text-white">
                Ready to Ship
              </Link>
            </li>
            <li>
              <Link to="/shop?fulfillment_type=MADE_TO_ORDER" className="transition hover:text-white">
                Made to Order
              </Link>
            </li>
            <li>
              <Link to="/orders" className="transition hover:text-white">
                Track Your Order
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-terracotta-light">
            Studio
          </h4>
          <ul className="mt-4 space-y-2.5 text-sm text-linen/75">
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-terracotta-light" />
              Kota, Rajasthan, India
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-terracotta-light" />
              <a
                href="mailto:amitasomani11@gmail.com"
                className="transition hover:text-white hover:underline"
              >
                amitasomani11@gmail.com
              </a>
            </li>
            <li className="text-xs text-linen/55">
              Ships pan-India · Gentle cold hand wash recommended
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-linen/50 sm:flex-row sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Chambal Knots. All rights reserved.</span>
          <span className="inline-flex items-center gap-1">
            Crocheted with <Heart className="h-3 w-3 fill-terracotta-light text-terracotta-light" /> in Kota
          </span>
        </div>
      </div>
    </footer>
  );
}
