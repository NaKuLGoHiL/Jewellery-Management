import { ViewTransition } from "react";
import Link from "next/link";
import type { DesignStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { date } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Designs" };

const STATUSES: DesignStatus[] = ["DRAFT", "SUBMITTED", "REVISION_REQUESTED", "APPROVED", "REJECTED"];

export default async function DesignsPage(props: PageProps<"/erp/designs">) {
  const me = await requireStaff("designs.view");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = STATUSES.includes(sp.status as DesignStatus) ? (sp.status as DesignStatus) : undefined;

  const where: Prisma.DesignWhereInput = {
    status,
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { designCode: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const designs = await db.design.findMany({
    where,
    include: {
      category: true,
      collection: true,
      designer: { select: { name: true } },
      revisions: { orderBy: { version: "desc" }, take: 1 },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <>
      <PageHeader
        title="Designs"
        subtitle="CAD designs from creation through approval."
        actions={can(me, "designs.create") && <Link href="/erp/designs/new" className="btn-gold">New design</Link>}
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name or code…" className="input max-w-xs" />
        <select name="status" defaultValue={status ?? ""} className="input max-w-48">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>
          ))}
        </select>
        <button className="btn-outline">Filter</button>
      </form>

      {designs.length === 0 ? (
        <Empty>No designs found.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {designs.map((d) => {
            const img = d.revisions[0]?.renderUrl ?? d.revisions[0]?.imageUrl;
            return (
              <Link key={d.id} href={`/erp/designs/${d.id}`} className="card ring-glow group lift reveal overflow-hidden">
                <ViewTransition name={`design-${d.id}`} share="morph" default="none">
                <div className="sheen grid aspect-[4/3] place-items-center overflow-hidden bg-cream">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={d.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  ) : (
                    <span className="font-serif text-4xl text-gold-300">◇</span>
                  )}
                </div>
                </ViewTransition>
                <div className="space-y-1 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted">{d.designCode}</span>
                    <Badge value={d.status} />
                  </div>
                  <p className="font-medium">{d.name}</p>
                  <p className="text-xs text-muted">
                    {d.category.name}
                    {d.collection && ` · ${d.collection.name}`} · v{d.revisions[0]?.version ?? 0}
                  </p>
                  <p className="text-xs text-muted">{d.designer.name} · {date(d.updatedAt)}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
