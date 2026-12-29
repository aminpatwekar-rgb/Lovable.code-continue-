import { RING, STROKES } from "./onyxMarkGeometry";

/** The ring + ribbon strokes, optionally thinner/thicker (used to build the bevel layers). */
export function Strokes({ extra = 0 }: { extra?: number }) {
  return (
    <>
      <circle cx={RING.cx} cy={RING.cy} r={RING.r} strokeWidth={RING.w + extra} />
      {STROKES.map((s) => (
        <path key={s.id} d={s.d} strokeWidth={s.w + extra} />
      ))}
    </>
  );
}

/** Circular ONYX logo for the public page headers. */
export function OnyxMark({ className }: { className?: string }) {
  return (
    <img
      src="/onyx-logo.png"
      width={40}
      height={40}
      alt="ONYX — Online Network for Yielding Xcellence logo"
      className={className}
    />
  );
}
