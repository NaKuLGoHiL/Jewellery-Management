"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { photo } from "@/lib/photos";
import { Display } from "./display";

type Item = { id: string; label: string };

/**
 * Landing hero: a slowly turning ring of worn-jewellery thumbnails around a featured piece
 * hanging from a fine chain. The featured piece cycles on its own; hovering or focusing a
 * thumbnail brings it to the centre.
 */
export function OrbitHero({ items, title, caption }: { items: Item[]; title: string; caption: string }) {
  const [active, setActive] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!paused.current) setActive((a) => (a + 1) % items.length);
    }, 2600);
    return () => clearInterval(t);
  }, [items.length]);

  const n = items.length;
  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-[1500px] flex-col px-5 md:px-8">
        <h1 className="hero-rise relative z-10 pt-10 font-display text-[clamp(3rem,5.4vw,5.6rem)] leading-[0.95] text-ink md:absolute md:top-1/2 md:left-8 md:-translate-y-1/2 md:pt-0">
          <Display text={title} />
        </h1>

        {/* Orbit */}
        <div
          className="relative mx-auto my-10 aspect-square w-[min(92vw,560px)] md:absolute md:top-[48%] md:left-[60%] md:my-0 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[min(42vw,72svh,580px)] lg:left-1/2"
          onMouseEnter={() => (paused.current = true)}
          onMouseLeave={() => (paused.current = false)}
        >
          {/* fine chain the featured piece hangs from */}
          <svg aria-hidden viewBox="0 0 100 100" className="chain-draw absolute inset-0 size-full overflow-visible">
            <path pathLength={1} d="M33 -14 Q42 12 50 31 Q58 12 67 -14" fill="none" stroke="#b8925a" strokeWidth="0.22" />
          </svg>

          <div className="orbit-ring absolute inset-0">
            {items.map((it, i) => {
              const a = (i / n) * Math.PI * 2 - Math.PI / 2;
              const x = 50 + Math.cos(a) * 41;
              const y = 50 + Math.sin(a) * 41;
              const diamond = i % 2 === 1;
              return (
                <button
                  key={it.id}
                  type="button"
                  aria-label={`Show ${it.label}`}
                  aria-pressed={active === i}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  className="orbit-item absolute size-[16%] -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${x}%`, top: `${y}%`, ["--i" as string]: i }}
                >
                  <span className="orbit-counter block size-full">
                    <span
                      className={`block size-full overflow-hidden rounded-[26%] shadow-[0_10px_30px_-12px_rgba(40,30,20,0.35)] ring-ink/0 transition duration-500 ${
                        diamond ? "rotate-45" : ""
                      } ${active === i ? "scale-110 ring-2 ring-offset-2 ring-offset-ivory !ring-ink/70" : "hover:scale-105"}`}
                    >
                      <img
                        src={photo(it.id, 240, 240)}
                        alt=""
                        className={`size-full object-cover ${diamond ? "scale-[1.42] -rotate-45" : ""}`}
                      />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Featured piece */}
          <div className="absolute top-1/2 left-1/2 w-[28%] -translate-x-1/2 -translate-y-[44%]">
            <p
              key={`l${active}`}
              className="label-swap absolute -top-10 left-1/2 -translate-x-1/2 rounded-md bg-butter px-3 py-1.5 font-display text-[15px] whitespace-nowrap text-ink italic shadow-sm"
            >
              {items[active].label}
            </p>
            <div className="relative aspect-[3/4] overflow-hidden rounded-[1.6rem] bg-cream shadow-[0_30px_60px_-25px_rgba(40,30,20,0.45)]">
              {items.map((it, i) => (
                <img
                  key={it.id}
                  src={photo(it.id, 520, 700)}
                  alt={i === active ? it.label : ""}
                  aria-hidden={i !== active}
                  className={`absolute inset-0 size-full object-cover transition-[opacity,scale] duration-[900ms] ease-out ${
                    i === active ? "scale-100 opacity-100" : "scale-110 opacity-0"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Footer row */}
        <div className="relative z-10 mt-auto flex items-end justify-between gap-6 pb-8 text-[13px] leading-snug text-ink">
          <p className="max-w-[16rem]">{caption}</p>
          <p className="hidden items-center gap-2 text-[10px] font-medium tracking-[0.14em] text-muted uppercase sm:flex">
            <span className="scroll-cue relative h-4 w-2.5 rounded-full border border-current" aria-hidden />
            Scroll
          </p>
          <Link href="/#collections" className="nav-link font-display text-[13px] tracking-[0.06em] whitespace-nowrap uppercase">
            Explore collections ↳
          </Link>
        </div>
      </div>
    </section>
  );
}
