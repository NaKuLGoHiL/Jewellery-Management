/**
 * Editorial serif heading text: each line's first letter is set in italic, the rest upright
 * ("*M*ade by hand, *w*orn every day."). Lines split on "\n".
 */
export function Display({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <span key={i} className="block">
          <em className="italic">{line.charAt(0)}</em>
          {line.slice(1)}
          {i < lines.length - 1 && " "}
        </span>
      ))}
    </>
  );
}

/** Small uppercase label used across the storefront. */
export const label = "text-[11px] font-medium tracking-[0.14em] uppercase";
