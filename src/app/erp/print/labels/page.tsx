import type { Prisma } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { PrintButton } from "../[id]/print-button";

/** Taging → Printing: barcode tag labels (Code-39 style bars rendered in SVG). */
const C39: Record<string, string> = { "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn", K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn", "-": "nwnnnnwnw", "*": "nwnnwnwnn" };
function Barcode({ value }: { value: string }) {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of `*${value.toUpperCase()}*`) {
    const p = C39[ch] ?? C39["-"];
    [...p].forEach((c, i) => {
      const w = c === "w" ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    });
    x += 1;
  }
  return <svg viewBox={`0 0 ${x} 30`} className="h-7 w-full" preserveAspectRatio="none">{bars.map((b, i) => <rect key={i} x={b.x} width={b.w} height={30} fill="black" />)}</svg>;
}

export default async function Labels({ searchParams }: PageProps<"/erp/print/labels">) {
  await requireStaff("inventory.view");
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  const tags = s("tags")?.split(/[\s,]+/).filter(Boolean);
  const where: Prisma.InventoryItemWhereInput = tags ? { tagNumber: { in: tags.map((t) => t.toUpperCase()) } } : { status: "IN_STOCK", locationId: s("site"), variant: { product: { categoryId: s("category"), purity: s("purity") } } };
  const items = await db.inventoryItem.findMany({ where, include: { variant: { include: { product: true } } }, take: 200, orderBy: { tagNumber: "asc" } });
  return (
    <div className="bg-white p-4 text-black">
      <div className="mb-3 flex items-center justify-between print:hidden"><span className="text-sm text-stone-500">{items.length} labels · dumbbell tag 50×12 mm. Add ?tags=TG…,TG… for specific tags.</span><PrintButton /></div>
      <div className="grid grid-cols-4 gap-2 print:gap-1">
        {items.map((i) => (
          <div key={i.id} className="break-inside-avoid rounded border border-stone-300 p-1.5 text-[9px] leading-tight">
            <div className="flex justify-between font-semibold"><span>{i.tagNumber}</span><span>{i.variant.product.purity}</span></div>
            <Barcode value={i.tagNumber} />
            <div className="flex justify-between"><span>G {n(i.grossWeight).toFixed(3)}</span><span>N {n(i.netWeight).toFixed(3)}</span>{n(i.diamondCts) > 0 && <span>D {n(i.diamondCts).toFixed(2)}</span>}</div>
            <div className="truncate">{i.variant.product.code}{i.huid ? ` · HUID ${i.huid}` : ""}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
