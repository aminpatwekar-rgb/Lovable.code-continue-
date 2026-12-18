/**
 * Paste guard for touch devices.
 *
 * On-screen keyboard clipboard strips (Gboard, Samsung Keyboard, SwiftKey, iOS QuickType) and long-press
 * "Paste" menus do not fire a `paste` event or Ctrl/Cmd+V. Browsers report them as a `beforeinput` event
 * instead, so every locked editor also listens for that.
 */

/** A single non-composing insert longer than this is treated as a paste. Kept generous so autocorrect,
 *  swipe typing and predictive text are not falsely flagged. */
export const BURST_INSERT_LIMIT = 40;

const PASTE_TYPES = [
  "insertFromPaste",
  "insertFromPasteAsQuotation",
  "insertFromDrop",
  "insertFromYank",
];

/** Returns "paste" or "burst-input" when this input event should be blocked, otherwise null. */
export function blockedInputKind(e: InputEvent): "paste" | "burst-input" | null {
  const type = e.inputType ?? "";
  if (PASTE_TYPES.some((t) => type.includes(t))) return "paste";
  // IME / dictation composition updates are never treated as pastes.
  if (e.isComposing || type === "insertCompositionText") return null;
  if (type === "insertText" || type === "insertReplacementText") {
    const text = e.data ?? e.dataTransfer?.getData("text/plain") ?? "";
    if (text.length > BURST_INSERT_LIMIT) return "burst-input";
  }
  return null;
}

export function blockedInputLabel(kind: "paste" | "burst-input"): string {
  return kind === "paste" ? "Pasting" : "Pasting (large text insert)";
}

/** Attach a capturing `beforeinput` guard to a container; only textarea / text input targets are checked. */
export function attachPasteGuard(
  root: HTMLElement,
  onBlocked: (kind: "paste" | "burst-input") => void,
): () => void {
  const handler = (ev: Event) => {
    const target = ev.target;
    if (!(target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement)) return;
    const kind = blockedInputKind(ev as InputEvent);
    if (!kind) return;
    ev.preventDefault();
    onBlocked(kind);
  };
  root.addEventListener("beforeinput", handler, true);
  return () => root.removeEventListener("beforeinput", handler, true);
}
