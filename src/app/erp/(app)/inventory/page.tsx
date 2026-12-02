import Link from "next/link";
import type { ItemStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { date, grams, label, money } from "@/lib/format";
import { computePrice, currentRates } from "@/lib/pricing";
import { Badge, Empty, PageHeader, Section, Stat } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { adjustItem, receiveStockAction, receiveTransfer, sellInStore, transferItem } from "../inventory-actions";

export const metadata = { title: "Inventory" };

const STATUSES: ItemStatus[] = ["IN_STOCK", "RESERVED", "IN_TRANSIT", "SOLD", "DAMAGED", "LOST"];
const PAGE = 50;

export default async function InventoryPage(props: PageProps<"/erp/inventory">) {
  const me = await requireStaff("inventory.view");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const locationId = typeof sp.location === "string" ? sp.location : me.locationId ?? "";
  const status = STATUSES.includes(sp.status as ItemStatus) ? (sp.status as ItemStatus) : sp.status === "all" ? undefined : ("IN_STOCK" as ItemStatus);
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.InventoryItemWhereInput = {
    status,
    locationId: locationId || undefined,
    ...(q && {
      OR: [
        { tagNumber: { contains: q, mode: "insensitive" } },
        { huid: { contains: q, mode: "insensitive" } },
        { variant: { sku: { contains: q, mode: "insensitive" } } },
        { variant: { product: { name: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };

  const [items, total, locations, variants, rates, summary] = await Promise.all([
    db.inventoryItem.findMany({
      where,
      include: { location: true, variant: { include: { product: true, stones: true } } },
      orderBy: { updatedAt: "desc" },
      take: PAGE,
      skip: (page - 1) * PAGE,
    }),
    db.inventoryItem.count({ where }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.productVariant.findMany({
      where: { active: true, product: { status: "ACTIVE" } },
      include: { product: true },
      orderBy: { sku: "asc" },
    }),
    currentRates(),
    db.inventoryItem.groupBy({
      by: ["status"],
      where: { locationId: locationId || undefined },
      _count: true,
      _sum: { netWeight: true },
    }),
  ]);
  const count = (s: ItemStatus) => summary.find((x) => x.status === s)?._count ?? 0;
  const goldGrams = summary.find((x) => x.status === "IN_STOCK")?._sum.netWeight ?? 0;
  const qs = (p: number) => `?${new URLSearchParams({ q, location: locationId, status: status ?? "all", page: String(p) })}`;
  const myLocations = me.locationId ? locations.filter((l) => l.id === me.locationId) : locations;

  return (
    <>
      <PageHeader title="Inventory" subtitle="Every piece is tracked by its tag number across warehouses and stores." />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="In stock" value={count("IN_STOCK")} hint={`${grams(goldGrams)} metal`} />
        <Stat label="Reserved" value={count("RESERVED")} hint="Online orders" />
        <Stat label="In transit" value={count("IN_TRANSIT")} />
        <Stat label="Sold" value={count("SOLD")} />
        <Stat label="Damaged / lost" value={count("DAMAGED") + count("LOST")} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div>
          <form className="mb-4 flex flex-wrap gap-2">
            <input name="q" defaultValue={q} placeholder="Tag, HUID, SKU or product…" className="input max-w-xs" autoFocus />
            <select name="location" defaultValue={locationId} className="input max-w-48">
              <option value="">All locations</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select name="status" defaultValue={status ?? "all"} className="input max-w-40">
              <option value="all">Any status</option>
              {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
            <button className="btn-outline">Filter</button>
          </form>

          {items.length === 0 ? (
            <Empty>No items match.</Empty>
          ) : (
            <div className="card overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr><th>Tag</th><th>Product / SKU</th><th>Location</th><th>Net wt</th><th>HUID</th><th className="text-right">Value</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id} className="hover:bg-cream/40">
                      <td><Link href={`/erp/inventory/${i.id}`} className="font-mono font-medium hover:text-gold-700">{i.tagNumber}</Link></td>
                      <td>
                        <p>{i.variant.product.name}</p>
                        <p className="font-mono text-xs text-muted">{i.variant.sku}</p>
                      </td>
                      <td className="whitespace-nowrap">{i.location.name}</td>
                      <td className="whitespace-nowrap">{grams(i.netWeight)}</td>
                      <td className="font-mono text-xs">{i.huid ?? "—"}</td>
                      <td className="text-right whitespace-nowrap">{money(computePrice(rates, i.variant.product, i.netWeight, i.variant.stones).total)}</td>
                      <td><Badge value={i.status} /><p className="mt-0.5 text-[10px] text-muted">{date(i.updatedAt)}</p></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between text-sm text-muted">
            <span>{total} items</span>
            <div className="flex gap-2">
              {page > 1 && <Link className="btn-outline btn-sm" href={qs(page - 1)}>Previous</Link>}
              {page * PAGE < total && <Link className="btn-outline btn-sm" href={qs(page + 1)}>Next</Link>}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {can(me, "inventory.sell") && (
            <Section title="Sell in store (POS quick sale)">
              <ActionForm action={sellInStore} className="space-y-2">
                <input name="item" placeholder="Scan or type tag number" className="input font-mono" required />
                <input name="customerName" placeholder="Customer name (optional)" className="input" />
                <select name="method" className="input">
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="UPI">UPI</option>
                </select>
                <Submit className="btn-gold w-full">Complete sale</Submit>
              </ActionForm>
            </Section>
          )}

          {can(me, "inventory.receive") && (
            <Section title="Receive & tag stock">
              <ActionForm action={receiveStockAction} className="space-y-2">
                <select name="variantId" className="input" required>
                  <option value="">Choose SKU…</option>
                  {variants.map((v) => <option key={v.id} value={v.id}>{v.sku} · {v.product.name}</option>)}
                </select>
                <select name="locationId" className="input" required>
                  {myLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input name="quantity" type="number" min="1" max="100" defaultValue={1} className="input" placeholder="Qty" />
                  <input name="costPrice" type="number" step="0.01" className="input" placeholder="Cost / piece ₹" />
                </div>
                <input name="huidPrefix" placeholder="HUID prefix (hallmark)" className="input" />
                <div className="grid grid-cols-2 gap-2">
                  <input name="certificateNo" placeholder="Certificate no." className="input" />
                  <input name="certLab" placeholder="Lab (IGI, GIA)" className="input" />
                </div>
                <input name="reference" placeholder="Reference (GRN / job card)" className="input" />
                <Submit className="w-full">Receive</Submit>
              </ActionForm>
            </Section>
          )}

          {can(me, "inventory.transfer") && (
            <Section title="Stock transfer">
              <ActionForm action={transferItem} className="space-y-2">
                <input name="item" placeholder="Tag number" className="input font-mono" required />
                <select name="toLocationId" className="input" required>
                  {locations.map((l) => <option key={l.id} value={l.id}>To: {l.name}</option>)}
                </select>
                <input name="note" placeholder="Note" className="input" />
                <Submit className="btn-outline w-full">Dispatch</Submit>
              </ActionForm>
              <ActionForm action={receiveTransfer} className="mt-3 flex gap-2 border-t border-line pt-3">
                <input name="item" placeholder="Tag number" className="input font-mono" required />
                <Submit className="btn-outline">Receive</Submit>
              </ActionForm>
            </Section>
          )}

          {can(me, "inventory.adjust") && (
            <Section title="Stock adjustment">
              <ActionForm action={adjustItem} className="space-y-2">
                <input name="item" placeholder="Tag number" className="input font-mono" required />
                <select name="to" className="input">
                  <option value="DAMAGED">Mark damaged</option>
                  <option value="LOST">Mark lost</option>
                  <option value="IN_STOCK">Restore to stock</option>
                </select>
                <input name="note" placeholder="Reason (required)" className="input" required />
                <Submit className="btn-outline w-full">Adjust</Submit>
              </ActionForm>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
