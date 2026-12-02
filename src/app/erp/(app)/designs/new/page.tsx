import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { createDesign } from "../../design-actions";

export const metadata = { title: "New design" };

export default async function NewDesignPage() {
  await requireStaff("designs.create");
  const [categories, collections] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <PageHeader title="New design" back={{ href: "/erp/designs", label: "Designs" }} subtitle="A design code is assigned automatically." />
      <ActionForm action={createDesign} className="card max-w-2xl space-y-4 p-6">
        <div>
          <label className="field-label">Design name</label>
          <input name="name" className="input" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label">Category</label>
            <select name="categoryId" className="input" required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">Collection</label>
            <select name="collectionId" className="input">
              <option value="">—</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="field-label">Description</label>
          <textarea name="description" rows={3} className="input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="field-label">CAD file</label>
            <input name="cadFile" type="file" accept=".stl,.obj,.3dm,.step,.stp,.glb,.gltf,.pdf,.zip" className="text-xs" />
          </div>
          <div>
            <label className="field-label">Design image</label>
            <input name="image" type="file" accept="image/*" className="text-xs" />
          </div>
          <div>
            <label className="field-label">3D render</label>
            <input name="render" type="file" accept="image/*" className="text-xs" />
          </div>
        </div>
        <div>
          <label className="field-label">Revision notes</label>
          <input name="notes" className="input" placeholder="Initial design" />
        </div>
        <Submit>Create design</Submit>
      </ActionForm>
    </>
  );
}
