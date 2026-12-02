import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { dateTime } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section, Stat } from "@/components/ui";
import { closeAudit, scanAudit, startAudit } from "../stock-actions";

export const metadata = { title: "Physical stock" };

/** Taging → Physical Stock: scan tags (barcode / RFID) and reconcile with book stock. */
export default async function StockAudit({ searchParams }: PageProps<"/erp/stock-audit">) {
  const user = await requireStaff("inventory.view");
  const sp = await searchParams;
  const [audits, locations] = await Promise.all([db.stockAudit.findMany({ include: { location: true, _count: { select: { scans: true } } }, orderBy: { startedAt: "desc" }, take: 20 }), db.location.findMany({ where: { active: true } })]);
  const id = typeof sp.id === "string" ? sp.id : audits.find((a) => a.status === "OPEN")?.id;
  const a = id ? await db.stockAudit.findUnique({ where: { id }, include: { location: true, scans: { orderBy: { createdAt: "desc" } } } }) : null;
  const book = a ? await db.inventoryItem.findMany({ where: { locationId: a.locationId, status: { in: ["IN_STOCK", "RESERVED"] } }, include: { variant: { include: { product: true } } } }) : [];
  const scanned = new Set(a?.scans.map((s) => s.tagNumber));
  const missing = book.filter((b) => !scanned.has(b.tagNumber));
  const by = (r: string) => a?.scans.filter((s) => s.result === r) ?? [];
  const canEdit = user.permissions.has("inventory.adjust");
  return (
    <div className="space-y-6">
      <PageHeader title="Physical stock" subtitle="Scan every tag on the counter / in the safe; mismatches and missing pieces are listed live." />
      {canEdit && (
        <Section title="Start a count">
          <ActionForm action={startAudit} className="flex gap-2"><select name="locationId" defaultValue={user.locationId ?? undefined} className="input w-64">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select><Submit>Start</Submit></ActionForm>
        </Section>
      )}
      {a && (
        <>
          <div className="flex items-center gap-3"><h2 className="font-serif text-xl font-semibold">{a.auditNo} · {a.location.name}</h2><Badge value={a.status} /><span className="text-sm text-muted">started {dateTime(a.startedAt)} by {a.startedBy}</span></div>
          <div className="grid gap-4 sm:grid-cols-5">
            <Stat label="Book stock" value={book.length} /><Stat label="Found" value={by("FOUND").length} /><Stat label="Missing" value={missing.length} /><Stat label="Wrong site" value={by("WRONG_LOCATION").length} /><Stat label="Not in stock / unknown" value={by("NOT_IN_STOCK").length + by("UNKNOWN").length} />
          </div>
          {a.status === "OPEN" && canEdit && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="Scan">
                <ActionForm action={scanAudit} className="space-y-2">
                  <input type="hidden" name="auditId" value={a.id} />
                  <textarea name="tags" rows={4} autoFocus placeholder="Scan tags (one per line) or paste RFID reader output" className="input font-mono" />
                  <Submit>Record scans</Submit>
                </ActionForm>
              </Section>
              <Section title="Close count">
                <form action={closeAudit} className="space-y-2 text-sm">
                  <input type="hidden" name="auditId" value={a.id} />
                  <label className="flex items-center gap-2"><input type="checkbox" name="markLost" /> Mark the {missing.length} missing piece(s) as LOST</label>
                  <button className="btn-danger btn-sm">Close audit</button>
                </form>
              </Section>
            </div>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title={`Missing (${missing.length})`}>
              <table className="tbl text-sm"><tbody>{missing.map((m) => <tr key={m.id}><td><Link href={`/erp/tag-query?tag=${m.tagNumber}`} className="font-mono text-gold-700">{m.tagNumber}</Link></td><td>{m.variant.product.name}</td><td className="text-right">{n(m.grossWeight).toFixed(3)} g</td></tr>)}</tbody></table>
            </Section>
            <Section title="Exceptions">
              <table className="tbl text-sm"><tbody>{a.scans.filter((s) => s.result !== "FOUND").map((s) => <tr key={s.id}><td className="font-mono">{s.tagNumber}</td><td><Badge value={s.result} /></td></tr>)}</tbody></table>
            </Section>
          </div>
        </>
      )}
      <Section title="Past counts">
        <table className="tbl text-sm"><thead><tr><th>No.</th><th>Site</th><th>Started</th><th>Closed</th><th className="text-right">Scans</th><th>Status</th></tr></thead>
          <tbody>{audits.map((x) => <tr key={x.id}><td><Link href={`?id=${x.id}`} className="font-mono text-gold-700">{x.auditNo}</Link></td><td>{x.location.name}</td><td>{dateTime(x.startedAt)}</td><td>{x.closedAt ? dateTime(x.closedAt) : "—"}</td><td className="text-right">{x._count.scans}</td><td><Badge value={x.status} /></td></tr>)}</tbody>
        </table>
      </Section>
    </div>
  );
}
