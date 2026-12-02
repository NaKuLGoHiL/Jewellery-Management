import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { createProduct } from "../../product-actions";

export const metadata = { title: "New product" };

export default async function NewProductPage(props: PageProps<"/erp/products/new">) {
  await requireStaff("products.create");
  const sp = await props.searchParams;
  const designId = typeof sp.designId === "string" ? sp.designId : "";
  const [categories, collections, designs] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
    db.design.findMany({ where: { status: "APPROVED" }, orderBy: { designCode: "asc" } }),
  ]);
  const design = designs.find((d) => d.id === designId);

  return (
    <>
      <PageHeader
        title="New product"
        back={{ href: "/erp/products", label: "Product Master" }}
        subtitle="Product code and SKU are generated automatically. You can add more sizes, stones and images afterwards."
      />
      <ActionForm action={createProduct} className="card max-w-3xl space-y-5 p-6">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="field-label">Product name</label>
            <input name="name" className="input" defaultValue={design?.name} required />
          </div>
          <div>
            <label className="field-label">Category</label>
            <select name="categoryId" className="input" defaultValue={design?.categoryId} required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">Collection</label>
            <select name="collectionId" className="input" defaultValue={design?.collectionId ?? ""}>
              <option value="">—</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">Design reference (approved designs only)</label>
            <select name="designId" className="input" defaultValue={designId}>
              <option value="">— none —</option>
              {designs.map((d) => <option key={d.id} value={d.id}>{d.designCode} · {d.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">Description</label>
            <textarea name="description" rows={3} className="input" defaultValue={design?.description ?? ""} />
          </div>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-4">
          <legend className="mb-2 text-sm font-semibold">Metal & making charges</legend>
          <div>
            <label className="field-label">Metal</label>
            <select name="metalType" className="input">
              <option value="GOLD">Gold</option>
              <option value="SILVER">Silver</option>
              <option value="PLATINUM">Platinum</option>
            </select>
          </div>
          <div>
            <label className="field-label">Purity</label>
            <input name="purity" list="purities" className="input" placeholder="22K" required />
            <datalist id="purities">
              {["24K", "22K", "18K", "14K", "925", "950"].map((p) => <option key={p} value={p} />)}
            </datalist>
          </div>
          <div>
            <label className="field-label">Making charge</label>
            <select name="makingChargeType" className="input">
              <option value="PER_GRAM">Per gram (₹)</option>
              <option value="PERCENT">% of metal value</option>
              <option value="FIXED">Fixed (₹)</option>
            </select>
          </div>
          <div>
            <label className="field-label">Value</label>
            <input name="makingChargeValue" type="number" step="0.01" min="0" className="input" required />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-4">
            <input type="checkbox" name="hallmarkRequired" defaultChecked /> BIS hallmark required
          </label>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-semibold">First SKU</legend>
          <div>
            <label className="field-label">Size (optional)</label>
            <input name="size" className="input" placeholder="e.g. 12, 2.4, 18in" />
          </div>
          <div>
            <label className="field-label">Gross weight (g)</label>
            <input name="grossWeight" type="number" step="0.001" min="0" className="input" required />
          </div>
          <div>
            <label className="field-label">Net metal weight (g)</label>
            <input name="netWeight" type="number" step="0.001" min="0" className="input" required />
          </div>
        </fieldset>
        <Submit>Create product</Submit>
      </ActionForm>
    </>
  );
}
