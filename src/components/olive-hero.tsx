/* eslint-disable @next/next/no-img-element */
import { EDITORIAL, photo } from "@/lib/photos";
import { PointerDepth } from "./motion";
import { SplitChars } from "./split-text";

/**
 * Olive catalog hero: centred model portrait with a giant Didone title laid over her.
 * Motion: the portrait unmasks upward while the title's letters rise out of their own
 * masks; the pointer moves title and portrait in opposite directions (depth); on scroll
 * the portrait lags, the title lifts away and the whole frame tucks into a rounded card.
 */
export function OliveHero({
  title,
  left,
  right,
  image = EDITORIAL.hero,
  children,
  size = "lg",
}: {
  title: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  image?: string;
  children?: React.ReactNode;
  size?: "lg" | "md";
}) {
  const tall = size === "lg";
  return (
    <section className="hero-scope relative overflow-hidden bg-olive text-butter">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="hero-glow absolute -inset-[20%] bg-[radial-gradient(40%_45%_at_50%_45%,rgba(244,241,222,0.16),transparent_70%)]" />
      </div>
      <PointerDepth
        className={`relative mx-auto flex max-w-[1500px] flex-col items-center px-5 md:px-8 ${
          tall ? "min-h-[560px] md:h-[calc(100svh-4rem)] md:max-h-[860px]" : "min-h-[440px] md:h-[560px]"
        }`}
      >
        {/* Portrait: position → pointer depth → scroll parallax → entrance mask */}
        <div
          className={`depth-far hero-portrait-move relative mt-8 w-[68%] sm:w-[46%] md:absolute md:bottom-0 md:mt-0 ${
            tall ? "md:top-10 md:w-[30%]" : "md:top-8 md:w-[26%]"
          }`}
        >
          <div className="hero-portrait h-full overflow-hidden bg-olive">
            <img
              src={photo(image, 900, 1200)}
              alt="Model wearing Aurum gold jewellery"
              className="aspect-[3/4] h-full w-full object-cover object-[50%_20%] mix-blend-multiply md:aspect-auto"
            />
          </div>
        </div>

        {/* Giant title */}
        <h1
          className={`pointer-events-none relative z-10 -mt-[0.55em] w-full text-center font-display leading-[0.8] tracking-[0.01em] uppercase md:absolute md:inset-x-0 md:mt-0 md:whitespace-nowrap ${
            tall
              ? "text-[clamp(2.6rem,13vw,13rem)] md:top-1/2 md:-translate-y-[10%]"
              : "text-[clamp(2.4rem,11vw,10rem)] md:top-1/2 md:-translate-y-[5%]"
          }`}
        >
          <span className="depth-near hero-title-move block">
            <SplitChars text={title} delay={350} step={tall ? 55 : 40} />
          </span>
        </h1>

        {/* Side notes */}
        <div className="hero-notes-move relative z-10 mt-6 mb-8 flex w-full flex-col gap-4 text-[13px] leading-relaxed text-butter/85 sm:flex-row sm:justify-between md:absolute md:inset-x-8 md:bottom-10 md:my-0 md:w-auto md:items-end">
          <div className="hero-note max-w-[15rem]">{left}</div>
          <div className="hero-note max-w-[15rem] sm:text-right" style={{ ["--d" as string]: "1150ms" }}>
            {right}
          </div>
        </div>
        {children}
      </PointerDepth>
    </section>
  );
}
