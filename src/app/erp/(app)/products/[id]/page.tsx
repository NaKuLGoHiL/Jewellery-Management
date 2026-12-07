import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { grams, label, money } from "@/lib/format";
import { computePrice, currentRates } from "@/lib/pricing";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { Suspense } from "react";
import { ProductActivity } from "@/components/erp/related";
import {
  addStone,
  addVariant,
  removeProductImage,
  removeStone,
  toggleVariant,
  updateProduct,
  uploadProductImage,
} from "../../product-actions";

export default async function ProductDetail(props: PageProps<"/erp/products/[id]">) {
  const me = await requireStaff("products.view");
  const { id } = await props.params;
  const [p, rates, collections] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        category: true,
        collection: true,
        design: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { include: { stones: true }, orderBy: { createdAt: "asc" } },
      },
    }),
    currentRates(),
    db.collection.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!p) notFound();
  const stock = await db.inventoryItem.groupBy({
    by: ["variantId", "status"],
    where: { variantId: { in: p.variants.map((v) => v.id) } },
    _count: true,
  });
  const stockOf = (variantId: string, status: string) =>
    stock.find((s) => s.variantId === variantId && s.status === status)?._count ?? 0;
  const edit = can(me, "products.create");
  const rate = rates.get(`${p.metalType}|${p.purity}`);

  return (
    <>
      <PageHeader
        title={p.name}
        back={{ href: "/erp/products", label: "Product Master" }}
        subtitle={<span className="font-mono">{p.code}</span>}
        actions={
          <>
            <Badge value={p.status} />
            {p.onlineVisible && p.status === "ACTIVE" && (
              <Link href={`/shop/${p.slug}`} className="btn-outline btn-sm">View in shop</Link>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Overview">
            <KV
              items={[
                ["Category", p.category.name],
                ["Collection", p.collection?.name],
                ["Design", p.design ? <Link href={`/erp/designs/${p.design.id}`} className="text-gold-700 underline">{p.design.designCode}</Link> : null],
                ["Metal / purity", `${label(p.metalType)} ${p.purity}`],
                ["Today's rate", rate ? `${money(rate)}/g` : <span className="text-red-700">No rate set</span>],
                ["Making charge", p.makingChargeType === "PERCENT" ? `${p.makingChargeValue}% of metal` : p.makingChargeType === "PER_GRAM" ? `${money(p.makingChargeValue)}/g` : `${money(p.makingChargeValue)} fixed`],
                ["Hallmark", p.hallmarkRequired ? "Required" : "Not required"],
                ["Online", p.onlineVisible ? "Visible" : "Hidden"],
              ]}
            />
            {p.description && <p className="mt-4 text-sm">{p.description}</p>}
          </Section>

          <Section title={`SKUs & variants (${p.variants.length})`}>
            <div className="space-y-4">
              {p.variants.map((v) => {
                const price = computePrice(rates, p, v.netWeight, v.stones);
                return (
                  <div key={v.id} className={`rounded-md border border-line p-4 ${v.active ? "" : "opacity-60"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-semibold">{v.sku}</p>
                        <p className="text-xs text-muted">
                          Size {v.size ?? "—"} · Gross {grams(v.grossWeight)} · Net {grams(v.netWeight)}
                          {!v.active && " · inactive"}
                        </p>
                        <p className="mt-1 text-xs">
                          In stock <b>{stockOf(v.id, "IN_STOCK")}</b> · Reserved {stockOf(v.id, "RESERVED")} · Sold {stockOf(v.id, "SOLD")}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p>Metal {money(price.metalValue)} + Making {money(price.makingCharge)} + Stones {money(price.stoneValue)}</p>
                        <p>GST 3% {money(price.tax)}</p>
                        <p className="text-base font-semibold">{money(price.total)}</p>
                      </div>
                    </div>

                    {v.stones.length > 0 && (
                      <table className="tbl mt-3">
                        <thead><tr><th>Stone</th><th>Shape</th><th>Pcs</th><th>Carat</th><th>Clarity / colour</th><th className="text-right">Rate/ct</th><th></th></tr></thead>
                        <tbody>
                          {v.stones.map((s) => (
                            <tr key={s.id}>
                              <td>{s.name} <span className="text-xs text-muted">({label(s.type)})</span></td>
                              <td>{s.shape ?? "—"}</td>
                              <td>{s.count}</td>
                              <td>{Number(s.caratWeight).toFixed(3)}</td>
                              <td>{[s.clarity, s.color].filter(Boolean).join(" / ") || "—"}</td>
                              <td className="text-right">{money(s.ratePerCarat)}</td>
                              <td className="text-right">
                                {edit && (
                                  <form action={removeStone}>
                                    <input type="hidden" name="id" value={s.id} />
                                    <button className="text-xs text-red-700 hover:underline">Remove</button>
                                  </form>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {edit && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs font-medium text-gold-700">Add diamond / gemstone</summary>
                        <ActionForm action={addStone} className="mt-2 grid gap-2 sm:grid-cols-4">
                          <input type="hidden" name="variantId" value={v.id} />
                          <select name="type" className="input">
                            <option value="DIAMOND">Diamond</option>
                            <option value="GEMSTONE">Gemstone</option>
                          </select>
                          <input name="name" placeholder="Name (e.g. Diamond, Ruby)" className="input" required />
                          <input name="shape" placeholder="Shape" className="input" />
                          <input name="count" type="number" min="1" defaultValue={1} placeholder="Pieces" className="input" />
                          <input name="caratWeight" type="number" step="0.001" min="0" placeholder="Total carat" className="input" required />
                          <input name="clarity" placeholder="Clarity (VS1)" className="input" />
                          <input name="color" placeholder="Colour (F)" className="input" />
                          <input name="ratePerCarat" type="number" step="0.01" min="0" placeholder="Rate per carat ₹" className="input" required />
                          <div className="sm:col-span-4"><Submit className="btn-outline btn-sm">Add stone</Submit></div>
                        </ActionForm>
                      </details>
                    )}
                    {edit && (
                      <form action={toggleVariant} className="mt-2">
                        <input type="hidden" name="id" value={v.id} />
                        <button className="text-xs text-muted hover:underline">{v.active ? "Deactivate SKU" : "Activate SKU"}</button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
            {edit && (
              <ActionForm action={addVariant} className="mt-4 flex flex-wrap items-end gap-2 rounded-md bg-cream/60 p-3">
                <input type="hidden" name="productId" value={p.id} />
                <div><label className="field-label">Size</label><input name="size" className="input w-28" /></div>
                <div><label className="field-label">Gross g</label><input name="grossWeight" type="number" step="0.001" className="input w-28" required /></div>
                <div><label className="field-label">Net g</label><input name="netWeight" type="number" step="0.001" className="input w-28" required /></div>
                <Submit className="btn-outline">Add SKU</Submit>
              </ActionForm>
            )}
          </Section>
          <Suspense fallback={<div className="card h-24 animate-pulse" />}>
            <ProductActivity productId={p.id} variantIds={p.variants.map((v) => v.id)} />
          </Suspense>
        </div>

        <div className="space-y-6">
          <Section title="Images">
            <div className="grid grid-cols-3 gap-2">
              {p.images.map((img) => (
                <div key={img.id} className="group relative aspect-square overflow-hidden rounded bg-cream">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.alt ?? ""} className="h-full w-full object-cover" />
                  {edit && (
                    <form action={removeProductImage} className="absolute top-1 right-1 hidden group-hover:block">
                      <input type="hidden" name="id" value={img.id} />
                      <button className="rounded bg-white/90 px-1 text-xs text-red-700">✕</button>
                    </form>
                  )}
                </div>
              ))}
              {p.images.length === 0 && <p className="col-span-3 text-sm text-muted">No images yet.</p>}
            </div>
            {edit && (
              <ActionForm action={uploadProductImage} className="mt-3 space-y-2">
                <input type="hidden" name="productId" value={p.id} />
                <input type="file" name="image" accept="image/*" className="text-xs" required />
                <input name="alt" placeholder="Alt text" className="input" />
                <Submit className="btn-outline btn-sm">Upload</Submit>
              </ActionForm>
            )}
          </Section>

          {edit && (
            <Section title="Edit product">
              <ActionForm action={updateProduct} className="space-y-3">
                <input type="hidden" name="id" value={p.id} />
                <div><label className="field-label">Name</label><input name="name" defaultValue={p.name} className="input" required /></div>
                <div>
                  <label className="field-label">Collection</label>
                  <select name="collectionId" defaultValue={p.collectionId ?? ""} className="input">
                    <option value="">—</option>
                    {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label className="field-label">Description</label><textarea name="description" defaultValue={p.description ?? ""} rows={3} className="input" /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="field-label">Making type</label>
                    <select name="makingChargeType" defaultValue={p.makingChargeType} className="input">
                      <option value="PER_GRAM">Per gram</option>
                      <option value="PERCENT">Percent</option>
                      <option value="FIXED">Fixed</option>
                    </select>
                  </div>
                  <div><label className="field-label">Value</label><input name="makingChargeValue" type="number" step="0.01" defaultValue={Number(p.makingChargeValue)} className="input" /></div>
                </div>
                <div>
                  <label className="field-label">Status</label>
                  <select name="status" defaultValue={p.status} className="input">
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="DISCONTINUED">Discontinued</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="onlineVisible" defaultChecked={p.onlineVisible} /> Show on website</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="hallmarkRequired" defaultChecked={p.hallmarkRequired} /> Hallmark required</label>
                <Submit>Save</Submit>
              </ActionForm>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
