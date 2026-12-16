"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Burger button + dropdown sheet. Children are rendered inside the sheet. */
export default function MobileNav({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        className="nav-burger"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-sheet"
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">{open ? "×" : "☰"}</span>
      </button>
      {open && (
        <div
          className="nav-sheet"
          id="mobile-sheet"
          onClick={(e) => {
            // close the sheet after tapping any link or button inside it
            if ((e.target as HTMLElement).closest("a, button")) setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </>
  );
}
