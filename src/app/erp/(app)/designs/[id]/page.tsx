import { ViewTransition } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { dateTime, label } from "@/lib/format";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { addDesignComment, addRevision, designDecision } from "../../design-actions";

export default async function DesignDetail(props: PageProps<"/erp/designs/[id]">) {
  const me = await requireStaff("designs.view");
  const { id } = await props.params;
  const d = await db.design.findUnique({
    where: { id },
    include: {
      category: true,
      collection: true,
      designer: true,
      revisions: { include: { createdBy: true }, orderBy: { version: "desc" } },
      comments: { include: { user: true }, orderBy: { createdAt: "desc" } },
      products: { select: { id: true, code: true, name: true } },
    },
  });
  if (!d) notFound();
  const latest = d.revisions[0];
  const finalRev = d.revisions.find((r) => r.isFinal);
  const canApprove = can(me, "designs.approve") && d.designerId !== me.id && d.status === "SUBMITTED";
  const canEdit = can(me, "designs.create") && !["APPROVED", "REJECTED"].includes(d.status);

  return (
    <>
      <PageHeader
        title={d.name}
        back={{ href: "/erp/designs", label: "Designs" }}
        subtitle={<span className="font-mono">{d.designCode}</span>}
        actions={
          <>
            <Badge value={d.status} />
            <Link href={`/erp/designs/${d.id}/sheet`} className="btn-outline btn-sm">Design info sheet · {label(d.stage)}</Link>
            {d.status === "APPROVED" && can(me, "products.create") && (
              <Link href={`/erp/products/new?designId=${d.id}`} className="btn-gold btn-sm">Register as product</Link>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {(latest?.imageUrl || latest?.renderUrl) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { url: latest.imageUrl, label: "CAD drawing" },
                { url: latest.renderUrl, label: "3D render" },
              ]
                .filter((x) => x.url)
                .map((x, i) => {
                  const hero = x.url === (latest.renderUrl ?? latest.imageUrl);
                  const tile = (
                  <a
                    key={x.label}
                    href={x.url!}
                    target="_blank"
                    className={`group sheen relative block aspect-square overflow-hidden rounded-2xl ring-1 ring-line ${hero ? "" : "animate-scale-in"}`}
                    style={{ ["--d" as string]: `${i * 120}ms` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={x.url!} alt={`${d.name} ${x.label}`} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                    <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium backdrop-blur">
                      {x.label} · v{latest.version}
                    </span>
                  </a>
                  );
                  return hero ? (
                    <ViewTransition key={x.label} name={`design-${d.id}`} share="morph" default="none">{tile}</ViewTransition>
                  ) : tile;
                })}
            </div>
          )}
          <Section title="Details">
            <KV
              items={[
                ["Category", d.category.name],
                ["Collection", d.collection?.name],
                ["Designer", d.designer.name],
                ["Created", dateTime(d.createdAt)],
                ["Approved", d.approvedAt ? dateTime(d.approvedAt) : null],
                ["Final CAD", finalRev ? `v${finalRev.version}` : null],
              ]}
            />
            {d.description && <p className="mt-4 text-sm">{d.description}</p>}
            {d.products.length > 0 && (
              <p className="mt-4 text-sm">
                Registered products:{" "}
                {d.products.map((p) => (
                  <Link key={p.id} href={`/erp/products/${p.id}`} className="mr-2 text-gold-700 underline">{p.code}</Link>
                ))}
              </p>
            )}
          </Section>

          <Section title="Revision history">
            <ol className="space-y-4">
              {d.revisions.map((r) => (
                <li key={r.id} className="flex gap-4 rounded-md border border-line p-3">
                  <div className="grid h-20 w-24 shrink-0 place-items-center overflow-hidden rounded bg-cream">
                    {r.imageUrl || r.renderUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={(r.imageUrl ?? r.renderUrl)!} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-gold-300">◇</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium">
                      v{r.version}
                      {r.isFinal && <span className="ml-2 rounded bg-emerald-50 px-1.5 text-[11px] text-emerald-700">Final CAD</span>}
                      {r === latest && !r.isFinal && <span className="ml-2 text-[11px] text-muted">latest</span>}
                    </p>
                    <p className="text-muted">{r.notes}</p>
                    <p className="text-xs text-muted">{r.createdBy.name} · {dateTime(r.createdAt)}</p>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs">
                      {r.cadFileUrl && <a href={r.cadFileUrl} download={r.cadFileName ?? undefined} className="text-gold-700 underline">CAD: {r.cadFileName}</a>}
                      {r.imageUrl && <a href={r.imageUrl} target="_blank" className="text-gold-700 underline">Image</a>}
                      {r.renderUrl && <a href={r.renderUrl} target="_blank" className="text-gold-700 underline">3D render</a>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            {canEdit && (
              <ActionForm action={addRevision} className="mt-4 space-y-3 rounded-md bg-cream/60 p-3">
                <p className="text-sm font-medium">Upload new revision</p>
                <input type="hidden" name="designId" value={d.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-xs">CAD <input name="cadFile" type="file" className="mt-1 block text-xs" /></label>
                  <label className="text-xs">Image <input name="image" type="file" accept="image/*" className="mt-1 block text-xs" /></label>
                  <label className="text-xs">Render <input name="render" type="file" accept="image/*" className="mt-1 block text-xs" /></label>
                </div>
                <input name="notes" placeholder="What changed?" className="input" />
                <Submit className="btn-outline">Upload revision</Submit>
              </ActionForm>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          {(canApprove || (can(me, "designs.create") && d.status === "DRAFT")) && (
            <Section title="Workflow">
              {d.status === "DRAFT" && (
                <ActionForm action={designDecision}>
                  <input type="hidden" name="designId" value={d.id} />
                  <input type="hidden" name="op" value="submit" />
                  <p className="mb-2 text-sm text-muted">Send the latest revision for approval.</p>
                  <Submit className="btn-gold w-full">Submit for approval</Submit>
                </ActionForm>
              )}
              {canApprove && (
                <ActionForm action={designDecision} className="space-y-2">
                  <input type="hidden" name="designId" value={d.id} />
                  <textarea name="comment" rows={3} placeholder="Comment (required for revision / rejection)" className="input" />
                  <div className="grid grid-cols-3 gap-2">
                    <button name="op" value="approve" className="btn bg-emerald-700 text-white hover:bg-emerald-800">Approve</button>
                    <button name="op" value="revise" className="btn bg-amber-600 text-white hover:bg-amber-700">Revise</button>
                    <button name="op" value="reject" className="btn-danger">Reject</button>
                  </div>
                </ActionForm>
              )}
            </Section>
          )}
          {d.status === "SUBMITTED" && d.designerId === me.id && can(me, "designs.approve") && (
            <p className="text-xs text-muted">You created this design, so another approver must review it.</p>
          )}

          <Section title="Comments & decisions">
            <ActionForm action={addDesignComment} className="mb-4 space-y-2">
              <input type="hidden" name="designId" value={d.id} />
              <textarea name="body" rows={2} placeholder="Add a comment…" className="input" required />
              <Submit className="btn-outline btn-sm">Comment</Submit>
            </ActionForm>
            <ul className="space-y-3">
              {d.comments.map((c) => (
                <li key={c.id} className="text-sm">
                  <p className="flex items-center gap-2">
                    <span className="font-medium">{c.user.name}</span>
                    {c.type !== "COMMENT" && <span className="rounded bg-cream px-1.5 text-[10px] uppercase">{label(c.type)}</span>}
                  </p>
                  <p className="whitespace-pre-line">{c.body}</p>
                  <p className="text-xs text-muted">{dateTime(c.createdAt)}</p>
                </li>
              ))}
              {d.comments.length === 0 && <li className="text-sm text-muted">No comments yet.</li>}
            </ul>
          </Section>
        </div>
      </div>
    </>
  );
}
