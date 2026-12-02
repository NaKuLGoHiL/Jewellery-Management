"use client";

import { useState, ViewTransition } from "react";
import { ProductArt } from "./product-art";

/** Product photos with thumbnail switching and a hover magnifier. */
export function ProductGallery({
  images,
  name,
  kind,
  metal,
  slug,
}: {
  slug: string;
  images: { url: string; alt: string | null }[];
  name: string;
  kind: string;
  metal: string;
}) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const current = images[active];

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 && (
        <div className="flex gap-3 md:flex-col">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl ring-2 transition duration-300 ${
                i === active ? "ring-gold-500" : "opacity-70 ring-transparent hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <ViewTransition name={`product-${slug}`} share="morph" default="none">
      <div
        className="relative aspect-square flex-1 cursor-zoom-in overflow-hidden rounded-3xl bg-cream ring-1 ring-line/60"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current.url}
            src={current.url}
            alt={current.alt ?? name}
            className="animate-blur-in h-full w-full object-cover transition-transform duration-300 ease-out"
            style={zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
        ) : (
          <ProductArt kind={kind} metal={metal} className="h-full w-full" />
        )}
        {images.length > 1 && (
          <span className="pointer-events-none absolute right-4 bottom-4 rounded-full bg-white/85 px-3 py-1 text-[11px] text-muted backdrop-blur">
            {active + 1} / {images.length} · hover to zoom
          </span>
        )}
      </div>
      </ViewTransition>
    </div>
  );
}
