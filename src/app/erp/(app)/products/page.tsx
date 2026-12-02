import Link from "next/link";
import type { MetalType, Prisma, ProductStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { money } from "@/lib/format";
import { computePrice, currentRates } from "@/lib/pricing";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ProductImage } from "@/components/product-art";

export const metadata = { title: "Product Master" };

const PAGE = 25;

export default async function ProductsPage(props: PageProps<"/erp/products">) {
  const me = await requireStaff("products.view");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const categoryId = typeof sp.category === "string" ? sp.category : "";
  const metal = ["GOLD", "SILVER", "PLATINUM"].includes(String(sp.metal)) ? (sp.metal as MetalType) : undefined;
  const status = ["ACTIVE", "INACTIVE", "DISCONTINUED"].includes(String(sp.status)) ? (sp.status as ProductStatus) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.ProductWhereInput = {
    metalType: metal,
    status,
    categoryId: categoryId || undefined,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { code: { contains: q, mode: "insensitive" } },
        { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };
  const [products, total, categories, rates, stock] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { include: { stones: true } },
      },
      orderBy: { createdAt: "desc" },
      take: PAGE,
      skip: (page - 1) * PAGE,
    }),
    db.product.count({ where }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    currentRates(),
    db.inventoryItem.groupBy({ by: ["variantId"], where: { status: "IN_STOCK" }, _count: true }),
  ]);
  const stockByVariant = new Map(stock.map((s) => [s.variantId, s._count]));
  const qs = (p: number) => {
    const u = new URLSearchParams({ q, category: categoryId, metal: metal ?? "", status: status ?? "", page: String(p) });
    return `?${u}`;
  };

  return (
    <>
      <PageHeader
        title="Product Master"
        subtitle={`${total} products · prices calculated live from today's metal rates`}
        actions={can(me, "products.create") && <Link href="/erp/products/new" className="btn-gold">New product</Link>}
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Name, product code or SKU…" className="input max-w-xs" />
        <select name="category" defaultValue={categoryId} className="input max-w-44">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="metal" defaultValue={metal ?? ""} className="input max-w-36">
          <option value="">All metals</option>
          <option value="GOLD">Gold</option>
          <option value="SILVER">Silver</option>
          <option value="PLATINUM">Platinum</option>
        </select>
        <select name="status" defaultValue={status ?? ""} className="input max-w-40">
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="DISCONTINUED">Discontinued</option>
        </select>
        <button className="btn-outline">Filter</button>
      </form>

      {products.length === 0 ? (
        <Empty>No products match these filters.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th></th>
                <th>Product</th>
                <th>Category</th>
                <th>Metal</th>
                <th>SKUs</th>
                <th className="text-right">Price (incl. GST)</th>
                <th className="text-right">In stock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const prices = p.variants.map((v) => computePrice(rates, p, v.netWeight, v.stones).total);
                const min = Math.min(...prices);
                const max = Math.max(...prices);
                const inStock = p.variants.reduce((s, v) => s + (stockByVariant.get(v.id) ?? 0), 0);
                return (
                  <tr key={p.id} className="hover:bg-cream/40">
                    <td className="w-12">
                      <div className="h-10 w-10 overflow-hidden rounded bg-cream">
                        <ProductImage src={p.images[0]?.url} alt="" kind={p.category.slug} metal={p.metalType} className="h-full w-full" />
                      </div>
                    </td>
                    <td>
                      <Link href={`/erp/products/${p.id}`} className="font-medium hover:text-gold-700">{p.name}</Link>
                      <p className="font-mono text-xs text-muted">{p.code}</p>
                    </td>
                    <td>{p.category.name}</td>
                    <td className="whitespace-nowrap">{p.metalType.toLowerCase()} {p.purity}</td>
                    <td>{p.variants.length}</td>
                    <td className="text-right whitespace-nowrap">
                      {prices.length ? (min === max ? money(min) : `${money(min)} – ${money(max)}`) : "—"}
                    </td>
                    <td className={`text-right ${inStock === 0 ? "text-red-700" : ""}`}>{inStock}</td>
                    <td><Badge value={p.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex justify-end gap-2">
        {page > 1 && <Link className="btn-outline btn-sm" href={qs(page - 1)}>Previous</Link>}
        {page * PAGE < total && <Link className="btn-outline btn-sm" href={qs(page + 1)}>Next</Link>}
      </div>
    </>
  );
}
