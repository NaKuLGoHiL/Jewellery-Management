"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DesignCommentType, DesignStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { audit, nextNumber, optStr, saveUpload, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

async function uploads(fd: FormData) {
  const [cad, image, render] = await Promise.all([
    saveUpload(fd.get("cadFile") as File | null, "cad"),
    saveUpload(fd.get("image") as File | null, "designs"),
    saveUpload(fd.get("render") as File | null, "designs"),
  ]);
  return {
    cadFileUrl: cad?.url ?? null,
    cadFileName: cad?.originalName ?? null,
    imageUrl: image?.url ?? null,
    renderUrl: render?.url ?? null,
  };
}

export async function createDesign(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("designs.create");
  const name = str(fd, "name");
  const categoryId = str(fd, "categoryId");
  if (!name || !categoryId) return { error: "Name and category are required." };

  let files;
  try {
    files = await uploads(fd);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const design = await db.$transaction(async (tx) => {
    const designCode = await nextNumber("design", "DSN-", 5, tx);
    return tx.design.create({
      data: {
        designCode,
        name,
        description: optStr(fd, "description"),
        categoryId,
        collectionId: optStr(fd, "collectionId"),
        designerId: me.id,
        revisions: {
          create: { version: 1, ...files, notes: optStr(fd, "notes") ?? "Initial design", createdById: me.id },
        },
      },
    });
  });
  await audit(me.id, "design.create", "Design", design.id, { designCode: design.designCode });
  redirect(`/erp/designs/${design.id}`);
}

export async function addRevision(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("designs.create");
  const designId = str(fd, "designId");
  const design = await db.design.findUnique({
    where: { id: designId },
    include: { revisions: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!design) return { error: "Design not found." };
  if (design.status === "APPROVED" || design.status === "REJECTED") {
    return { error: `Design is ${design.status.toLowerCase()}; revisions are closed.` };
  }
  let files;
  try {
    files = await uploads(fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!files.cadFileUrl && !files.imageUrl && !files.renderUrl) {
    return { error: "Attach at least one file (CAD, image or render)." };
  }
  const version = (design.revisions[0]?.version ?? 0) + 1;
  await db.$transaction([
    db.designRevision.create({
      data: { designId, version, ...files, notes: optStr(fd, "notes"), createdById: me.id },
    }),
    // A new revision after a revision request goes back to draft for resubmission
    db.design.update({
      where: { id: designId },
      data: { status: design.status === "REVISION_REQUESTED" ? "DRAFT" : design.status },
    }),
  ]);
  await audit(me.id, "design.revision", "Design", designId, { version });
  revalidatePath(`/erp/designs/${designId}`);
  return { ok: `Revision v${version} uploaded.` };
}

const TRANSITIONS: Record<
  string,
  { from: DesignStatus[]; to: DesignStatus; perm: "designs.create" | "designs.approve"; type: DesignCommentType; needsComment?: boolean }
> = {
  submit: { from: ["DRAFT"], to: "SUBMITTED", perm: "designs.create", type: "SUBMISSION" },
  approve: { from: ["SUBMITTED"], to: "APPROVED", perm: "designs.approve", type: "APPROVAL" },
  revise: { from: ["SUBMITTED"], to: "REVISION_REQUESTED", perm: "designs.approve", type: "REVISION_REQUEST", needsComment: true },
  reject: { from: ["SUBMITTED"], to: "REJECTED", perm: "designs.approve", type: "REJECTION", needsComment: true },
};

export async function designDecision(_: ActionState, fd: FormData): Promise<ActionState> {
  const op = TRANSITIONS[str(fd, "op")];
  if (!op) return { error: "Unknown action." };
  const me = await requireStaff(op.perm);
  const designId = str(fd, "designId");
  const comment = str(fd, "comment");
  if (op.needsComment && !comment) return { error: "Please add a comment explaining the decision." };

  const design = await db.design.findUnique({
    where: { id: designId },
    include: { revisions: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!design) return { error: "Design not found." };
  if (!op.from.includes(design.status)) return { error: `Not allowed while design is ${design.status}.` };
  // Segregation of duties: a designer cannot approve their own work
  if (op.perm === "designs.approve" && design.designerId === me.id) {
    return { error: "You cannot approve or reject your own design." };
  }

  await db.$transaction(async (tx) => {
    await tx.design.update({
      where: { id: designId },
      data: { status: op.to, approvedAt: op.to === "APPROVED" ? new Date() : undefined },
    });
    await tx.designComment.create({
      data: { designId, userId: me.id, type: op.type, body: comment || `Design ${op.to.toLowerCase().replace("_", " ")}` },
    });
    // On approval, the latest revision becomes the final CAD document
    if (op.to === "APPROVED" && design.revisions[0]) {
      await tx.designRevision.update({ where: { id: design.revisions[0].id }, data: { isFinal: true } });
    }
  });
  await audit(me.id, `design.${str(fd, "op")}`, "Design", designId, { comment });
  revalidatePath(`/erp/designs/${designId}`);
  return { ok: "Status updated." };
}

export async function addDesignComment(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("designs.view");
  const designId = str(fd, "designId");
  const body = str(fd, "body");
  if (!body) return { error: "Comment cannot be empty." };
  await db.designComment.create({ data: { designId, userId: me.id, body } });
  revalidatePath(`/erp/designs/${designId}`);
  return { ok: "Comment added." };
}

// ───────── Product Design Information Sheet (M1) ─────────

const dt = (fd: FormData, k: string) => (str(fd, k) ? new Date(str(fd, k)) : null);
const dec = (fd: FormData, k: string) => (str(fd, k) ? Number(str(fd, k)) : null);

export async function saveDesignSheet(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("designs.create");
  const id = str(fd, "id");
  const kinds = fd.getAll("st_kind[]").map(String);
  const stones = kinds
    .map((kind, i) => ({
      kind,
      stoneType: String(fd.getAll("st_type[]")[i] ?? "").trim() || "Round Diamond",
      shape: String(fd.getAll("st_shape[]")[i] ?? "").trim() || null,
      mmSize: Number(fd.getAll("st_mm[]")[i]) || null,
      pointer: Number(fd.getAll("st_ptr[]")[i]) || null,
      count: Math.round(Number(fd.getAll("st_count[]")[i]) || 0),
      carats: Number(fd.getAll("st_cts[]")[i]) || 0,
    }))
    .filter((s) => s.count > 0 || s.carats > 0)
    .map((s) => ({ ...s, carats: s.carats || Math.round(s.count * (s.pointer ?? 0) * 1000) / 1000 }));
  await db.$transaction([
    db.designStone.deleteMany({ where: { designId: id } }),
    db.design.update({
      where: { id },
      data: {
        source: (str(fd, "source") || "IN_HOUSE") as never,
        vertical: optStr(fd, "vertical"),
        projectName: optStr(fd, "projectName"),
        clientName: optStr(fd, "clientName"),
        styleNo: optStr(fd, "styleNo"),
        referenceNo: optStr(fd, "referenceNo"),
        subCategory: optStr(fd, "subCategory"),
        designLanguage: optStr(fd, "designLanguage"),
        settingTypes: fd.getAll("settingTypes").map(String),
        complexity: optStr(fd, "complexity"),
        plating: optStr(fd, "plating"),
        sizeSpec: optStr(fd, "sizeSpec"),
        gender: optStr(fd, "gender"),
        purity: optStr(fd, "purity"),
        approxGoldWt: dec(fd, "approxGoldWt"),
        cadGoldWt: dec(fd, "cadGoldWt"),
        approxDiaCts: dec(fd, "approxDiaCts") ?? (stones.filter((s) => s.kind === "APPROX").reduce((a, s) => a + s.carats, 0) || null),
        cadDiaCts: dec(fd, "cadDiaCts") ?? (stones.filter((s) => s.kind === "CAD").reduce((a, s) => a + s.carats, 0) || null),
        cadIssueDate: dt(fd, "cadIssueDate"),
        rptTrialDate: dt(fd, "rptTrialDate"),
        cadFinishDate: dt(fd, "cadFinishDate"),
        sampleDate: dt(fd, "sampleDate"),
        designHead: optStr(fd, "designHead"),
        merchandiser: optStr(fd, "merchandiser"),
        salesPerson: optStr(fd, "salesPerson"),
        cadHead: optStr(fd, "cadHead"),
        cadDesigner: optStr(fd, "cadDesigner"),
        specialRemarks: optStr(fd, "specialRemarks"),
        lockingMechanism: optStr(fd, "lockingMechanism"),
        linkingMechanism: optStr(fd, "linkingMechanism"),
        findingDetails: optStr(fd, "findingDetails"),
        enamel: fd.getAll("enamel").includes("on"),
        rptApprovalReq: fd.getAll("rptApprovalReq").includes("on"),
        stones: { create: stones },
      },
    }),
  ]);
  await audit(me.id, "design.sheet", "Design", id);
  revalidatePath(`/erp/designs/${id}`);
  return { ok: "Design sheet saved." };
}

const STAGES = ["BRIEF", "CAD", "RPT", "FINAL_CAD", "SAMPLE", "APPROVED"] as const;

/** Moves the design through brief → CAD → RPT trial → final CAD → sample, stamping the sheet dates. */
export async function advanceDesignStage(fd: FormData) {
  const me = await requireStaff("designs.create");
  const id = str(fd, "id");
  const d = await db.design.findUnique({ where: { id } });
  if (!d) return;
  const next = STAGES[Math.min(STAGES.indexOf(d.stage) + 1, STAGES.length - 1)];
  const now = new Date();
  await db.design.update({
    where: { id },
    data: {
      stage: next,
      ...(next === "CAD" && !d.cadIssueDate ? { cadIssueDate: now } : {}),
      ...(next === "RPT" && !d.rptTrialDate ? { rptTrialDate: now } : {}),
      ...(next === "FINAL_CAD" && !d.cadFinishDate ? { cadFinishDate: now } : {}),
      ...(next === "SAMPLE" && !d.sampleDate ? { sampleDate: now } : {}),
    },
  });
  await audit(me.id, `design.stage.${next.toLowerCase()}`, "Design", id);
  revalidatePath(`/erp/designs/${id}`);
}
