// lib/action-result.ts
// Server actions return this instead of throwing, because production Next.js hides the text of
// thrown errors (that's the "Minified React error #441" people see).
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };
