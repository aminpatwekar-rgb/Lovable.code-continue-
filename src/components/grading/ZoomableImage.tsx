import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const MIN = 1;
const MAX = 6;

type Point = { x: number; y: number };

/**
 * Image viewer for teachers: zoom with buttons, mouse wheel, double-click or pinch,
 * drag to pan, and rotate for sideways phone photos.
 */
export function ZoomableImage({ src, alt }: { src: string; alt: string }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, Point>());
  const dragStart = useRef<{ pointer: Point; offset: Point } | null>(null);
  const pinchStart = useRef<{ distance: number; scale: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const clamp = (value: number) => Math.min(MAX, Math.max(MIN, value));

  const reset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
  }, []);

  const zoomTo = useCallback((next: number) => {
    const value = clamp(next);
    setScale(value);
    if (value === 1) setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(reset, [src, reset]);

  // Wheel needs a non-passive listener so the page behind does not scroll.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setScale((current) => {
        const next = clamp(current * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
        if (next === 1) setOffset({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "+" || event.key === "=") zoomTo(scale * 1.3);
      if (event.key === "-") zoomTo(scale / 1.3);
      if (event.key === "0") reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scale, zoomTo, reset]);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return 1;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return (
    <div className="relative h-full w-full select-none">
      <div
        ref={box}
        className={`flex h-full w-full items-center justify-center overflow-hidden ${scale > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"}`}
        style={{ touchAction: "none" }}
        onDoubleClick={() => (scale > 1 ? reset() : zoomTo(2.5))}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pointers.current.size === 2) {
            pinchStart.current = { distance: distance(), scale };
            dragStart.current = null;
          } else {
            dragStart.current = { pointer: { x: event.clientX, y: event.clientY }, offset };
            setDragging(true);
          }
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId)) return;
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pointers.current.size === 2 && pinchStart.current) {
            zoomTo(pinchStart.current.scale * (distance() / pinchStart.current.distance));
          } else if (dragStart.current && scale > 1) {
            setOffset({
              x: dragStart.current.offset.x + event.clientX - dragStart.current.pointer.x,
              y: dragStart.current.offset.y + event.clientY - dragStart.current.pointer.y,
            });
          }
        }}
        onPointerUp={(event) => {
          pointers.current.delete(event.pointerId);
          pinchStart.current = null;
          dragStart.current = null;
          setDragging(false);
        }}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          pinchStart.current = null;
          dragStart.current = null;
          setDragging(false);
        }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="max-h-full max-w-full object-contain"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)`,
            transition: dragging ? "none" : "transform 150ms ease-out",
          }}
        />
      </div>

      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-background/95 p-1 shadow-lg backdrop-blur">
        <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full" onClick={() => zoomTo(scale / 1.5)} disabled={scale <= MIN} aria-label="Zoom out">
          <ZoomOut className="size-4" />
        </Button>
        <button type="button" onClick={reset} className="min-w-12 px-1 text-center text-xs font-medium tabular-nums" aria-label="Reset zoom">
          {Math.round(scale * 100)}%
        </button>
        <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full" onClick={() => zoomTo(scale * 1.5)} disabled={scale >= MAX} aria-label="Zoom in">
          <ZoomIn className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full" onClick={() => setRotation((r) => (r + 90) % 360)} aria-label="Rotate image">
          <RotateCw className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full" onClick={reset} aria-label="Fit to screen">
          <Maximize className="size-4" />
        </Button>
      </div>
      <p className="pointer-events-none absolute left-3 top-3 hidden rounded-md bg-background/80 px-2 py-1 text-[11px] text-muted-foreground backdrop-blur sm:block">
        Scroll or double-click to zoom · drag to move
      </p>
    </div>
  );
}
