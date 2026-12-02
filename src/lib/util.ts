import "server-only";
import type { Prisma } from "@prisma/client";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "./db";

type Tx = Prisma.TransactionClient;

/** Atomically increments a named counter and returns e.g. "TG000123". */
export async function nextNumber(key: string, prefix: string, pad = 6, tx: Tx | typeof db = db) {
  const c = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${prefix}${String(c.value).padStart(pad, "0")}`;
}

export async function audit(
  userId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details?: Prisma.InputJsonValue,
  tx: Tx | typeof db = db,
) {
  await tx.auditLog.create({ data: { userId, action, entity, entityId, details } });
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const MAX_UPLOAD = 25 * 1024 * 1024;
const ALLOWED = /\.(png|jpe?g|webp|gif|pdf|stl|obj|3dm|step|stp|glb|gltf|zip)$/i;

/**
 * Saves an uploaded file under public/uploads/<folder>/ and returns its URL.
 * Prototype storage only — swap for S3 / object storage in production.
 */
export async function saveUpload(file: File | null, folder: string) {
  if (!file || file.size === 0) return null;
  if (file.size > MAX_UPLOAD) throw new Error("File is larger than 25 MB");
  if (!ALLOWED.test(file.name)) throw new Error(`File type not allowed: ${file.name}`);
  const ext = path.extname(file.name).toLowerCase();
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return { url: `/uploads/${folder}/${name}`, originalName: file.name };
}

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
export const optStr = (fd: FormData, k: string) => str(fd, k) || null;
export const num = (fd: FormData, k: string) => {
  const v = Number(str(fd, k));
  return Number.isFinite(v) ? v : 0;
};
