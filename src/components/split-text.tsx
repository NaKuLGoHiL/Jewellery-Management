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
