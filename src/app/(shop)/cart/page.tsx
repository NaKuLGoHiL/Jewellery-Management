import Link from "next/link";
import { cartDetails } from "@/lib/shop";
import { grams, money } from "@/lib/format";
import { ProductImage } from "@/components/product-art";
import { updateCartLine } from "../actions";

export const metadata = { title: "Your bag" };

export default async function CartPage() {
  const { items, subtotal, tax, total } = await cartDetails();
  const problem = items.some((i) => i.line.q > i.available);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold">Your bag</h1>
      {items.length === 0 ? (
        <div className="mt-8 text-center">
          <p className="text-muted">Your bag is empty.</p>
          <Link href="/shop" className="btn-primary mt-4 rounded-full px-6">Continue shopping</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_320px]">
          <ul className="divide-y divide-line">
            {items.map(({ line, variant: v, price, available }) => (
              <li key={v.id} className="flex gap-4 py-4">
                <Link href={`/shop/${v.product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-cream">
                  <ProductImage src={v.product.images[0]?.url} alt={v.product.name} kind={v.product.category.slug} metal={v.product.metalType} className="h-full w-full" />
                </Link>
                <div className="flex-1 text-sm">
                  <Link href={`/shop/${v.product.slug}`} className="font-medium hover:text-gold-700">{v.product.name}</Link>
                  <p className="text-xs text-muted">
                    {v.product.purity} {v.product.metalType.toLowerCase()} · {grams(v.netWeight)}{v.size && ` · Size ${v.size}`}
                  </p>
                  {line.q > available && (
                    <p className="mt-1 text-xs text-red-700">
                      {available === 0 ? "Sold out — please remove" : `Only ${available} available — reduce quantity`}
                    </p>
                  )}
                  <div className="mt-2 flex items-center gap-3">
                    <form action={updateCartLine} className="flex items-center gap-1">
                      <input type="hidden" name="variantId" value={v.id} />
                      <select name="q" defaultValue={line.q} className="input w-16 py-1">
                        {Array.from({ length: Math.max(line.q, Math.min(available, 10)) }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                      <button className="text-xs underline">Update</button>
                    </form>
                    <form action={updateCartLine}>
                      <input type="hidden" name="variantId" value={v.id} />
                      <input type="hidden" name="q" value="0" />
                      <button className="text-xs text-muted underline">Remove</button>
                    </form>
                  </div>
                </div>
                <p className="text-sm font-medium">{money(price.total * line.q)}</p>
              </li>
            ))}
          </ul>
          <aside className="card h-fit space-y-2 p-5 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="flex justify-between"><span>GST (3%)</span><span>{money(tax)}</span></div>
            <div className="flex justify-between"><span>Shipping</span><span>Free, insured</span></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>Total</span><span>{money(total)}</span></div>
            {problem ? (
              <p className="rounded bg-red-50 p-2 text-xs text-red-700">Some items are no longer available in the quantity requested.</p>
            ) : (
              <Link href="/checkout" className="btn-primary w-full rounded-full py-3">Checkout</Link>
            )}
            <p className="text-center text-xs text-muted">Prices are confirmed at checkout using the live metal rate.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
