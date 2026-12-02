// Line-art placeholders used until real product photography is uploaded.

const stroke = { fill: "none", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function Art({ kind, metal }: { kind: string; metal: string }) {
  const c = metal === "SILVER" ? "#8f8f96" : metal === "PLATINUM" ? "#7c8794" : "#b8913a";
  const gem = "#e8eef5";
  switch (kind) {
    case "rings":
      return (
        <g stroke={c} {...stroke}>
          <ellipse cx="100" cy="118" rx="38" ry="40" />
          <ellipse cx="100" cy="118" rx="30" ry="32" />
          <path d="M86 80 L100 62 L114 80 Z" fill={gem} />
          <path d="M86 80 L100 88 L114 80 M100 62 L100 88" />
        </g>
      );
    case "necklaces":
      return (
        <g stroke={c} {...stroke}>
          <path d="M45 50 C 50 120, 150 120, 155 50" />
          <path d="M55 50 C 62 108, 138 108, 145 50" strokeDasharray="1 6" />
          <path d="M100 112 L88 128 L100 150 L112 128 Z" fill={gem} />
        </g>
      );
    case "earrings":
      return (
        <g stroke={c} {...stroke}>
          {[70, 130].map((x) => (
            <g key={x}>
              <circle cx={x} cy="60" r="6" />
              <path d={`M${x} 66 L${x} 86`} />
              <path d={`M${x} 86 C ${x - 18} 110, ${x - 14} 140, ${x} 146 C ${x + 14} 140, ${x + 18} 110, ${x} 86 Z`} fill={gem} />
            </g>
          ))}
        </g>
      );
    case "bangles":
      return (
        <g stroke={c} {...stroke}>
          <ellipse cx="92" cy="104" rx="48" ry="44" />
          <ellipse cx="108" cy="104" rx="48" ry="44" />
          <ellipse cx="100" cy="104" rx="40" ry="36" strokeDasharray="2 5" />
        </g>
      );
    default: // pendants & others
      return (
        <g stroke={c} {...stroke}>
          <path d="M60 40 Q100 80 140 40" />
          <circle cx="100" cy="72" r="5" />
          <path d="M100 77 L72 110 L100 156 L128 110 Z" fill={gem} />
          <path d="M72 110 L128 110 M86 110 L100 156 L114 110 M86 110 L100 77 L114 110" />
        </g>
      );
  }
}

export function ProductArt({ kind, metal, className = "" }: { kind: string; metal: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={`${kind} illustration`}>
      <rect width="200" height="200" fill="#f3ede3" />
      <Art kind={kind} metal={metal} />
    </svg>
  );
}

export function ProductImage({
  src,
  alt,
  kind,
  metal,
  className = "",
}: {
  src?: string | null;
  alt: string;
  kind: string;
  metal: string;
  className?: string;
}) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={`object-cover ${className}`} />;
  }
  return <ProductArt kind={kind} metal={metal} className={className} />;
}
