import type { Account, AccountGroup } from "@prisma/client";
import { ActionForm, Submit } from "./action-form";
import type { ActionState } from "./action-form";

const KINDS = [
  "CUSTOMER",
  "SUPPLIER",
  "KARIGAR",
  "BANK",
  "CASH",
  "EXPENSE",
  "INCOME",
  "TAX",
  "GENERAL",
];
const d = (v?: Date | null) => (v ? v.toISOString().slice(0, 10) : "");

function T({
  name,
  label,
  type = "text",
  dv,
  span,
}: {
  name: string;
  label: string;
  type?: string;
  dv?: string | number | null;
  span?: boolean;
}) {
  return (
    <div className={span ? "sm:col-span-2" : ""}>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        step={type === "number" ? "0.01" : undefined}
        defaultValue={dv ?? ""}
        className="input"
      />
    </div>
  );
}

/** Account master form, laid out like Maintain → Accounts. */
export function AccountForm({
  action,
  groups,
  a,
  defaultKind,
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  groups: AccountGroup[];
  a?: Account | null;
  defaultKind?: string;
}) {
  const ob = Number(a?.openingBalance ?? 0);
  return (
    <ActionForm action={action} className="space-y-6">
      {a && <input type="hidden" name="id" value={a.id} />}
      <section className="card grid gap-4 p-5 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="field-label" htmlFor="name">
            Account name
          </label>
          <input
            id="name"
            name="name"
            required
            defaultValue={a?.name}
            readOnly={!!a?.code}
            className="input"
          />
        </div>
        <T name="printName" label="Print name" dv={a?.printName} />
        <T name="shortName" label="Short name" dv={a?.shortName} />
        <div>
          <label className="field-label">Group</label>
          <select
            name="groupId"
            defaultValue={a?.groupId}
            className="input"
            required
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">Type</label>
          <select
            name="kind"
            defaultValue={a?.kind ?? defaultKind ?? "CUSTOMER"}
            className="input"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k.toLowerCase()}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">Segment</label>
          <select
            name="segment"
            defaultValue={a?.segment ?? ""}
            className="input"
          >
            <option value="">—</option>
            <option>RETAIL</option>
            <option>HNI</option>
            <option>CORPORATE</option>
            <option>DEALER</option>
          </select>
        </div>
        <div>
          <label className="field-label">Opening balance</label>
          <div className="flex gap-2">
            <input
              name="openingBalance"
              type="number"
              step="0.01"
              defaultValue={Math.abs(ob) || ""}
              className="input"
            />
            <select
              name="obSide"
              defaultValue={ob < 0 ? "Cr" : "Dr"}
              className="input w-20"
            >
              <option>Dr</option>
              <option>Cr</option>
            </select>
          </div>
        </div>
        <T
          name="openingFine"
          label="Opening fine metal (g, +owes us)"
          type="number"
          dv={Number(a?.openingFine ?? 0) || ""}
        />
      </section>

      <section className="card p-5">
        <h3 className="mb-3 text-sm font-semibold">A/c detail</h3>
        <div className="grid gap-4 sm:grid-cols-4">
          <T name="address" label="Address" dv={a?.address} span />
          <T name="city" label="City" dv={a?.city} />
          <T name="pincode" label="Pin" dv={a?.pincode} />
          <T
            name="stateName"
            label="State"
            dv={a?.stateName ?? "Maharashtra"}
          />
          <T name="stateCode" label="State code" dv={a?.stateCode ?? "27"} />
          <T name="country" label="Country" dv={a?.country ?? "India"} />
          <T name="phone" label="Phone" dv={a?.phone} />
          <T name="mobile" label="Mobile" dv={a?.mobile} />
          <T name="email" label="E-mail" type="email" dv={a?.email} />
          <T name="website" label="Website" dv={a?.website} />
          <T name="reference" label="Ref by / remark" dv={a?.reference} />
        </div>
      </section>

      <section className="card p-5">
        <h3 className="mb-3 text-sm font-semibold">Personal details</h3>
        <div className="grid gap-4 sm:grid-cols-4">
          <T name="dob" label="Date of birth" type="date" dv={d(a?.dob)} />
          <T
            name="anniversary"
            label="Anniversary"
            type="date"
            dv={d(a?.anniversary)}
          />
          <T name="occupation" label="Occupation" dv={a?.occupation} />
          <T
            name="discountPct"
            label="Discount %"
            type="number"
            dv={Number(a?.discountPct ?? 0) || ""}
          />
          <T
            name="creditDays"
            label="Credit days"
            type="number"
            dv={a?.creditDays || ""}
          />
          <T
            name="creditLimit"
            label="Credit limit (₹)"
            type="number"
            dv={Number(a?.creditLimit ?? 0) || ""}
          />
        </div>
      </section>

      <section className="card p-5">
        <h3 className="mb-3 text-sm font-semibold">Bank &amp; tax details</h3>
        <div className="grid gap-4 sm:grid-cols-4">
          <T name="bankName" label="Bank" dv={a?.bankName} />
          <T name="bankAccountNo" label="Account no." dv={a?.bankAccountNo} />
          <T name="ifsc" label="IFSC" dv={a?.ifsc} />
          <T name="gstin" label="GSTIN" dv={a?.gstin} />
          <T name="pan" label="PAN" dv={a?.pan} />
          <T name="tan" label="TAN" dv={a?.tan} />
          <T name="uidNo" label="UID / Aadhaar" dv={a?.uidNo} />
          <T name="msmeNo" label="MSME no." dv={a?.msmeNo} />
          <T name="hallmarkNo" label="Hallmark (HM) no." dv={a?.hallmarkNo} />
          <T
            name="tdsPct"
            label="TDS %"
            type="number"
            dv={Number(a?.tdsPct ?? 0) || ""}
          />
          <T
            name="tcsPct"
            label="TCS %"
            type="number"
            dv={Number(a?.tcsPct ?? 0) || ""}
          />
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              name="active"
              value="on"
              defaultChecked={a?.active ?? true}
            />{" "}
            Active
          </label>
        </div>
      </section>
      <Submit>{a ? "Save account" : "Create account"}</Submit>
    </ActionForm>
  );
}
