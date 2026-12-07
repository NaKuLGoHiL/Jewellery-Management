"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const SHORTCUTS: [string, string][] = [
  ["F2", "New sale bill"],
  ["F3", "New purchase"],
  ["F4", "New receipt"],
  ["F6", "New payment"],
  ["/  or  Ctrl K", "Search"],
  ["Enter", "Next field (in entry forms)"],
  ["Ctrl Enter  or  Alt S", "Save"],
  ["Ctrl D", "Copy the line above"],
  ["Esc", "Close menus"],
  ["?", "Show this list"],
];

const FOCUSABLE = 'input:not([type=hidden]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]), button[type=submit]:not([disabled])';
const isTyping = (el: Element | null) => !!el && (el.matches("input, select, textarea") || (el as HTMLElement).isContentEditable);

/**
 * Keyboard layer for the ERP: global shortcuts, Enter-to-next-field inside entry forms,
 * select-all on numeric fields, number formatting on blur, and remembered selections.
 */
export function ErpHotkeys({ canBill }: { canBill: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [help, setHelp] = useState(false);

  // Restore remembered selects (location, series, payment mode) after each navigation.
  useEffect(() => restoreRemembered(document), [path]);

  useEffect(() => {
    const go = (href: string) => router.push(href);

    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      // Global navigation shortcuts
      if (canBill && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const map: Record<string, string> = {
          F2: "/erp/vouchers/new?type=SALE",
          F3: "/erp/vouchers/new?type=PURCHASE",
          F4: "/erp/vouchers/new?type=RECEIPT",
          F6: "/erp/vouchers/new?type=PAYMENT",
        };
        if (map[e.key]) {
          e.preventDefault();
          return go(map[e.key]);
        }
      }
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !isTyping(t))) {
        e.preventDefault();
        const s = document.getElementById("erp-search") as HTMLInputElement | null;
        s?.focus();
        s?.select();
        return;
      }
      if (e.key === "?" && !isTyping(t)) {
        e.preventDefault();
        return setHelp((h) => !h);
      }
      if (e.key === "Escape") setHelp(false);

      // Save: Ctrl+Enter / Alt+S
      if ((e.key === "Enter" && (e.ctrlKey || e.metaKey)) || (e.altKey && (e.key === "s" || e.key === "S" || e.code === "KeyS"))) {
        const explicit = document.querySelector<HTMLButtonElement>("[data-hotkey-save]:not([disabled])");
        const form = t?.closest("form") ?? document.querySelector<HTMLFormElement>("form[data-entry]");
        if (explicit) {
          e.preventDefault();
          explicit.click();
        } else if (form) {
          e.preventDefault();
          form.requestSubmit();
        }
        return;
      }

      if (!t || e.defaultPrevented) return;
      const form = t.closest<HTMLElement>("[data-entry]");
      if (!form) return;

      // Ctrl+D: copy the previous line's values into this line
      if ((e.key === "d" || e.key === "D") && (e.ctrlKey || e.metaKey)) {
        const row = t.closest<HTMLElement>("[data-row]");
        const prev = row?.previousElementSibling as HTMLElement | null;
        if (row && prev?.matches("[data-row]")) {
          e.preventDefault();
          const src = prev.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input[name], select[name]");
          const dst = row.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input[name], select[name]");
          src.forEach((s, i) => {
            if (dst[i] && s.type !== "hidden") dst[i].value = s.value;
          });
        }
        return;
      }

      // Enter moves to the next field instead of submitting
      if (e.key === "Enter" && !e.shiftKey && t.matches("input, select") && !(t as HTMLInputElement).matches("[type=submit], [type=checkbox], [type=radio]")) {
        if (t.getAttribute("aria-expanded") === "true") return; // pickers handle their own Enter
        e.preventDefault();
        const all = [...form.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        const next = all[all.indexOf(t) + 1];
        if (next) {
          next.focus();
          if (next instanceof HTMLInputElement) next.select();
        }
      }
    }

    function onFocusIn(e: FocusEvent) {
      const t = e.target;
      if (t instanceof HTMLInputElement && t.type === "number" && t.closest(".erp")) requestAnimationFrame(() => t.select());
    }

    // Format named (uncontrolled) number fields on blur: 3 decimals for weights, 2 for money.
    function onFocusOut(e: FocusEvent) {
      const t = e.target;
      if (!(t instanceof HTMLInputElement) || t.type !== "number" || !t.name || t.value === "") return;
      const v = Number(t.value);
      if (!Number.isFinite(v)) return;
      if (t.step === "0.001") t.value = v.toFixed(3);
      else if (t.step === "0.01") t.value = v.toFixed(2);
    }

    // Mark fields the user changed so autofill never overwrites them; remember chosen selects.
    function onInput(e: Event) {
      const t = e.target as HTMLElement;
      if (!e.isTrusted || !t.matches?.("input, select, textarea")) return;
      t.dataset.dirty = "1";
      delete t.dataset.filled;
      if (t instanceof HTMLSelectElement && t.dataset.remember) localStorage.setItem(`erp:last:${t.dataset.remember}`, t.value);
    }

    // After a save React resets the form: clear the edit / autofill marks and re-apply remembered choices.
    function onReset(e: Event) {
      const form = e.target as HTMLFormElement;
      window.setTimeout(() => {
        form.querySelectorAll<HTMLElement>("[data-dirty], [data-filled]").forEach((el) => {
          delete el.dataset.dirty;
          delete el.dataset.filled;
          el.removeAttribute("title");
        });
        restoreRemembered(form);
        // Ready for the next entry: back to the first field (only if focus was left on the page body / submit button).
        const active = document.activeElement;
        if (!active || active === document.body || (active as HTMLElement).matches("button")) {
          form.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]):not([disabled]), select, textarea")?.focus();
        }
      }, 0);
    }

    document.addEventListener("reset", onReset, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    return () => {
      document.removeEventListener("reset", onReset, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
    };
  }, [router, canBill]);

  if (!help) return null;
  return (
    <div role="dialog" aria-label="Keyboard shortcuts" className="fixed right-4 bottom-4 z-50 w-80 rounded-lg border border-[var(--erp-line)] bg-white p-4 shadow-lg">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[14px] font-semibold">Keyboard shortcuts</p>
        <button type="button" onClick={() => setHelp(false)} className="text-[13px] text-muted hover:text-ink">Close</button>
      </div>
      <dl className="space-y-1 text-[13px]">
        {SHORTCUTS.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-muted">{v}</dt>
            <dd><kbd className="rounded border border-[var(--erp-line)] bg-stone-50 px-1.5 text-[12px]">{k}</kbd></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function restoreRemembered(root: ParentNode) {
  root.querySelectorAll<HTMLSelectElement>("select[data-remember]").forEach((sel) => {
    const saved = localStorage.getItem(`erp:last:${sel.dataset.remember}`);
    if (saved && [...sel.options].some((o) => o.value === saved) && sel.dataset.dirty !== "1") sel.value = saved;
  });
}
