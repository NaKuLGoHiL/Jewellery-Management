import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { cartDetails, RESERVATION_WINDOW } from "@/lib/shop";
import { money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { placeOrder } from "../actions";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login?next=/checkout");
  const { items, subtotal, tax, total } = await cartDetails();
  if (items.length === 0) redirect("/cart");
  const lastOrder = await db.order.findFirst({
    where: { customerId: customer.id, shippingAddress: { not: null } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold">Checkout</h1>
      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_320px]">
        <ActionForm action={placeOrder} className="card space-y-4 p-6">
          <h2 className="font-medium">Delivery details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label">Full name</label>
              <input name="shippingName" defaultValue={lastOrder?.shippingName ?? customer.name} className="input" required />
            </div>
            <div>
              <label className="field-label">Phone</label>
              <input name="shippingPhone" defaultValue={lastOrder?.shippingPhone ?? customer.phone ?? ""} className="input" required />
            </div>
          </div>
          <div>
            <label className="field-label">Address</label>
            <textarea name="shippingAddress" rows={3} defaultValue={lastOrder?.shippingAddress ?? ""} className="input" required />
          </div>
          <p className="text-xs text-muted">
            Placing the order reserves your exact pieces for {RESERVATION_WINDOW} minutes while you complete payment.
          </p>
          <Submit className="btn-primary w-full rounded-full py-3">Place order & pay {money(total)}</Submit>
        </ActionForm>

        <aside className="card h-fit p-5 text-sm">
          <h2 className="mb-3 font-medium">Order summary</h2>
          <ul className="space-y-2">
            {items.map((i) => (
              <li key={i.variant.id} className="flex justify-between gap-2">
                <span>{i.variant.product.name}{i.line.q > 1 && ` × ${i.line.q}`}{i.variant.size && <span className="text-muted"> · {i.variant.size}</span>}</span>
                <span>{money(i.price.total * i.line.q)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-line pt-3">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="flex justify-between"><span>GST</span><span>{money(tax)}</span></div>
            <div className="flex justify-between text-base font-semibold"><span>Total</span><span>{money(total)}</span></div>
          </div>
          <Link href="/cart" className="mt-3 block text-center text-xs underline">Edit bag</Link>
        </aside>
      </div>
    </div>
  );
}
