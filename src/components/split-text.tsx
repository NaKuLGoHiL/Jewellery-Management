import { Fragment } from "react";

/** Splits text into words that rise into place one after another. */
export function SplitWords({ text, delay = 0, step = 70 }: { text: string; delay?: number; step?: number }) {
  const words = text.split(" ");
  return (
    <span aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span aria-hidden className="word-mask">
            <span className="word-rise" style={{ ["--d" as string]: `${delay + i * step}ms` }}>
              {w}
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** Splits text into characters that rise out of a mask one after another (on load). */
export function SplitChars({ text, delay = 0, step = 45 }: { text: string; delay?: number; step?: number }) {
  let n = 0;
  return (
    <span aria-label={text}>
      {text.split(" ").map((word, wi) => (
        <Fragment key={wi}>
          {wi > 0 && " "}
          <span aria-hidden className="char-word">
            {[...word].map((ch, ci) => (
              <span key={ci} className="char-mask">
                <span className="char-rise" style={{ ["--d" as string]: `${delay + n * step}ms`, ["--k" as string]: n++ }}>
                  {ch}
                </span>
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * Words that light up one by one as the heading scrolls through the viewport
 * (scroll-driven; static text where unsupported).
 */
export function ScrubWords({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <span aria-label={text} className="scrub">
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span aria-hidden className="scrub-word" style={{ ["--i" as string]: i, ["--n" as string]: words.length }}>
            {w}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
