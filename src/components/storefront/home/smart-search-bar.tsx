"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Mic, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { VoiceSearch } from "@/components/storefront/voice-search";

/**
 * SmartSearchBar — always-visible homepage search strip.
 *
 * Shows two key differentiators at a glance:
 *   • Roman Urdu support  — customers can type "school bag", "school beg",
 *     "acha bag", "bachon ka bag" — whatever feels natural.
 *   • Voice search        — one tap of the mic and speak your query.
 *
 * Cycling placeholder hints nudge customers toward both features without
 * needing any extra explanation.
 */

const HINTS = [
  { text: "school bag dhundo…",         tag: "Roman Urdu" },
  { text: "Search by voice 🎤",          tag: "Voice" },
  { text: "bachon ka backpack…",         tag: "Roman Urdu" },
  { text: "laptop bag for office…",      tag: "English" },
  { text: "pani ki bottle…",             tag: "Roman Urdu" },
  { text: "Say it, we'll find it 🎤",    tag: "Voice" },
  { text: "travel bag achi wali…",       tag: "Roman Urdu" },
];

const EASE = [0.16, 1, 0.3, 1] as const;

export function SmartSearchBar() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [hintIdx, setHintIdx] = useState(0);
  const [focused, setFocused] = useState(false);

  // Cycle hints every 2.8 s when the input is empty and not focused.
  useState(() => {
    const id = setInterval(() => {
      setHintIdx((n) => (n + 1) % HINTS.length);
    }, 2800);
    return () => clearInterval(id);
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function handleVoice(text: string) {
    setQuery(text);
    router.push(`/search?q=${encodeURIComponent(text)}`);
  }

  const hint = HINTS[hintIdx];

  return (
    <div className="w-full">
      {/* ── Feature badges ─────────────────────────────────────────── */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-world/30 bg-world/8 px-3 py-1 text-[0.6875rem] font-semibold tracking-[0.06em] text-world uppercase">
          <Search className="size-3" aria-hidden="true" />
          Roman Urdu search
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-world/30 bg-world/8 px-3 py-1 text-[0.6875rem] font-semibold tracking-[0.06em] text-world uppercase">
          <Mic className="size-3" aria-hidden="true" />
          Voice search
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-sunk px-3 py-1 text-[0.6875rem] font-medium tracking-[0.04em] text-muted-foreground">
          <Sparkles className="size-3" aria-hidden="true" />
          Pakistan ka pehla smart store
        </span>
      </div>

      {/* ── Search bar ─────────────────────────────────────────────── */}
      <form
        onSubmit={submit}
        role="search"
        aria-label="Smart product search"
        className="relative"
      >
        {/* Glow ring when focused */}
        <div
          className={`
            pointer-events-none absolute -inset-[3px] rounded-[18px] transition-opacity duration-300
            ${focused ? "opacity-100" : "opacity-0"}
            bg-gradient-to-r from-world/40 via-world/20 to-world/40 blur-[6px]
          `}
          aria-hidden="true"
        />

        <div
          className={`
            relative flex items-center gap-2 rounded-2xl border bg-[var(--paper-raised)] px-4 py-3
            shadow-[0_4px_24px_-8px_rgba(23,18,11,0.12)] transition-[border-color,box-shadow] duration-300
            ${focused ? "border-world/60 shadow-[0_6px_32px_-8px_rgba(23,18,11,0.18)]" : "border-border"}
          `}
        >
          {/* Search icon */}
          <Search
            className="size-5 shrink-0 text-muted-foreground/70 transition-colors duration-300"
            style={{ color: focused ? "var(--world)" : undefined }}
            aria-hidden="true"
          />

          {/* Input with animated placeholder */}
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              aria-label="Search products in English or Roman Urdu"
              className="w-full bg-transparent text-[1rem] text-foreground outline-none placeholder:text-transparent"
              placeholder=" "
              autoComplete="off"
            />

            {/* Animated hint — only shown when input is empty */}
            {!query && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 flex items-center overflow-hidden"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={hintIdx}
                    initial={{ y: 14, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -14, opacity: 0 }}
                    transition={{ duration: 0.38, ease: EASE }}
                    className="block whitespace-nowrap text-[1rem] text-muted-foreground/55"
                  >
                    {hint?.text}
                  </motion.span>
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Divider */}
          <span className="h-5 w-px shrink-0 bg-border" aria-hidden="true" />

          {/* Voice search */}
          <VoiceSearch
            onTranscript={handleVoice}
            className="size-10"
          />

          {/* Submit */}
          <button
            type="submit"
            aria-label="Search"
            className="btn-tactile inline-flex h-9 shrink-0 items-center gap-2 rounded-xl bg-ink px-4 text-[0.75rem] font-semibold tracking-[0.08em] text-[#f2efe9] uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
            disabled={!query.trim()}
          >
            <span className="hidden sm:inline">Search</span>
            <Search className="size-3.5 sm:hidden" aria-hidden="true" />
          </button>
        </div>

        {/* ── Hint chips below the bar ───────────────────────────── */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[0.6875rem] text-muted-foreground/60">Try:</span>
          {["school bag", "laptop bag", "pani ki bottle", "bachon ka lunch box", "office wallet"].map(
            (chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQuery(chip);
                  router.push(`/search?q=${encodeURIComponent(chip)}`);
                }}
                className="rounded-full border border-border bg-paper-sunk px-3 py-1 text-[0.6875rem] text-muted-foreground transition-colors hover:border-world/50 hover:bg-world/5 hover:text-world"
              >
                {chip}
              </button>
            )
          )}
        </div>
      </form>
    </div>
  );
}
