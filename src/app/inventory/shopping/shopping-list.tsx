"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { finishSummary, lineSub, progressText, sortLines, UNDO_SECONDS, type Line, type StoreSection } from "@/lib/shopping";
import { finishAction, setCheckedAction, undoAction } from "./actions";

type Undo = { id: string; count: number };

/** Both phones see the same list: ask the server again when the app comes back to the front. */
function useRefreshOnFocus() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
}

export function ShoppingList({ sections }: { sections: StoreSection[] }) {
  useRefreshOnFocus();
  // Taps show at once; the server answer replaces them.
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [, startTransition] = useTransition();

  const effective = (l: Line): Line => ({ ...l, checked: over[l.key] ?? l.checked });
  const toggle = (l: Line) => {
    const checked = !l.checked;
    setOver((o) => ({ ...o, [l.key]: checked }));
    startTransition(async () => {
      await setCheckedAction(l.kind, l.id, checked);
      setOver((o) => {
        const rest = { ...o };
        delete rest[l.key];
        return rest;
      });
    });
  };

  function showUndo(u: Undo) {
    clearTimeout(timer.current);
    setUndo(u);
    timer.current = setTimeout(() => setUndo(null), UNDO_SECONDS * 1000);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const renderLine = (l: Line) => {
    const sub = lineSub(l);
    return (
      <li key={l.key} className={`shop-line${l.checked ? " shop-done" : ""}`}>
        <button type="button" role="checkbox" aria-checked={l.checked} className="shop-tap" onClick={() => toggle(l)}>
          <span className="shop-box" aria-hidden="true">{l.checked ? "✓" : ""}</span>
          <span className="shop-text">
            <span className="shop-name">{l.label}</span>
            {sub && <span className="inv-sub">{sub}</span>}
          </span>
        </button>
      </li>
    );
  };

  return (
    <>
      <div data-testid="shopping-list">
        {sections.map((s) => {
          const lines = s.lines.map(effective);
          const ticked = lines.filter((l) => l.checked).length;
          return (
            <section key={s.store} className="shop-store" aria-labelledby={`store-${s.title}`} data-testid={`store-${s.title}`}>
              <h2 id={`store-${s.title}`} className="shop-store-title">
                <span>{s.title}</span>
                <small>{progressText(lines)}</small>
              </h2>
              {s.categories.map((c) => (
                <div key={c.category}>
                  <h3 className="section-title">{c.category}</h3>
                  <ul className="inv-list">{sortLines(c.lines.map(effective)).map(renderLine)}</ul>
                </div>
              ))}
              {s.projects.map((p) => (
                <div key={p.projectId}>
                  <h3 className="section-title">פרויקט: {p.name}</h3>
                  <ul className="inv-list">{sortLines(p.lines.map(effective)).map(renderLine)}</ul>
                </div>
              ))}
              <div className="shop-finish">
                <button type="button" className="button" disabled={ticked === 0} onClick={() => setSheetFor(s.store)}>
                  סיימנו קניות{ticked > 0 ? ` (${ticked})` : ""}
                </button>
              </div>
              {sheetFor === s.store && (
                <FinishSheet
                  section={s}
                  lines={lines}
                  onClose={() => setSheetFor(null)}
                  onDone={(u) => {
                    setSheetFor(null);
                    showUndo(u);
                  }}
                />
              )}
            </section>
          );
        })}
      </div>
      {undo && (
        <div className="toast" role="status">
          <span>{undo.count === 1 ? "פריט אחד עודכן" : `${undo.count} פריטים עודכנו`}</span>
          <button
            type="button"
            className="toast-undo"
            onClick={async () => {
              clearTimeout(timer.current);
              setUndo(null);
              await undoAction(undo.id);
            }}
          >
            ביטול
          </button>
        </div>
      )}
    </>
  );
}

function FinishSheet({ section, lines, onClose, onDone }: { section: StoreSection; lines: Line[]; onClose: () => void; onDone: (u: Undo) => void }) {
  const [total, setTotal] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const save = () =>
    startTransition(async () => {
      const r = await finishAction(section.store, total);
      if (r.ok) onDone({ id: r.undoId, count: r.count });
      else setError(r.error);
    });
  return (
    <div className="shop-sheet" role="dialog" aria-label={`סיימנו קניות: ${section.title}`}>
      <p className="shop-sheet-title">{finishSummary(lines)}</p>
      <label className="field">
        <span>כמה שילמנו? (₪, לא חובה)</span>
        <input inputMode="decimal" autoComplete="off" value={total} onChange={(e) => setTotal(e.target.value)} aria-invalid={!!error} />
        {error && <small className="field-error" role="alert">{error}</small>}
      </label>
      <div className="sug-actions">
        <button type="button" className="button" disabled={pending} onClick={save}>{pending ? "שומר…" : "שמירה"}</button>
        <button type="button" className="button button-quiet" onClick={onClose}>ביטול</button>
      </div>
    </div>
  );
}
