"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type ShowcaseItem = {
  slug: string;
  name: string;
  image: string | null;
  price: string;
  spec: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Pinned two-panel showcase. On desktop the section is several screens tall and its panels
 * stick while scrolling steps through the pieces: the caramel card shows the current piece
 * with its price; the black stage slides a carousel of all pieces. On mobile the dots switch.
 */
export function Showcase({ items }: { items: ShowcaseItem[] }) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const n = items.length;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 768px)");
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!wide.matches) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = Math.min(Math.max(-r.top / Math.max(span, 1), 0), 0.9999);
      setActive(Math.floor(p * n));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [n]);

  const go = (i: number) => {
    const el = ref.current;
    if (el && window.matchMedia("(min-width: 768px)").matches) {
      const span = el.offsetHeight - window.innerHeight;
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + ((i + 0.5) / n) * span, behavior: "smooth" });
    } else setActive(i);
  };

  const cur = items[active];
  return (
    <section ref={ref} className="relative md:h-[420svh]" aria-label="Featured pieces">
      <div className="px-3 md:sticky md:top-16 md:h-[calc(100svh-4rem)] md:px-5 md:py-4">
        <div className="grid h-full gap-2 md:grid-cols-2">
          {/* Caramel card: current piece */}
          <div className="relative flex min-h-[560px] flex-col items-center overflow-hidden rounded-2xl bg-[linear-gradient(180deg,#2a1e14_0%,#5c432b_38%,#8a6a47_100%)] px-6 pt-8 pb-8 text-butter">
            <div aria-hidden className="absolute inset-x-0 top-[22%] h-1/2 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(255,226,180,0.28),transparent_70%)]" />
            <p key={`n${active}`} className="swap-in relative font-display text-[1.7rem]">
              {cur.name.split(" ")[0]}.
            </p>
            <div className="relative my-auto aspect-[4/5] w-[min(62%,340px)]">
              {items.map((it, i) => (
                <div
                  key={it.slug}
                  aria-hidden={i !== active}
                  className={`absolute inset-0 overflow-hidden rounded-xl shadow-[0_40px_60px_-30px_rgba(0,0,0,0.7)] transition-[opacity,translate,scale] duration-700 ease-out ${
                    i === active ? "translate-y-0 scale-100 opacity-100" : i < active ? "-translate-y-6 scale-95 opacity-0" : "translate-y-6 scale-95 opacity-0"
                  }`}
                >
                  {it.image && <img src={it.image} alt={i === active ? it.name : ""} className="size-full object-cover" />}
                </div>
              ))}
            </div>
            <div className="relative flex items-center gap-1.5">
              <Link
                href={`/shop/${cur.slug}`}
                transitionTypes={["nav-forward"]}
                className="rounded-full bg-butter/90 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-ink uppercase transition hover:bg-butter"
              >
                View piece
              </Link>
              <span className="rounded-full bg-butter/90 px-3 py-1.5 text-[10px] font-semibold text-ink tabular-nums">{cur.price}</span>
            </div>
            <p className="relative mt-3 text-[12px] text-butter/85">{cur.spec}</p>
          </div>

          {/* Black stage: carousel */}
          <div className="relative flex min-h-[460px] flex-col items-center overflow-hidden rounded-2xl bg-[#0b0b0a] px-6 pt-8 pb-8 text-butter">
            <p className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[9px] font-semibold tracking-[0.14em] uppercase">
              <span className="size-1.5 rounded-full border border-current" aria-hidden />
              <span className="hidden md:inline">Scroll to explore</span>
              <span className="md:hidden">Tap to explore</span>
            </p>
            <div className="relative my-auto h-[52%] min-h-[240px] w-full">
              {["top-0 left-[18%]", "top-0 right-[18%]", "bottom-0 left-[18%]", "bottom-0 right-[18%]"].map((pos) => (
                <span key={pos} aria-hidden className={`absolute ${pos} text-[11px] text-white/25`}>
                  +
                </span>
              ))}
              {items.map((it, i) => {
                const d = i - active;
                const far = Math.abs(d) > 1;
                return (
                  <button
                    key={it.slug}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Show ${it.name}`}
                    tabIndex={far ? -1 : 0}
                    className="absolute top-1/2 left-1/2 aspect-[3/4] h-[78%] overflow-hidden rounded-xl transition-[translate,scale,opacity] duration-700 ease-out"
                    style={{
                      translate: `calc(-50% + ${d * 105}%) -50%`,
                      scale: d === 0 ? "1" : "0.55",
                      opacity: far ? 0 : d === 0 ? 1 : 0.45,
                    }}
                  >
                    {it.image && <img src={it.image} alt="" className="size-full object-cover" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] font-medium tracking-[0.16em] text-white/60 uppercase tabular-nums">
              {pad(active + 1)} / {pad(n)} — {cur.name}
            </p>
            <div className="mt-6 flex gap-1">
              {items.map((it, i) => (
                <button
                  key={it.slug}
                  type="button"
                  aria-label={`Go to ${it.name}`}
                  onClick={() => go(i)}
                  className="grid size-6 place-items-center"
                >
                  <span className={`size-1 rounded-full transition ${i === active ? "scale-150 bg-white" : "bg-white/35"}`} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
