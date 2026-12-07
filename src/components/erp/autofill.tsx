"use client";
import { useEffect, useId, useRef, useState } from "react";
import { prefillAction, quickCreateAccount, searchAction } from "@/app/erp/(app)/lookup-actions";
import type { Option, Prefill, PrefillKind, SearchKind } from "@/lib/lookups";

/* ───────────────────────── Fill engine ───────────────────────── */

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The nearest fill scope: a row ([data-fill-scope]), else the form / entry area. */
export function scopeOf(el: Element): HTMLElement {
  return (el.closest("[data-fill-scope]") ?? el.closest("form") ?? el.closest("[data-entry]") ?? document.body) as HTMLElement;
}

const base = (name: string) => name.replace(/\[\]$/, "");

function setField(el: Field, v: string | number | boolean, label?: string) {
  if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = !!v;
  else if (el instanceof HTMLSelectElement) {
    const s = String(v);
    if (s && ![...el.options].some((o) => o.value === s)) el.add(new Option(label ?? s, s));
    el.value = s;
  } else el.value = String(v);
  if (el instanceof HTMLInputElement && el.dataset.picker !== undefined) {
    el.dispatchEvent(new CustomEvent("erp:set", { detail: { label: label ?? String(v) } }));
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Writes prefill values into every named field of the scope that the user has not edited by hand.
 * `map` renames: { targetFieldName: sourceKey }. Fields in nested row scopes are left to their row.
 */
export function applyFill(scope: HTMLElement, res: Prefill, opts: { map?: Record<string, string>; skip?: string[]; force?: boolean } = {}) {
  const own = scope.matches("[data-fill-scope]") ? scope : null;
  const fields = scope.querySelectorAll<Field>("input[name], select[name], textarea[name]");
  let filled = 0;
  fields.forEach((el) => {
    if ((el.closest("[data-fill-scope]") ?? null) !== own && own !== null) return;
    if (own === null && el.closest("[data-fill-scope]")) return;
    const name = base(el.name);
    if (opts.skip?.includes(name)) return;
    const key = opts.map?.[name] ?? name;
    if (!(key in res.fields)) return;
    const v = res.fields[key];
    if (v === null || v === undefined || v === "") return;
    if (el.dataset.dirty === "1" && !opts.force) return;
    if (el.type === "file") return;
    setField(el, v, res.labels?.[key]);
    el.dataset.filled = "1";
    if (res.hint) el.title = res.hint;
    filled++;
  });

  // Repeating rows (e.g. purchase request → PO lines)
  if (res.rows?.length) {
    const rows = [...scope.querySelectorAll<HTMLElement>("[data-row]")];
    res.rows.forEach((row, i) => {
      const r = rows[i];
      if (!r) return;
      r.querySelectorAll<Field>("input[name], select[name], textarea[name]").forEach((el) => {
        const key = base(el.name);
        const v = row[key];
        if (v === null || v === undefined || v === "" || (el.dataset.dirty === "1" && !opts.force)) return;
        setField(el, v as string | number, (row[`${key}Label`] as string | undefined) ?? undefined);
        el.dataset.filled = "1";
        filled++;
      });
    });
  }
  return filled;
}

/** Values of other fields in the scope, passed as lookup context (e.g. purity for a rate). */
function readCtx(scope: HTMLElement, names?: string[]) {
  const ctx: Record<string, string> = {};
  for (const n of names ?? []) {
    const el = scope.querySelector<Field>(`[name="${n}"], [name="${n}[]"]`);
    if (el?.value) ctx[n] = el.value;
  }
  return ctx;
}

function Note({ res, error }: { res: Prefill | null; error?: string | null }) {
  if (error) return <p className="mt-1 text-[12px] text-red-700">{error}</p>;
  if (!res) return null;
  return (
    <div className="mt-1 space-y-0.5 text-[12px] leading-snug">
      {res.summary && <p className="text-stone-600">{res.summary}</p>}
      {res.warn && <p className="font-medium text-amber-700">{res.warn}</p>}
    </div>
  );
}

const PREFILL_FOR: Record<SearchKind, PrefillKind | null> = {
  customer: "account", supplier: "account", karigar: "account", party: "account", account: "account",
  product: "product", design: "design", rawMaterial: "rawMaterial", salesOrderLine: "salesOrderLine", purchaseRequest: "purchaseRequest", variant: "variant",
};

/* ───────────────────────── EntityPicker ───────────────────────── */

/**
 * Type-ahead combobox. Posts a hidden input called `name` (same as the old <select>), and after a
 * pick fetches everything the system knows about the choice and fills the rest of the form.
 */
export function EntityPicker({
  name,
  kind,
  initial,
  placeholder,
  required,
  autoFocus,
  className = "",
  fill = true,
  map,
  ctx,
  quickCreate,
  showNote = true,
  onPick,
  id,
}: {
  name: string;
  kind: SearchKind;
  initial?: { id: string; label: string } | null;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  className?: string;
  /** Fetch details after a pick and fill the scope (default true). */
  fill?: boolean;
  map?: Record<string, string>;
  /** Other field names to send as lookup context. */
  ctx?: string[];
  /** Offer "+ New …" for customers / suppliers / karigars. */
  quickCreate?: "CUSTOMER" | "SUPPLIER" | "KARIGAR";
  showNote?: boolean;
  /** Controlled use (voucher editor): called with the choice and its details. */
  onPick?: (opt: Option | null, res: Prefill | null) => void;
  id?: string;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const hidden = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initial?.id ?? "");
  const [text, setText] = useState(initial?.label ?? "");
  const [opts, setOpts] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [res, setRes] = useState<Prefill | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<{ name: string; mobile: string } | null>(null);
  const seq = useRef(0);

  // Another fill (e.g. tag → customer) can set this picker.
  useEffect(() => {
    const el = hidden.current;
    if (!el) return;
    const on = (e: Event) => {
      const label = (e as CustomEvent<{ label: string }>).detail?.label;
      setValue(el.value);
      if (label) setText(label);
    };
    el.addEventListener("erp:set", on);
    return () => el.removeEventListener("erp:set", on);
  }, []);

  // The form was reset after a successful save: start empty again.
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const on = () => {
      setValue(initial?.id ?? "");
      setText(initial?.label ?? "");
      setRes(null);
      setErr(null);
      setDraft(null);
    };
    form.addEventListener("reset", on);
    return () => form.removeEventListener("reset", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show the summary for a preselected value (e.g. from ?order=…).
  useEffect(() => {
    if (!initial?.id || !showNote) return;
    const k = PREFILL_FOR[kind];
    if (k === "account" || k === "product") prefillAction(k, initial.id).then((r) => r && setRes(r));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function query(q: string) {
    const n = ++seq.current;
    window.setTimeout(async () => {
      if (n !== seq.current) return;
      const r = await searchAction(kind, q);
      if (n !== seq.current) return;
      setOpts(r);
      setActive(0);
      setOpen(true);
    }, 150);
  }

  async function choose(o: Option | null) {
    setOpen(false);
    setErr(null);
    setValue(o?.id ?? "");
    setText(o?.label ?? "");
    if (hidden.current) {
      hidden.current.value = o?.id ?? "";
      hidden.current.dataset.dirty = "1";
      hidden.current.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (!o) {
      setRes(null);
      onPick?.(null, null);
      return;
    }
    const k = PREFILL_FOR[kind];
    if (!k || (!fill && !onPick && !showNote)) return onPick?.(o, null);
    const scope = hidden.current ? scopeOf(hidden.current) : null;
    const r = await prefillAction(k, o.id, scope ? readCtx(scope, ctx) : {});
    setRes(r);
    onPick?.(o, r);
    if (r && fill && scope) applyFill(scope, r, { map, skip: [base(name)] });
  }

  function startCreate() {
    const m = text.match(/\d{10}/)?.[0] ?? "";
    setOpen(false);
    setDraft({ name: text.replace(/\d{6,}/g, "").trim(), mobile: m });
  }

  async function create() {
    if (!quickCreate || !draft) return;
    setCreating(true);
    const r = await quickCreateAccount({ kind: quickCreate, name: draft.name, mobile: draft.mobile });
    setCreating(false);
    if (r.error || !r.option) return setErr(r.error ?? "Could not create");
    setDraft(null);
    await choose(r.option);
    box.current?.focus();
  }

  const showCreate = !!quickCreate && text.trim().length > 0;
  const count = opts.length + (showCreate ? 1 : 0);

  return (
    <div className={`relative ${className}`}>
      <input ref={hidden} type="hidden" name={name} value={value} data-picker="" readOnly />
      <input
        ref={box}
        id={id}
        className="input w-full"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && count ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder ?? "Type to search…"}
        required={required && !value}
        value={text}
        onFocus={() => {
          if (!value) query(text);
        }}
        onChange={(e) => {
          setText(e.target.value);
          if (value) {
            setValue("");
            if (hidden.current) hidden.current.value = "";
            setRes(null);
          }
          query(e.target.value);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) query(text);
            setActive((a) => Math.min(count - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (active < opts.length) choose(opts[active]);
            else if (showCreate) startCreate();
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            setOpen(false);
          } else if (e.key === "Backspace" && value && !e.ctrlKey) {
            // first backspace clears the whole pick
            e.preventDefault();
            setText("");
            choose(null);
          }
        }}
      />
      {open && (
        <ul id={listId} role="listbox" className="picker-list">
          {opts.map((o, i) => (
            <li key={o.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" tabIndex={-1} className="picker-opt" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)} onMouseEnter={() => setActive(i)}>
                <span className="block truncate text-ink">{o.label}</span>
                {o.sub && <span className="block truncate text-[12px] text-muted">{o.sub}</span>}
              </button>
            </li>
          ))}
          {opts.length === 0 && !showCreate && <li className="px-2 py-1.5 text-[13px] text-muted">No matches</li>}
          {showCreate && (
            <li id={`${listId}-${opts.length}`} role="option" aria-selected={active === opts.length}>
              <button type="button" tabIndex={-1} className="picker-opt font-medium text-[var(--erp-primary-strong)]" onMouseDown={(e) => e.preventDefault()} onClick={startCreate}>
                + New {quickCreate?.toLowerCase()} “{text.trim()}”
              </button>
            </li>
          )}
        </ul>
      )}
      {draft && (
        <div
          className="mt-1.5 grid grid-cols-[1fr_8rem_auto_auto] gap-1.5 rounded-lg border border-[var(--erp-line)] bg-stone-50 p-1.5"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              create();
            } else if (e.key === "Escape") setDraft(null);
          }}
        >
          <input className="input h-8 text-[13px]" autoFocus aria-label={`New ${quickCreate?.toLowerCase()} name`} placeholder="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <input className="input h-8 text-[13px]" inputMode="numeric" aria-label="Mobile" placeholder="Mobile" value={draft.mobile} onChange={(e) => setDraft({ ...draft, mobile: e.target.value })} />
          <button type="button" className="btn-primary btn-sm" onClick={create} disabled={creating}>{creating ? "Adding…" : "Add"}</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => setDraft(null)}>Cancel</button>
        </div>
      )}
      {showNote && <Note res={res} error={err} />}
    </div>
  );
}

/* ───────────────────────── LookupInput ───────────────────────── */

/** A typed key (tag no., voucher no.) that fills the form on Enter / leaving the field. */
export function LookupInput({
  name,
  kind,
  map,
  ctx,
  placeholder,
  className = "",
  defaultValue,
  required,
  autoFocus,
  uppercase,
}: {
  name: string;
  kind: PrefillKind;
  map?: Record<string, string>;
  ctx?: string[];
  placeholder?: string;
  className?: string;
  defaultValue?: string;
  required?: boolean;
  autoFocus?: boolean;
  uppercase?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const last = useRef(defaultValue ?? "");
  const [res, setRes] = useState<Prefill | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const on = () => {
      last.current = defaultValue ?? "";
      setRes(null);
      setErr(null);
    };
    form.addEventListener("reset", on);
    return () => form.removeEventListener("reset", on);
  }, [defaultValue]);

  async function run() {
    const el = ref.current;
    if (!el) return;
    const v = uppercase ? el.value.trim().toUpperCase() : el.value.trim();
    if (uppercase) el.value = v;
    if (v === last.current) return;
    last.current = v;
    setErr(null);
    if (!v) return setRes(null);
    setBusy(true);
    const scope = scopeOf(el);
    const r = await prefillAction(kind, v, readCtx(scope, ctx));
    setBusy(false);
    if (!r) {
      setRes(null);
      return setErr(`${v} not found`);
    }
    setRes(r);
    applyFill(scope, r, { map, skip: [name] });
  }

  return (
    <div className={className}>
      <input
        ref={ref}
        name={name}
        className="input w-full"
        placeholder={placeholder}
        defaultValue={defaultValue}
        required={required}
        autoFocus={autoFocus}
        autoComplete="off"
        aria-busy={busy}
        onBlur={run}
        onKeyDown={(e) => {
          if (e.key === "Enter") run();
        }}
      />
      <Note res={res} error={err} />
    </div>
  );
}

/* ───────────────────────── AutoFill (watcher) ───────────────────────── */

/**
 * Watches one field in its scope and refills others when it changes,
 * e.g. purity → today's rate, karigar → their usual labour rate.
 */
export function AutoFill({ watch, kind, ctx, map, note = false }: { watch: string; kind: PrefillKind; ctx?: string[]; map?: Record<string, string>; note?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [res, setRes] = useState<Prefill | null>(null);
  useEffect(() => {
    const anchor = ref.current;
    if (!anchor) return;
    const scope = scopeOf(anchor);
    let last = "";
    const on = async (e: Event) => {
      const t = e.target as Field;
      if (!t?.name || base(t.name) !== watch) return;
      if (scopeOf(t) !== scope) return;
      const v = t.value;
      if (!v || v === last) return;
      last = v;
      const r = await prefillAction(kind, v, readCtx(scope, ctx));
      if (!r) return;
      setRes(r);
      applyFill(scope, r, { map, skip: [watch] });
    };
    scope.addEventListener("change", on);
    return () => scope.removeEventListener("change", on);
  }, [watch, kind, ctx, map]);
  return (
    <span ref={ref} className={note ? "block" : "hidden"}>
      {note && <Note res={res} />}
    </span>
  );
}
