"use client";

import { Mic, Search, Zap } from "lucide-react";
import { SmartSearchBar } from "./smart-search-bar";

/**
 * SearchFeatureStrip — a full-width section placed just below the hero.
 *
 * Purpose: immediately signal to every visitor that this shop is different.
 * Three icon-cards on the right summarise the three pillars:
 *   1. English + Roman Urdu
 *   2. Voice search
 *   3. Instant results
 *
 * The SmartSearchBar on the left is always visible — no click required to
 * see it. Customers can start searching the moment they read the page.
 */
export function SearchFeatureStrip() {
  return (
    <section
      aria-labelledby="search-strip-title"
      className="border-b border-border bg-gradient-to-br from-[var(--paper)] via-[var(--paper-raised)] to-[var(--paper)] py-14 md:py-16"
    >
      <div className="shell grid gap-10 lg:grid-cols-12 lg:gap-16">
        {/* ── Left: headline + bar ─────────────────────────────────── */}
        <div className="lg:col-span-7">
          <p className="t-eyebrow mb-3 text-world">Pakistan ka pehla smart search</p>
          <h2
            id="search-strip-title"
            className="t-h2 mb-2 leading-tight"
          >
            Dhundo jaise{" "}
            <span className="text-world">bolte ho.</span>
          </h2>
          <p className="t-lede mb-7 max-w-[46ch] text-muted-foreground">
            Type in English, Roman Urdu, or just tap the mic and speak —
            our search understands you either way.
          </p>

          <SmartSearchBar />
        </div>

        {/* ── Right: feature cards ─────────────────────────────────── */}
        <div className="flex flex-col justify-center gap-4 lg:col-span-5">
          {[
            {
              icon: Search,
              title: "Roman Urdu supported",
              body: "\"school bag\", \"bachon ka bag\", \"acha wala bag\" — type however feels natural. We get it.",
              accent: "bg-world/8 border-world/20",
              iconColor: "text-world",
            },
            {
              icon: Mic,
              title: "Voice search",
              body: "Tap the mic, say what you need. No spelling needed — just speak.",
              accent: "bg-world/8 border-world/20",
              iconColor: "text-world",
            },
            {
              icon: Zap,
              title: "Instant results",
              body: "Every search returns live stock — no empty shelves, no dead links.",
              accent: "bg-paper-sunk border-border",
              iconColor: "text-muted-foreground",
            },
          ].map(({ icon: Icon, title, body, accent, iconColor }) => (
            <div
              key={title}
              className={`flex items-start gap-4 rounded-xl border p-4 ${accent}`}
            >
              <span
                className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--paper-raised)] shadow-sm ${iconColor}`}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[0.9375rem] font-semibold leading-snug">{title}</p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
