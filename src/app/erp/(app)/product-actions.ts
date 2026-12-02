"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { MakingChargeType, MetalType, ProductStatus, StoneType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { audit, nextNumber, num, optStr, saveUpload, slugify, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

const METALS: MetalType[] = ["GOLD", "SILVER", "PLATINUM"];
const MC_TYPES: MakingChargeType[] = ["PER_GRAM", "FIXED", "PERCENT"];
const STATUSES: ProductStatus[] = ["ACTIVE", "INACTIVE", "DISCONTINUED"];

function variantSku(code: string, size: string | null, n: number) {
  return `${code}-${size ? size.toUpperCase().replace(/[^A-Z0-9.]+/g, "") : `V${n}`}`;
}

function weights(fd: FormData) {
  const grossWeight = num(fd, "grossWeight");
  const netWeight = num(fd, "netWeight");
  if (netWeight <= 0) return { error: "Net (metal) weight must be greater than zero." } as const;
  if (grossWeight < netWeight) return { error: "Gross weight cannot be less than net weight." } as const;
  return { grossWeight, netWeight } as const;
}

export async function createProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("products.create");
  const name = str(fd, "name");
  const categoryId = str(fd, "categoryId");
  const metalType = str(fd, "metalType") as MetalType;
  const purity = str(fd, "purity");
  const makingChargeType = str(fd, "makingChargeType") as MakingChargeType;
  const designId = optStr(fd, "designId");
  if (!name || !categoryId || !purity) return { error: "Name, category and purity are required." };
  if (!METALS.includes(metalType) || !MC_TYPES.includes(makingChargeType)) return { error: "Invalid metal or making charge type." };
  const w = weights(fd);
  if ("error" in w) return { error: w.error };

  if (designId) {
    const design = await db.design.findUnique({ where: { id: designId } });
    if (design?.status !== "APPROVED") return { error: "Only approved designs can be registered as products." };
  }

  const size = optStr(fd, "size");
  const product = await db.$transaction(async (tx) => {
    const code = await nextNumber("product", "PRD-", 5, tx);
    return tx.product.create({
      data: {
        code,
        name,
        slug: `${slugify(name)}-${code.toLowerCase()}`,
        description: optStr(fd, "description"),
        categoryId,
        collectionId: optStr(fd, "collectionId"),
        designId,
        metalType,
        purity,
        makingChargeType,
        makingChargeValue: num(fd, "makingChargeValue"),
        hallmarkRequired: fd.get("hallmarkRequired") === "on",
        variants: { create: { sku: variantSku(code, size, 1), size, ...w } },
      },
    });
  });
  await audit(me.id, "product.create", "Product", product.id, { code: product.code });
  redirect(`/erp/products/${product.id}`);
}

export async function updateProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("products.create");
  const id = str(fd, "id");
  const status = str(fd, "status") as ProductStatus;
  const makingChargeType = str(fd, "makingChargeType") as MakingChargeType;
  if (!STATUSES.includes(status) || !MC_TYPES.includes(makingChargeType)) return { error: "Invalid values." };
  const data = {
    name: str(fd, "name"),
    description: optStr(fd, "description"),
    status,
    makingChargeType,
    makingChargeValue: num(fd, "makingChargeValue"),
    onlineVisible: fd.get("onlineVisible") === "on",
    hallmarkRequired: fd.get("hallmarkRequired") === "on",
    collectionId: optStr(fd, "collectionId"),
  };
  if (!data.name) return { error: "Name is required." };
  await db.product.update({ where: { id }, data });
  await audit(me.id, "product.update", "Product", id, data);
  revalidatePath(`/erp/products/${id}`);
  return { ok: "Product saved." };
}

export async function addVariant(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("products.create");
  const productId = str(fd, "productId");
  const product = await db.product.findUnique({ where: { id: productId }, include: { _count: { select: { variants: true } } } });
  if (!product) return { error: "Product not found." };
  const w = weights(fd);
  if ("error" in w) return { error: w.error };
  const size = optStr(fd, "size");
  const sku = variantSku(product.code, size, product._count.variants + 1);
  if (await db.productVariant.findUnique({ where: { sku } })) return { error: `SKU ${sku} already exists.` };
  const v = await db.productVariant.create({ data: { productId, sku, size, ...w } });
  await audit(me.id, "variant.create", "ProductVariant", v.id, { sku });
  revalidatePath(`/erp/products/${productId}`);
  return { ok: `SKU ${sku} added.` };
}

export async function addStone(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("products.create");
  const variantId = str(fd, "variantId");
  const type = str(fd, "type") as StoneType;
  const name = str(fd, "name");
  const caratWeight = num(fd, "caratWeight");
  if (!["DIAMOND", "GEMSTONE"].includes(type) || !name || caratWeight <= 0) {
    return { error: "Stone type, name and carat weight are required." };
  }
  const v = await db.productVariant.findUnique({ where: { id: variantId } });
  if (!v) return { error: "SKU not found." };
  await db.stoneDetail.create({
    data: {
      variantId,
      type,
      name,
      shape: optStr(fd, "shape"),
      count: Math.max(1, Math.round(num(fd, "count"))),
      caratWeight,
      clarity: optStr(fd, "clarity"),
      color: optStr(fd, "color"),
      ratePerCarat: num(fd, "ratePerCarat"),
    },
  });
  await audit(me.id, "stone.create", "ProductVariant", variantId, { name, caratWeight });
  revalidatePath(`/erp/products/${v.productId}`);
  return { ok: "Stone added." };
}

export async function removeStone(fd: FormData) {
  const me = await requireStaff("products.create");
  const id = str(fd, "id");
  const s = await db.stoneDetail.delete({ where: { id }, include: { variant: true } });
  await audit(me.id, "stone.delete", "ProductVariant", s.variantId, { id });
  revalidatePath(`/erp/products/${s.variant.productId}`);
}

export async function toggleVariant(fd: FormData) {
  const me = await requireStaff("products.create");
  const id = str(fd, "id");
  const v = await db.productVariant.findUnique({ where: { id } });
  if (!v) return;
  await db.productVariant.update({ where: { id }, data: { active: !v.active } });
  await audit(me.id, v.active ? "variant.deactivate" : "variant.activate", "ProductVariant", id);
  revalidatePath(`/erp/products/${v.productId}`);
}

export async function uploadProductImage(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("products.create");
  const productId = str(fd, "productId");
  let saved;
  try {
    saved = await saveUpload(fd.get("image") as File | null, "products");
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!saved) return { error: "Choose an image to upload." };
  if (!/\.(png|jpe?g|webp|gif)$/i.test(saved.url)) return { error: "Product images must be PNG, JPG, WEBP or GIF." };
  const count = await db.productImage.count({ where: { productId } });
  await db.productImage.create({ data: { productId, url: saved.url, alt: optStr(fd, "alt"), sortOrder: count } });
  await audit(me.id, "product.image", "Product", productId);
  revalidatePath(`/erp/products/${productId}`);
  return { ok: "Image uploaded." };
}

export async function removeProductImage(fd: FormData) {
  const me = await requireStaff("products.create");
  const img = await db.productImage.delete({ where: { id: str(fd, "id") } });
  await audit(me.id, "product.image_remove", "Product", img.productId);
  revalidatePath(`/erp/products/${img.productId}`);
}

export async function addMetalRate(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("pricing.manage");
  const metalType = str(fd, "metalType") as MetalType;
  const purity = str(fd, "purity");
  const ratePerGram = num(fd, "ratePerGram");
  if (!METALS.includes(metalType) || !purity || ratePerGram <= 0) return { error: "Metal, purity and a positive rate are required." };
  await db.metalRate.create({ data: { metalType, purity, ratePerGram } });
  await audit(me.id, "metal_rate.update", "MetalRate", null, { metalType, purity, ratePerGram });
  revalidatePath("/erp/metal-rates");
  return { ok: `${metalType} ${purity} rate updated. All prices now use it.` };
}
