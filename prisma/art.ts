/*
 * Procedural jewellery artwork (SVG) used as product photography and CAD
 * drawings in the demo. Two render modes share the same geometry:
 *   - "photo": metallic gradients, faceted gems, soft studio background
 *   - "blueprint": CAD-style line drawing on a navy grid with dimensions
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export type Metal = "gold" | "rose" | "white" | "silver" | "platinum";
export type Gem = "diamond" | "ruby" | "emerald" | "sapphire" | "pearl" | "polki" | "enamel";
export type Kind =
  | "ring-solitaire"
  | "ring-cocktail"
  | "ring-band"
  | "necklace-temple"
  | "necklace-polki"
  | "necklace-chain"
  | "earring-jhumka"
  | "earring-stud"
  | "earring-hoop"
  | "bangle-pair"
  | "bangle-tennis"
  | "bangle-filigree"
  | "pendant-bar"
  | "pendant-evil-eye"
  | "pendant-charm"
  | "pendant-solitaire";

export type ArtSpec = { kind: Kind; metal: Metal; gem?: Gem; accent?: Gem };
type Mode = "photo" | "blueprint";

const BACKDROPS = [
  ["#fbf7ef", "#eadfcb"], // ivory
  ["#fbf1ee", "#ead2c9"], // blush
  ["#f2f4ef", "#d6ddcf"], // sage
  ["#f3f1f7", "#d9d4e6"], // lilac
  ["#f4f1ea", "#ddd3c0"], // sand
];

const METALS: Record<Metal, string[]> = {
  gold: ["#fff3c4", "#f0cf77", "#c9973a", "#8a5f1c"],
  rose: ["#ffe6dc", "#efb49c", "#c77d63", "#86493a"],
  white: ["#ffffff", "#e4e7ec", "#aab1bc", "#6c7480"],
  silver: ["#ffffff", "#e9e9ec", "#b4b4bb", "#77777f"],
  platinum: ["#fbfcfd", "#dfe3e8", "#a3abb6", "#626a75"],
};

const GEMS: Record<Gem, string[]> = {
  diamond: ["#ffffff", "#eaf4ff", "#bcd3ea", "#8eaccc"],
  ruby: ["#ff8fb0", "#e0115f", "#a00a3f", "#5e0424"],
  emerald: ["#9df2c6", "#21a86a", "#0f6b42", "#063d25"],
  sapphire: ["#a9c4ff", "#2557c9", "#16378a", "#0a1d4d"],
  pearl: ["#ffffff", "#fbf3ee", "#eadbd2", "#cdb9ad"],
  polki: ["#fffdf6", "#f3ecd8", "#d8ccaa", "#a99a72"],
  enamel: ["#7fb8ff", "#1f5fbf", "#123c80", "#0a2350"],
};

// ───────────── helpers ─────────────

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const f = (n: number) => n.toFixed(1);

type Ctx = { mode: Mode; id: string; out: string[] };

/** Fill + stroke for metal surfaces. */
const metal = (c: Ctx, extra = "") =>
  c.mode === "photo"
    ? `fill="url(#${c.id}-m)" stroke="url(#${c.id}-ms)" stroke-width="1.2" ${extra}`
    : `fill="none" stroke="#9fd4ff" stroke-width="1.6" ${extra}`;
const metalStroke = (c: Ctx, w: number) =>
  c.mode === "photo"
    ? `fill="none" stroke="url(#${c.id}-mv)" stroke-width="${w}" stroke-linecap="round"`
    : `fill="none" stroke="#9fd4ff" stroke-width="1.6"`;
const gemFill = (c: Ctx, g: Gem) =>
  c.mode === "photo" ? `fill="url(#${c.id}-g-${g})" stroke="${GEMS[g][3]}" stroke-width=".8"` : `fill="none" stroke="#e8f4ff" stroke-width="1.3"`;

function defs(c: Ctx, spec: ArtSpec, bg: string[]) {
  if (c.mode === "blueprint") {
    return `<defs><pattern id="${c.id}-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#1f4a73" stroke-width=".6"/></pattern>
<pattern id="${c.id}-grid5" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#2a5d8c" stroke-width="1"/></pattern></defs>`;
  }
  const m = METALS[spec.metal];
  const gems = new Set<Gem>([spec.gem ?? "diamond", spec.accent ?? "diamond", "diamond", "pearl"]);
  const gemDefs = [...gems]
    .map((g) => {
      const s = GEMS[g];
      return `<radialGradient id="${c.id}-g-${g}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${s[0]}"/><stop offset=".35" stop-color="${s[1]}"/><stop offset=".75" stop-color="${s[2]}"/><stop offset="1" stop-color="${s[3]}"/></radialGradient>`;
    })
    .join("");
  return `<defs>
<radialGradient id="${c.id}-bg" cx="50%" cy="38%" r="80%"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient>
<linearGradient id="${c.id}-m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".3" stop-color="${m[1]}"/><stop offset=".65" stop-color="${m[2]}"/><stop offset="1" stop-color="${m[3]}"/></linearGradient>
<linearGradient id="${c.id}-ms" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[3]}"/></linearGradient>
<linearGradient id="${c.id}-mv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".25" stop-color="${m[1]}"/><stop offset=".55" stop-color="${m[2]}"/><stop offset=".8" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[3]}"/></linearGradient>
${gemDefs}
<filter id="${c.id}-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="${c.id}-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="${c.id}-drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#3b2a10" flood-opacity=".22"/></filter>
</defs>`;
}

function sparkle(c: Ctx, x: number, y: number, s: number, o = 0.9) {
  if (c.mode !== "photo") return;
  c.out.push(
    `<path d="M${f(x)} ${f(y - s)} L${f(x + s * 0.18)} ${f(y - s * 0.18)} L${f(x + s)} ${f(y)} L${f(x + s * 0.18)} ${f(y + s * 0.18)} L${f(x)} ${f(y + s)} L${f(x - s * 0.18)} ${f(y + s * 0.18)} L${f(x - s)} ${f(y)} L${f(x - s * 0.18)} ${f(y - s * 0.18)}Z" fill="#fff" opacity="${o}" filter="url(#${c.id}-glow)"/>`,
    `<path d="M${f(x)} ${f(y - s)} L${f(x + s * 0.12)} ${f(y - s * 0.12)} L${f(x + s)} ${f(y)} L${f(x + s * 0.12)} ${f(y + s * 0.12)} L${f(x)} ${f(y + s)} L${f(x - s * 0.12)} ${f(y + s * 0.12)} L${f(x - s)} ${f(y)} L${f(x - s * 0.12)} ${f(y - s * 0.12)}Z" fill="#fff" opacity="${o}"/>`,
  );
}

/** Round brilliant seen from above: star facets around an octagonal table. */
function brilliant(c: Ctx, cx: number, cy: number, r: number, g: Gem = "diamond") {
  const o = c.out;
  o.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" ${gemFill(c, g)}/>`);
  const line = c.mode === "photo" ? `stroke="#fff" stroke-opacity=".55" stroke-width="${f(Math.max(0.5, r / 40))}"` : `stroke="#e8f4ff" stroke-width=".9"`;
  const t = r * 0.52;
  const table: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    table.push(`${f(cx + Math.cos(a) * t)},${f(cy + Math.sin(a) * t)}`);
    const a2 = (Math.PI / 4) * i;
    o.push(`<line x1="${f(cx + Math.cos(a) * t)}" y1="${f(cy + Math.sin(a) * t)}" x2="${f(cx + Math.cos(a2) * r)}" y2="${f(cy + Math.sin(a2) * r)}" ${line}/>`);
    o.push(`<line x1="${f(cx + Math.cos(a) * t)}" y1="${f(cy + Math.sin(a) * t)}" x2="${f(cx + Math.cos(a2 + Math.PI / 4) * r)}" y2="${f(cy + Math.sin(a2 + Math.PI / 4) * r)}" ${line}/>`);
  }
  o.push(`<polygon points="${table.join(" ")}" fill="${c.mode === "photo" ? "#fff" : "none"}" fill-opacity=".18" ${line}/>`);
  if (c.mode === "photo" && r > 10) sparkle(c, cx - r * 0.3, cy - r * 0.32, r * 0.45);
}

/** Cushion / emerald step cut. */
function stepCut(c: Ctx, cx: number, cy: number, w: number, h: number, g: Gem) {
  const o = c.out;
  const line = c.mode === "photo" ? `fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1"` : `fill="none" stroke="#e8f4ff" stroke-width=".9"`;
  o.push(`<rect x="${f(cx - w / 2)}" y="${f(cy - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(w * 0.22)}" ${gemFill(c, g)}/>`);
  for (const k of [0.78, 0.56, 0.34]) {
    o.push(`<rect x="${f(cx - (w * k) / 2)}" y="${f(cy - (h * k) / 2)}" width="${f(w * k)}" height="${f(h * k)}" rx="${f(w * k * 0.18)}" ${line}/>`);
  }
  sparkle(c, cx - w * 0.22, cy - h * 0.25, w * 0.22);
}

/** Pear / teardrop stone pointing up. */
function pear(c: Ctx, cx: number, cy: number, s: number, g: Gem) {
  c.out.push(
    `<path d="M${f(cx)} ${f(cy - s)} C ${f(cx + s * 0.75)} ${f(cy - s * 0.1)}, ${f(cx + s * 0.6)} ${f(cy + s * 0.75)}, ${f(cx)} ${f(cy + s * 0.75)} C ${f(cx - s * 0.6)} ${f(cy + s * 0.75)}, ${f(cx - s * 0.75)} ${f(cy - s * 0.1)}, ${f(cx)} ${f(cy - s)}Z" ${gemFill(c, g)}/>`,
  );
  if (c.mode === "photo") {
    c.out.push(`<path d="M${f(cx)} ${f(cy - s * 0.7)} L${f(cx + s * 0.25)} ${f(cy + s * 0.2)} L${f(cx)} ${f(cy + s * 0.5)} L${f(cx - s * 0.25)} ${f(cy + s * 0.2)}Z" fill="#fff" opacity=".22"/>`);
    sparkle(c, cx - s * 0.15, cy - s * 0.1, s * 0.3);
  }
}

function pearl(c: Ctx, cx: number, cy: number, r: number) {
  c.out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" ${gemFill(c, "pearl")}/>`);
  if (c.mode === "photo") c.out.push(`<circle cx="${f(cx - r * 0.35)}" cy="${f(cy - r * 0.35)}" r="${f(r * 0.28)}" fill="#fff" opacity=".85"/>`);
}

function bead(c: Ctx, cx: number, cy: number, r: number) {
  c.out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" ${metal(c)}/>`);
  if (c.mode === "photo") c.out.push(`<circle cx="${f(cx - r * 0.3)}" cy="${f(cy - r * 0.35)}" r="${f(r * 0.35)}" fill="#fff" opacity=".7"/>`);
}

/** Points along a quadratic curve from (x1,y1) via control (cx,cy) to (x2,y2). */
function curve(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2] as const;
  });
}

function chain(c: Ctx, pts: readonly (readonly [number, number])[], r: number) {
  pts.forEach(([x, y], i) => {
    const rot = i % 2 ? 60 : -60;
    c.out.push(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.4)}" ry="${f(r * 0.8)}" transform="rotate(${rot} ${f(x)} ${f(y)})" ${metalStroke(c, r * 0.55)}/>`);
  });
}

// ───────────── jewellery geometry ─────────────

function draw(c: Ctx, s: ArtSpec) {
  const o = c.out;
  const gem = s.gem ?? "diamond";
  const accent = s.accent ?? "diamond";

  switch (s.kind) {
    case "ring-solitaire":
    case "ring-cocktail":
    case "ring-band": {
      const band = s.kind === "ring-band" ? 34 : 26;
      o.push(`<ellipse cx="300" cy="370" rx="150" ry="120" ${metalStroke(c, band)}/>`);
      if (c.mode === "photo") o.push(`<ellipse cx="300" cy="362" rx="150" ry="118" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>`);
      if (s.kind === "ring-band") {
        if (c.mode === "photo") o.push(`<ellipse cx="300" cy="382" rx="150" ry="120" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="3"/>`);
        sparkle(c, 200, 280, 18);
        break;
      }
      // shoulders with pavé
      const pave = curve(178, 300, 235, 255, 262, 262, 6).concat(curve(338, 262, 365, 255, 422, 300, 6));
      if (s.kind === "ring-solitaire") pave.forEach(([x, y]) => brilliant(c, x, y, 6.5));
      // prongs + head
      for (const dx of [-30, -12, 12, 30]) o.push(`<line x1="${300 + dx * 0.7}" y1="262" x2="${300 + dx}" y2="${s.kind === "ring-cocktail" ? 182 : 196}" ${metalStroke(c, 7)}/>`);
      o.push(`<path d="M262 262 Q300 286 338 262" ${metalStroke(c, 10)}/>`);
      if (s.kind === "ring-solitaire") {
        for (let i = 0; i < 16; i++) {
          const a = (Math.PI * 2 * i) / 16;
          brilliant(c, 300 + Math.cos(a) * 60, 205 + Math.sin(a) * 60, 9);
        }
        brilliant(c, 300, 205, 46, gem);
      } else {
        for (let i = 0; i < 20; i++) {
          const a = (Math.PI * 2 * i) / 20;
          brilliant(c, 300 + Math.cos(a) * 70, 196 + Math.sin(a) * 58, 8, accent);
        }
        stepCut(c, 300, 196, 104, 84, gem);
      }
      break;
    }

    case "necklace-temple":
    case "necklace-polki":
    case "necklace-chain": {
      if (s.kind === "necklace-chain") {
        chain(c, curve(110, 80, 300, 640, 490, 80, 46), 7);
        sparkle(c, 300, 352, 20);
        break;
      }
      chain(c, curve(130, 70, 300, 470, 470, 70, 34), 5);
      const arc = curve(165, 200, 300, 470, 435, 200, s.kind === "necklace-temple" ? 9 : 11);
      if (s.kind === "necklace-temple") {
        arc.forEach(([x, y], i) => {
          o.push(`<circle cx="${f(x)}" cy="${f(y)}" r="24" ${metal(c, `filter="url(#${c.id}-drop)"`)}/>`);
          o.push(`<circle cx="${f(x)}" cy="${f(y)}" r="15" fill="none" stroke="${c.mode === "photo" ? METALS[s.metal][3] : "#9fd4ff"}" stroke-width="1.2" stroke-dasharray="2 3"/>`);
          brilliant(c, x, y, 7, gem);
          pear(c, x, y + 46, 15 + (i === 4 ? 7 : 0), gem);
        });
        bead(c, 300, 432, 9);
      } else {
        // polki: layered strands of pearls with uncut stones
        for (const [k, dy] of [[0, 0], [1, 34], [2, 68]] as const) {
          curve(150, 190 + dy, 300, 460 + dy, 450, 190 + dy, 26).forEach(([x, y], i) =>
            i % 5 === 2 && k === 1 ? stepCut(c, x, y, 26, 22, "polki") : pearl(c, x, y, 6.2),
          );
        }
        stepCut(c, 300, 395, 70, 56, "polki");
        pear(c, 300, 470, 26, accent);
        pear(c, 255, 452, 16, accent);
        pear(c, 345, 452, 16, accent);
      }
      break;
    }

    case "earring-jhumka":
    case "earring-stud":
    case "earring-hoop": {
      for (const x of [205, 395]) {
        if (s.kind === "earring-stud") {
          for (const a of [45, 135, 225, 315]) {
            const r = (a * Math.PI) / 180;
            o.push(`<circle cx="${f(x + Math.cos(r) * 52)}" cy="${f(300 + Math.sin(r) * 52)}" r="9" ${metal(c)}/>`);
          }
          brilliant(c, x, 300, 56, gem);
          continue;
        }
        if (s.kind === "earring-hoop") {
          o.push(`<ellipse cx="${x}" cy="320" rx="72" ry="96" ${metalStroke(c, 20)}/>`);
          if (c.mode === "photo") o.push(`<ellipse cx="${x - 6}" cy="314" rx="70" ry="94" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.5"/>`);
          continue;
        }
        brilliant(c, x, 150, 26, accent);
        o.push(`<line x1="${x}" y1="176" x2="${x}" y2="226" ${metalStroke(c, 5)}/>`);
        bead(c, x, 230, 9);
        o.push(`<path d="M${x - 70} 340 C ${x - 66} 260, ${x + 66} 260, ${x + 70} 340 Z" ${metal(c, `filter="url(#${c.id}-drop)"`)}/>`);
        for (let i = 0; i < 6; i++) brilliant(c, x - 40 + i * 16, 300 - Math.sin((i / 5) * Math.PI) * 14, 5, accent);
        for (let i = 0; i < 11; i++) bead(c, x - 70 + i * 14, 344, 5.5);
        for (let i = 0; i < 7; i++) pearl(c, x - 60 + i * 20, 368 + (i % 2) * 10, 7);
        pear(c, x, 400, 18, gem);
      }
      break;
    }

    case "bangle-pair":
    case "bangle-tennis":
    case "bangle-filigree": {
      const rings = s.kind === "bangle-pair" ? [[270, 318], [330, 300]] : [[300, 310]];
      for (const [cx, cy] of rings) {
        o.push(`<ellipse cx="${cx}" cy="${cy}" rx="165" ry="140" ${metalStroke(c, s.kind === "bangle-tennis" ? 16 : 28)}/>`);
        if (c.mode === "photo") o.push(`<ellipse cx="${cx}" cy="${cy - 9}" rx="164" ry="138" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>`);
        if (s.kind === "bangle-filigree") {
          o.push(`<ellipse cx="${cx}" cy="${cy}" rx="165" ry="140" fill="none" stroke="${c.mode === "photo" ? METALS[s.metal][3] : "#e8f4ff"}" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`);
          for (let i = 0; i < 18; i++) {
            const a = (Math.PI * 2 * i) / 18;
            o.push(`<circle cx="${f(cx + Math.cos(a) * 165)}" cy="${f(cy + Math.sin(a) * 140)}" r="6" fill="none" stroke="${c.mode === "photo" ? METALS[s.metal][3] : "#e8f4ff"}" stroke-width="1.2"/>`);
          }
        }
      }
      if (s.kind === "bangle-tennis") {
        for (let i = 0; i <= 22; i++) {
          const a = Math.PI * (i / 22);
          brilliant(c, 300 + Math.cos(a) * 165, 310 + Math.sin(a) * 140, 11);
        }
      }
      sparkle(c, 170, 220, 20);
      break;
    }

    default: {
      // pendants: V chain to a bail
      chain(c, curve(150, 40, 225, 140, 292, 214, 16), 4.2);
      chain(c, curve(450, 40, 375, 140, 308, 214, 16), 4.2);
      o.push(`<ellipse cx="300" cy="228" rx="12" ry="16" ${metalStroke(c, 6)}/>`);
      if (s.kind === "pendant-bar") {
        o.push(`<rect x="276" y="248" width="48" height="210" rx="6" ${metal(c, `filter="url(#${c.id}-drop)"`)}/>`);
        if (c.mode === "photo") o.push(`<rect x="282" y="254" width="10" height="198" rx="4" fill="#fff" opacity=".45"/>`);
        else o.push(`<line x1="250" y1="248" x2="250" y2="458" stroke="#ffd27a" stroke-width="1"/><text x="236" y="358" fill="#ffd27a" font-size="11" font-family="monospace" transform="rotate(-90 236 358)">30.0 mm</text>`);
      } else if (s.kind === "pendant-evil-eye") {
        for (let i = 0; i < 18; i++) {
          const a = (Math.PI * 2 * i) / 18;
          brilliant(c, 300 + Math.cos(a) * 74, 330 + Math.sin(a) * 74, 9);
        }
        o.push(`<circle cx="300" cy="330" r="60" ${gemFill(c, "enamel")}/>`);
        if (c.mode === "photo") {
          o.push(`<circle cx="300" cy="330" r="36" fill="#f7fbff"/><circle cx="300" cy="330" r="22" fill="#5aa0f2"/><circle cx="300" cy="330" r="11" fill="#0d1b33"/>`);
          sparkle(c, 282, 312, 12);
        } else o.push(`<circle cx="300" cy="330" r="36" fill="none" stroke="#e8f4ff"/><circle cx="300" cy="330" r="22" fill="none" stroke="#e8f4ff"/>`);
      } else if (s.kind === "pendant-charm") {
        o.push(`<path d="M300 452 C 200 380, 222 280, 300 320 C 378 280, 400 380, 300 452Z" ${metal(c, `filter="url(#${c.id}-drop)"`)}/>`);
        if (c.mode === "photo") o.push(`<path d="M262 330 C 250 350, 258 372, 276 388" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".6"/>`);
        brilliant(c, 300, 370, 12, gem);
      } else {
        for (let i = 0; i < 14; i++) {
          const t = i / 13;
          const a = -Math.PI / 2 + t * Math.PI * 2;
          brilliant(c, 300 + Math.cos(a) * 58, 345 + Math.sin(a) * 66, 7);
        }
        pear(c, 300, 340, 56, gem);
      }
    }
  }
}

// ───────────── public API ─────────────

export function renderSvg(spec: ArtSpec, opts: { mode?: Mode; seed?: number; zoom?: number; label?: string } = {}) {
  const mode = opts.mode ?? "photo";
  const seed = opts.seed ?? 1;
  const id = `a${seed}${mode[0]}`;
  const r = rng(seed * 7919 + 13);
  const bg = BACKDROPS[seed % BACKDROPS.length];
  const c: Ctx = { mode, id, out: [] };
  draw(c, spec);
  const z = opts.zoom ?? 1;
  const inner = `<g transform="translate(300 300) scale(${z}) translate(-300 -300)">${c.out.join("")}</g>`;

  let backdrop: string;
  let overlay = "";
  if (mode === "photo") {
    const dust = Array.from({ length: 10 }, () => `<circle cx="${f(r() * 600)}" cy="${f(r() * 600)}" r="${f(1 + r() * 2.5)}" fill="#fff" opacity="${f(0.2 + r() * 0.5)}"/>`).join("");
    backdrop = `<rect width="600" height="600" fill="url(#${id}-bg)"/><circle cx="${f(120 + r() * 360)}" cy="${f(80 + r() * 120)}" r="190" fill="#fff" opacity=".35" filter="url(#${id}-blur)"/>${dust}<ellipse cx="300" cy="${f(470 + 50 * (z - 1))}" rx="${f(190 * z)}" ry="26" fill="#3b2a10" opacity=".13" filter="url(#${id}-blur)"/>`;
  } else {
    backdrop = `<rect width="600" height="600" fill="#0d2740"/><rect width="600" height="600" fill="url(#${id}-grid)"/><rect width="600" height="600" fill="url(#${id}-grid5)"/>`;
    overlay = `<g font-family="monospace" fill="#9fd4ff" font-size="12">
<line x1="40" y1="560" x2="200" y2="560" stroke="#ffd27a"/><line x1="40" y1="554" x2="40" y2="566" stroke="#ffd27a"/><line x1="200" y1="554" x2="200" y2="566" stroke="#ffd27a"/>
<text x="92" y="550" fill="#ffd27a">20.00 mm</text>
<rect x="390" y="510" width="180" height="60" fill="#0d2740" stroke="#9fd4ff"/>
<text x="400" y="530">${opts.label ?? "CAD"}</text><text x="400" y="548" opacity=".75">SCALE 2:1 · TOP VIEW</text><text x="400" y="564" opacity=".75">UNIT mm · REV A</text>
<line x1="300" y1="20" x2="300" y2="60" stroke="#ffd27a" stroke-dasharray="4 4"/><line x1="20" y1="300" x2="60" y2="300" stroke="#ffd27a" stroke-dasharray="4 4"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">${defs(c, spec, bg)}${backdrop}${inner}${overlay}</svg>`;
}

export function writeSvg(file: string, svg: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, svg);
}
