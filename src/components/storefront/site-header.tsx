"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, Search, ShoppingBag, Heart, X, ArrowRight } from "lucide-react";
import { VoiceSearch } from "./voice-search";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { cn } from "@/lib/utils";
import { LogoLockup, Monogram } from "@/components/brand/logo";
import { useCart } from "@/lib/store/cart";
import { useAudience } from "@/lib/store/audience";
import { AudiencePicker } from "./audience-switcher";
import { AUDIENCES, HOUSEHOLD, LADDER, type AudienceId } from "@/lib/domain/audience";
import { CATEGORY_BY_SLUG } from "@/data/taxonomy";
import { formatPKR } from "@/lib/format";
import { COMMERCE } from "@/lib/site";

export interface MegaFeature {
  slug: string;
  name: string;
  price: number;
  image: string;
  alt: string;
}

/** Categories that actually have stock, per audience — resolved on the server. */
export type AudienceNav = Record<
  string,
  { categorySlugs: string[]; count: number; feature: MegaFeature | null }
>;

const EASE = [0.16, 1, 0.3, 1] as const;

/* ------------------------------------------------------------------ */
/* Announcement                                                        */
/* ------------------------------------------------------------------ */

const ANNOUNCEMENTS = [
  "Cash on delivery across Pakistan.",
  `Free delivery over ${formatPKR(COMMERCE.freeDeliveryThreshold)}.`,
  `${COMMERCE.returnWindowDays}-day returns on unused items.`,
];

export function AnnouncementBar() {
  const [i, setI] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % ANNOUNCEMENTS.length), 4800);
    return () => window.clearInterval(t);
  }, [reduced]);

  return (
    <div className="surface-ink relative z-50 overflow-hidden">
      <div className="shell flex h-9 items-center justify-center">
        <div className="relative h-4 w-full max-w-md overflow-hidden text-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={i}
              className="t-index absolute inset-0 text-[0.6875rem] text-[#f2efe9]/80"
              initial={reduced ? false : { y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? undefined : { y: -16, opacity: 0 }}
              transition={{ duration: 0.42, ease: EASE }}
            >
              {ANNOUNCEMENTS[i]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

/**
 * The navigation IS the audience ladder.
 *
 * Categories do not sit at the top level any more — wallets, handbags and
 * stationery mean different things to a teenager and to a father, so they live
 * inside the person you are shopping for. Hovering a stage previews its
 * categories; clicking it switches the whole shop to that person.
 */
export function SiteHeader({ nav }: { nav: AudienceNav }) {
  const pathname = usePathname();
  const router = useRouter();
  const { totals, openCart, registerCartTarget, addPulse } = useCart();
  const { audience, setAudience } = useAudience();

  const reduced = useReducedMotion();
  const [condensed, setCondensed] = useState(false);
  const [openId, setOpenId] = useState<AudienceId | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const cartBtnRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const inlineSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => registerCartTarget(cartBtnRef.current), [registerCartTarget]);

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 220, damping: 40, mass: 0.4 });

  useEffect(() => {
    const onScroll = () => setCondensed(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close mega-menu on navigation.
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setOpenId(null);
    setMobileOpen(false);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
      // "/" focuses the search bar (common convention)
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inlineSearchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenId(null), 140);
  };
  const cancelClose = () => window.clearTimeout(closeTimer.current);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    inlineSearchRef.current?.blur();
  }

  function clearAudience() {
    setAudience(null);
    setOpenId(null);
    router.push("/shop");
  }

  function pick(id: AudienceId) {
    setAudience(id);
    setOpenId(null);
    router.push(`/for/${id}`);
  }

  const NavItem = ({ id }: { id: AudienceId }) => {
    const a = AUDIENCES.find((x) => x.id === id)!;
    const active = audience === id || pathname === `/for/${id}`;
    return (
      <li onMouseEnter={() => { cancelClose(); setOpenId(id); }}>
        <button
          type="button"
          onClick={() => pick(id)}
          onFocus={() => setOpenId(id)}
          data-active={active}
          aria-expanded={openId === id}
          className={cn(
            "nav-link inline-flex items-center py-2 text-[0.875rem] leading-none font-medium",
            "tracking-[0.045em] whitespace-nowrap uppercase transition-colors duration-300",
            active ? "text-world" : "text-foreground/75 hover:text-foreground"
          )}
        >
          {a.label}
        </button>
      </li>
    );
  };

  return (
    <>
      <AnnouncementBar />

      <header
        className={cn(
          "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-500",
          condensed
            ? "border-border bg-[var(--paper-raised)]/92 shadow-[0_1px_24px_-12px_rgba(23,18,11,0.28)] backdrop-blur-md"
            : "border-border/45 bg-[var(--paper-raised)]"
        )}
        onMouseLeave={scheduleClose}
      >
        {/* ── Top row: logo · nav · icons ───────────────────────── */}
        <div className="shell">
          <div
            className={cn(
              "flex items-center justify-between gap-4 transition-[height] duration-500",
              condensed ? "h-[52px]" : "h-[64px]"
            )}
          >
            {/* Logo + mobile menu trigger */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="-ml-2 grid size-10 place-items-center rounded-md transition-colors hover:bg-paper-sunk lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <Link href="/" className="shrink-0" aria-label="LITTLE / BIG — home">
                <LogoLockup size={condensed ? "sm" : "md"} className="transition-all duration-500" />
              </Link>
            </div>

            {/* Desktop nav */}
            <nav aria-label="Shop by who it is for" className="hidden xl:block">
              <ul className="flex items-center gap-7">
                {LADDER.map((a) => <NavItem key={a.id} id={a.id} />)}
                <li aria-hidden="true" className="h-3.5 w-px bg-foreground/15" />
                {HOUSEHOLD.map((a) => <NavItem key={a.id} id={a.id} />)}
                <li onMouseEnter={() => setOpenId(null)}>
                  <button
                    type="button"
                    onClick={clearAudience}
                    data-active={pathname === "/shop" && !audience}
                    className={cn(
                      "nav-link inline-flex items-center py-2 text-[0.875rem] leading-none font-medium",
                      "tracking-[0.045em] whitespace-nowrap uppercase transition-colors duration-300",
                      pathname === "/shop" && !audience
                        ? "text-world"
                        : "text-foreground/75 hover:text-foreground"
                    )}
                  >
                    All
                  </button>
                </li>
              </ul>
            </nav>

            {/* Right icons: wishlist + cart */}
            <div className="flex items-center gap-1">
              <Link
                href="/wishlist"
                aria-label="Wishlist"
                className="hidden size-10 place-items-center rounded-md transition-colors hover:bg-paper-sunk sm:grid"
              >
                <Heart className="size-[18px]" />
              </Link>
              <button
                ref={cartBtnRef}
                type="button"
                onClick={openCart}
                aria-label={`Open your bag — ${totals.itemCount} item${totals.itemCount === 1 ? "" : "s"}`}
                className="relative grid size-10 place-items-center rounded-md transition-colors hover:bg-paper-sunk"
              >
                <ShoppingBag className="size-[18px]" />
                <AnimatePresence>
                  {totals.itemCount > 0 && (
                    <motion.span
                      key={`badge-${addPulse}`}
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: [0.4, 1.28, 1], opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{ duration: 0.44, ease: EASE, times: [0, 0.6, 1] }}
                      className="absolute top-1 right-0.5 grid min-w-[18px] place-items-center rounded-full bg-world px-1 text-[0.625rem] font-semibold text-white tabular-nums"
                    >
                      {totals.itemCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>
        </div>

        {/* ── Always-visible search bar ──────────────────────────── */}
        <div className={cn(
          "border-t transition-[border-color] duration-500",
          condensed ? "border-border/60" : "border-border/30"
        )}>
          <div className="shell py-2">
            <form
              onSubmit={submitSearch}
              role="search"
              aria-label="Search products"
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2",
                "transition-[border-color,box-shadow,background-color] duration-300",
                searchFocused
                  ? "border-world/50 bg-[var(--paper-raised)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--world)_12%,transparent)]"
                  : "border-border bg-paper-sunk hover:border-border/80 hover:bg-[var(--paper-raised)]"
              )}
            >
              {/* Search icon */}
              <Search
                className={cn(
                  "size-4 shrink-0 transition-colors duration-300",
                  searchFocused ? "text-world" : "text-muted-foreground/60"
                )}
                aria-hidden="true"
              />

              {/* Input */}
              <input
                ref={inlineSearchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder='Search in English or Roman Urdu — "school bag", "bachon ka bag", "laptop wala"…'
                aria-label="Search products in English or Roman Urdu"
                className="min-w-0 flex-1 bg-transparent text-[0.8125rem] text-foreground outline-none placeholder:text-muted-foreground/50"
              />

              {/* Roman Urdu badge */}
              <span
                aria-label="Roman Urdu supported"
                className="hidden shrink-0 items-center gap-1 rounded-full border border-world/30 bg-world/8 px-2.5 py-0.5 text-[0.5625rem] font-bold tracking-[0.07em] text-world uppercase sm:inline-flex"
              >
                Roman ✓
              </span>

              {/* Divider */}
              <span className="h-4 w-px shrink-0 bg-border/60" aria-hidden="true" />

              {/* Voice search */}
              <VoiceSearch
                onTranscript={(text) => {
                  setQuery(text);
                  router.push(`/search?q=${encodeURIComponent(text)}`);
                }}
              />

              {/* Submit button — appears when typing */}
              <AnimatePresence>
                {query.trim() && (
                  <motion.button
                    type="submit"
                    aria-label="Go"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.18 }}
                    className="btn-tactile shrink-0 rounded-lg bg-ink px-3 py-1.5 text-[0.6875rem] font-semibold tracking-[0.08em] text-[#f2efe9] uppercase"
                  >
                    Go
                  </motion.button>
                )}
              </AnimatePresence>
            </form>
          </div>
        </div>

        {/* Scroll progress bar */}
        {!reduced && (
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-0 -bottom-px h-px origin-left bg-world"
            style={{ scaleX: progress }}
          />
        )}

        {/* Mega menu */}
        <AnimatePresence>
          {openId && (
            <motion.div
              key={openId}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EASE }}
              data-audience={openId}
              onMouseEnter={cancelClose}
              className="absolute inset-x-0 top-full hidden border-b border-border bg-[var(--paper-raised)] shadow-[0_24px_48px_-32px_rgba(18,22,28,0.35)] xl:block"
            >
              <MegaPanel id={openId} nav={nav} onPick={pick} />
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} nav={nav} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Mega panel                                                          */
/* ------------------------------------------------------------------ */

function MegaPanel({
  id,
  nav,
  onPick,
}: {
  id: AudienceId;
  nav: AudienceNav;
  onPick: (id: AudienceId) => void;
}) {
  const a = AUDIENCES.find((x) => x.id === id)!;
  const entry = nav[id];
  const cats = (entry?.categorySlugs ?? [])
    .map((s) => CATEGORY_BY_SLUG.get(s))
    .filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <div className="shell grid grid-cols-12 gap-10 py-9">
      <div className="col-span-3">
        <p className="t-eyebrow text-world">{a.label}</p>
        <p className="t-index mt-1.5 text-muted-foreground">{a.band}</p>
        <p className="t-lede mt-4 max-w-[26ch] text-[0.9375rem]">{a.headline}</p>
        <button
          type="button"
          onClick={() => onPick(id)}
          className="mt-5 inline-flex items-center gap-2 text-[0.8125rem] font-medium underline-offset-4 hover:underline"
        >
          Shop {a.label}
          {entry ? ` (${entry.count})` : ""}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="col-span-5">
        <p className="t-eyebrow mb-4 text-muted-foreground">Categories</p>
        <ul className="grid grid-cols-2 gap-x-8 gap-y-1">
          {cats.map((c) => (
            <li key={c.id}>
              <Link
                href={`/for/${id}?category=${c.slug}`}
                className="block py-[0.3125rem] text-[0.875rem] text-foreground/85 transition-colors hover:text-world"
              >
                {c.name}
              </Link>
            </li>
          ))}
          {cats.length === 0 && (
            <li className="text-[0.875rem] text-muted-foreground">
              Nothing in stock for this stage yet.
            </li>
          )}
        </ul>
      </div>

      {entry?.feature && (
        <div className="col-span-4">
          <p className="t-eyebrow mb-3 text-muted-foreground">Start here</p>
          {/* Portrait, matching the 4:5 every product render is shot at. The
              card used to be a 168px-tall letterbox over that portrait, which
              cropped away roughly four fifths of the bag — the panel's one
              picture was showing the top of a backpack and nothing else. */}
          <Link
            href={`/products/${entry.feature.slug}`}
            className="group/f flex items-center gap-4"
          >
            <div className="w-[104px] shrink-0 overflow-hidden rounded-md ring-1 ring-black/[0.06]">
              {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size flyout thumb */}
              <img
                src={entry.feature.image}
                alt={entry.feature.alt}
                width={420}
                height={525}
                loading="lazy"
                className="aspect-4/5 w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/f:scale-[1.05]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[0.9375rem] leading-snug font-medium group-hover/f:text-world">
                {entry.feature.name}
              </p>
              <p className="mt-1.5 text-[0.875rem] text-muted-foreground" data-numeric>
                {formatPKR(entry.feature.price)}
              </p>
              <span className="t-index mt-3 inline-flex items-center gap-1.5 text-world">
                View
                <ArrowRight
                  className="size-3 transition-transform duration-400 group-hover/f:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile menu                                                         */
/* ------------------------------------------------------------------ */

function MobileMenu({
  open,
  onClose,
  nav,
}: {
  open: boolean;
  onClose: () => void;
  nav: AudienceNav;
}) {
  const { audience } = useAudience();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const cats = audience
    ? (nav[audience]?.categorySlugs ?? [])
        .map((s) => CATEGORY_BY_SLUG.get(s))
        .filter((c): c is NonNullable<typeof c> => !!c)
    : [];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[60] bg-ink/40 xl:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-y-0 left-0 z-[61] flex w-[min(88vw,25rem)] flex-col bg-[var(--paper-raised)] outline-none xl:hidden"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.42, ease: EASE }}
          >
            <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-border px-5">
              <Monogram className="h-5 w-5" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="-mr-2 grid size-10 place-items-center rounded-md hover:bg-paper-sunk"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
              <AudiencePicker onPick={onClose} />

              {cats.length > 0 && (
                <div className="mt-8">
                  <p className="t-index mb-3 text-muted-foreground">Categories</p>
                  <ul>
                    {cats.map((c) => (
                      <li key={c.id}>
                        <Link
                          href={`/for/${audience}?category=${c.slug}`}
                          onClick={onClose}
                          className="block border-b border-border/60 py-3 text-[0.9375rem]"
                        >
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-8 border-t border-border pt-5">
                <ul className="space-y-1">
                  {[
                    ["Shop everything", "/shop"],
                    ["Our story", "/about"],
                    ["Track an order", "/track"],
                    ["Delivery & returns", "/delivery-returns"],
                    ["Contact", "/contact"],
                    ["Wishlist", "/wishlist"],
                  ].map(([label, href]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onClose}
                        className="block py-2 text-[0.875rem] text-muted-foreground"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
