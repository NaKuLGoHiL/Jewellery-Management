import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { money } from "@/lib/format";
import { RESERVATION_WINDOW } from "@/lib/shop";
import { Submit } from "@/components/action-form";
import { completePayment } from "../../../../actions";

export const metadata = { title: "Payment" };

export default async function PayPage(props: PageProps<"/account/orders/[orderNumber]/pay">) {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login");
  const { orderNumber } = await props.params;
  const o = await db.order.findFirst({ where: { orderNumber, customerId: customer.id } });
  if (!o) notFound();
  if (o.status !== "PENDING_PAYMENT") redirect(`/account/orders/${orderNumber}`);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card overflow-hidden">
        <div className="bg-ink px-6 py-4 text-white">
          <p className="text-xs tracking-widest text-gold-300 uppercase">Test payment gateway</p>
          <p className="mt-1 text-2xl font-semibold">{money(o.total)}</p>
          <p className="text-xs text-stone-300">Order {o.orderNumber}</p>
        </div>
        <div className="space-y-4 p-6 text-sm">
          <p className="text-muted">
            This prototype simulates the gateway (Razorpay / Stripe in production). Your pieces are held for {RESERVATION_WINDOW} minutes.
          </p>
          <form action={completePayment} className="space-y-2">
            <input type="hidden" name="orderNumber" value={o.orderNumber} />
            <input type="hidden" name="result" value="success" />
            <Submit className="btn-gold w-full rounded-full py-3">Simulate successful payment</Submit>
          </form>
          <form action={completePayment}>
            <input type="hidden" name="orderNumber" value={o.orderNumber} />
            <input type="hidden" name="result" value="failed" />
            <Submit className="btn-outline w-full rounded-full">Simulate failed payment</Submit>
          </form>
        </div>
      </div>
    </div>
  );
}
