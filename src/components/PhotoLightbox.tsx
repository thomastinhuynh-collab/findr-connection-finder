import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

interface PhotoLightboxProps {
  images: string[];
  index: number;
  open: boolean;
  alt: string;
  onOpenChange: (open: boolean) => void;
  onIndexChange: (index: number) => void;
}

/** Full-screen viewer showing each photo in full. Escape or a tap outside closes it; arrows (buttons or keyboard) switch photos. */
const PhotoLightbox = ({ images, index, open, alt, onOpenChange, onIndexChange }: PhotoLightboxProps) => {
  const { t } = useTranslation();
  const total = images.length;
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const backgroundClick = useRef(false);
  const gesture = useRef({ distance: 0, scale: 1, startX: 0 });
  const reset = () => { setScale(1); setOffset({ x: 0, y: 0 }); };
  useEffect(() => { reset(); pointers.current.clear(); }, [index, open]);
  const zoom = (value: number) => {
    const bounded = Math.min(4, Math.max(1, value));
    setScale(bounded);
    if (bounded === 1) setOffset({ x: 0, y: 0 });
  };
  if (total === 0) return null;
  const safeIndex = Math.min(Math.max(index, 0), total - 1);
  const prev = () => onIndexChange((safeIndex - 1 + total) % total);
  const next = () => onIndexChange((safeIndex + 1) % total);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-primary/95 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-[101] flex items-center justify-center p-4 outline-none sm:p-12"
          onClick={(e) => { if (e.target === e.currentTarget) onOpenChange(false); }}
          onKeyDown={(e) => {
            if (total < 2) return;
            if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
            if (e.key === "ArrowRight") { e.preventDefault(); next(); }
          }}
        >
          <DialogPrimitive.Title className="sr-only">
            {t("photos.viewerTitle", { current: safeIndex + 1, total })}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{alt}</DialogPrimitive.Description>

          <div className="flex h-full w-full touch-none items-center justify-center overflow-hidden"
            onClick={() => { if (backgroundClick.current) onOpenChange(false); }}
            onDoubleClick={() => scale === 1 ? zoom(2) : reset()}
            onPointerDown={(event) => {
              backgroundClick.current = pointers.current.size === 0 && event.target === event.currentTarget;
              if (event.buttons !== 0) event.currentTarget.setPointerCapture(event.pointerId);
              pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
              const points = [...pointers.current.values()];
              if (points.length === 1) gesture.current.startX = event.clientX;
              if (points.length === 2) {
                gesture.current.distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
                gesture.current.scale = scale;
              }
            }}
            onPointerMove={(event) => {
              const previous = pointers.current.get(event.pointerId);
              if (!previous) return;
              if (Math.hypot(event.clientX - previous.x, event.clientY - previous.y) > 3) backgroundClick.current = false;
              pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
              const points = [...pointers.current.values()];
              if (points.length === 2 && gesture.current.distance > 0) {
                zoom(gesture.current.scale * Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) / gesture.current.distance);
              } else if (scale > 1) {
                const bounds = event.currentTarget.getBoundingClientRect();
                const limitX = bounds.width * (scale - 1) / 2;
                const limitY = bounds.height * (scale - 1) / 2;
                setOffset((old) => ({
                  x: Math.max(-limitX, Math.min(limitX, old.x + event.clientX - previous.x)),
                  y: Math.max(-limitY, Math.min(limitY, old.y + event.clientY - previous.y)),
                }));
              }
            }}
            onPointerUp={(event) => {
              if (pointers.current.size === 1 && gesture.current.distance === 0 && scale === 1 && total > 1) {
                const delta = event.clientX - gesture.current.startX;
                if (Math.abs(delta) > 50) delta < 0 ? next() : prev();
              }
              pointers.current.delete(event.pointerId);
              if (pointers.current.size === 0) gesture.current.distance = 0;
            }}
            onPointerCancel={() => { pointers.current.clear(); gesture.current.distance = 0; }}
          >
          <img
            src={images[safeIndex]}
            alt={`${alt} ${safeIndex + 1}`}
            draggable={false}
            className="max-h-full max-w-full select-none rounded-lg object-contain shadow-2xl"
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, cursor: scale > 1 ? "grab" : "zoom-in" }}
          />
          </div>

          <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-primary text-primary-foreground">
            <button type="button" aria-label={t("photos.zoomOut")} disabled={scale === 1} onClick={() => zoom(scale - 0.5)} className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent"><ZoomOut className="h-5 w-5" /></button>
            <span className="w-12 text-center text-xs tabular-nums" aria-live="polite">{Math.round(scale * 100)} %</span>
            <button type="button" aria-label={t("photos.zoomIn")} disabled={scale === 4} onClick={() => zoom(scale + 0.5)} className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent"><ZoomIn className="h-5 w-5" /></button>
            <button type="button" aria-label={t("photos.resetZoom")} onClick={reset} className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-accent"><RotateCcw className="h-5 w-5" /></button>
          </div>

          <DialogPrimitive.Close
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-foreground/15 text-primary-foreground transition-colors hover:bg-primary-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-label={t("photos.close")}
          >
            <X className="h-6 w-6" />
          </DialogPrimitive.Close>

          {total > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-primary-foreground/15 text-primary-foreground transition-colors hover:bg-primary-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label={t("photos.previous")}
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={next}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-primary-foreground/15 text-primary-foreground transition-colors hover:bg-primary-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label={t("photos.next")}
              >
                <ChevronRight className="h-6 w-6" />
              </button>
              <div
                className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-primary-foreground/15 px-4 py-1.5 text-sm font-medium tabular-nums text-primary-foreground"
                aria-live="polite"
              >
                {safeIndex + 1} / {total}
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default PhotoLightbox;
