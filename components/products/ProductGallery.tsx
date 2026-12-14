"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Image from "next/image";
import { Dialog as D } from "@base-ui/react/dialog";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ImageOffIcon, MaximizeIcon, MoveIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types";

/** Magnification of the hover zoom and the full-screen viewer. */
const ZOOM = 2.5;
const MAIN_SIZES = "(min-width: 1536px) 670px, (min-width: 1024px) 45vw, (min-width: 640px) calc(100vw - 8rem), 100vw";
/** Requested once the shopper zooms, so the magnified view stays sharp without slowing the first load. */
const ZOOM_SIZES = "1600px";

/** Pointer position as percentages, for the zoom's transform-origin (set directly: no re-render per move). */
function setZoomOrigin(e: PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--zoom-x", `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
  e.currentTarget.style.setProperty("--zoom-y", `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
}

/**
 * Product images.
 *
 * Thumbnails sit in a vertical rail left of the main image (tablet and up), with
 * a hover magnifier that follows the mouse. On phones the rail gives way to an
 * edge-to-edge swipeable carousel with dots. Both share one scroll-snap track,
 * so there's only ever one set of images in the page. Clicking or tapping an
 * image opens a full-screen viewer with tap-to-zoom.
 *
 * Remount with a new `key` when the image set changes (variant switch).
 */
export function ProductGallery({
  images,
  name,
  preloadFirst = false,
  overlay,
}: {
  images: ProductImage[];
  name: string;
  preloadFirst?: boolean;
  /** Badges etc. shown over the top-left corner of the main image. */
  overlay?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [zooming, setZooming] = useState(false);
  const [hiRes, setHiRes] = useState<number[]>([]);
  const [railEdges, setRailEdges] = useState({ up: false, down: false });
  const trackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  // While a programmatic scroll settles, ignore the slides it passes on the way.
  const scrollTarget = useRef<number | null>(null);
  const count = images.length;

  const syncRail = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setRailEdges({ up: rail.scrollTop > 4, down: rail.scrollTop + rail.clientHeight < rail.scrollHeight - 4 });
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new ResizeObserver(syncRail);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [syncRail]);

  // Keep the selected thumbnail in view inside the rail (without scrolling the page).
  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbs.current[index];
    if (!rail || !thumb) return;
    rail.scrollTo({ top: thumb.offsetTop - (rail.clientHeight - thumb.offsetHeight) / 2, behavior: "smooth" });
  }, [index]);

  if (!count) {
    return (
      <div className="surface flex aspect-[4/5] items-center justify-center rounded-3xl text-muted-foreground">
        <ImageOffIcon className="size-12" aria-hidden />
        <span className="sr-only">No image available</span>
      </div>
    );
  }

  function goTo(i: number, { smooth = false, focusThumb = false } = {}) {
    const next = (i + count) % count;
    setIndex(next);
    const track = trackRef.current;
    if (track) {
      scrollTarget.current = next;
      const animate = smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: next * track.clientWidth, behavior: animate ? "smooth" : "instant" });
    }
    if (focusThumb) thumbs.current[next]?.focus();
  }

  function onTrackScroll() {
    const track = trackRef.current;
    if (!track) return;
    const visible = Math.round(track.scrollLeft / track.clientWidth);
    if (scrollTarget.current !== null) {
      if (visible === scrollTarget.current) scrollTarget.current = null;
      return;
    }
    if (visible !== index && visible >= 0 && visible < count) setIndex(visible);
  }

  function startZoom(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    setZoomOrigin(e);
    setZooming(true);
    setHiRes((loaded) => (loaded.includes(index) ? loaded : [...loaded, index]));
  }

  const multiple = count > 1;

  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-3 xl:gap-4",
        multiple && "sm:grid-cols-[4.5rem_minmax(0,1fr)] xl:grid-cols-[5.5rem_minmax(0,1fr)]",
      )}
    >
      {multiple && (
        // The rail takes its height from the main image and scrolls inside it.
        <div className="relative max-sm:hidden">
          <div
            ref={railRef}
            role="tablist"
            aria-label="Product images"
            aria-orientation="vertical"
            onScroll={syncRail}
            className="absolute inset-0 flex flex-col gap-2.5 overflow-x-hidden overflow-y-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                ref={(el) => {
                  thumbs.current[i] = el;
                }}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-controls="product-gallery-main"
                aria-label={`Image ${i + 1} of ${count}`}
                tabIndex={i === index ? 0 : -1}
                onClick={() => goTo(i)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowRight") goTo(i + 1, { focusThumb: true });
                  else if (e.key === "ArrowUp" || e.key === "ArrowLeft") goTo(i - 1, { focusThumb: true });
                  else if (e.key === "Home") goTo(0, { focusThumb: true });
                  else if (e.key === "End") goTo(count - 1, { focusThumb: true });
                  else return;
                  e.preventDefault();
                }}
                className={cn(
                  "group/thumb relative aspect-[4/5] w-full shrink-0 cursor-pointer overflow-hidden rounded-xl bg-muted outline-none transition-all duration-200 focus-visible:ring-3 focus-visible:ring-ring/60",
                  i === index
                    ? "shadow-md ring-2 ring-primary ring-offset-2 ring-offset-background"
                    : "opacity-70 ring-1 ring-border hover:opacity-100 hover:shadow-md",
                )}
              >
                <Image
                  src={img.url}
                  alt=""
                  fill
                  sizes="88px"
                  className="object-cover transition-transform duration-300 group-hover/thumb:scale-110"
                />
              </button>
            ))}
          </div>
          {railEdges.up && (
            <RailArrow label="Show earlier images" className="top-0" onClick={() => railRef.current?.scrollBy({ top: -180, behavior: "smooth" })}>
              <ChevronUpIcon className="size-4" aria-hidden />
            </RailArrow>
          )}
          {railEdges.down && (
            <RailArrow label="Show more images" className="bottom-0" onClick={() => railRef.current?.scrollBy({ top: 180, behavior: "smooth" })}>
              <ChevronDownIcon className="size-4" aria-hidden />
            </RailArrow>
          )}
        </div>
      )}

      {/* Edge to edge on phones; a rounded panel from sm up. */}
      <div
        id="product-gallery-main"
        role="group"
        aria-roledescription="carousel"
        aria-label={`Images of ${name}`}
        className="group/pane relative overflow-hidden bg-muted max-sm:-mx-[var(--container-gutter)] sm:rounded-3xl sm:shadow-[0_18px_50px_-24px_oklch(0.3_0.08_var(--brand-hue)/0.45)]"
      >
        <div
          ref={trackRef}
          onScroll={onTrackScroll}
          onPointerEnter={startZoom}
          onPointerMove={(e) => e.pointerType === "mouse" && setZoomOrigin(e)}
          onPointerLeave={() => setZooming(false)}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((img, i) => {
            const active = i === index;
            return (
              <button
                key={`${img.url}-${i}`}
                type="button"
                inert={!active}
                onClick={() => setViewerOpen(true)}
                aria-label={`View image ${i + 1} of ${count} full screen: ${img.alt || name}`}
                className={cn(
                  "relative block aspect-[4/5] w-full shrink-0 cursor-zoom-in snap-center overflow-hidden outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset",
                  active && "sm:animate-in sm:fade-in sm:duration-300",
                )}
              >
                <span
                  className="absolute inset-0 block transition-transform duration-200 ease-out"
                  style={{
                    transform: active && zooming ? `scale(${ZOOM})` : undefined,
                    transformOrigin: "var(--zoom-x, 50%) var(--zoom-y, 50%)",
                  }}
                >
                  <Image
                    src={img.url}
                    alt={img.alt || name}
                    fill
                    sizes={MAIN_SIZES}
                    // Only the initial image is the LCP candidate; later ones load on demand.
                    preload={preloadFirst && i === 0}
                    className="object-cover"
                  />
                  {hiRes.includes(i) && <Image src={img.url} alt="" fill sizes={ZOOM_SIZES} className="object-cover" />}
                </span>
              </button>
            );
          })}
        </div>

        {overlay && <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5 sm:top-4 sm:left-4">{overlay}</div>}

        {multiple && (
          <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white tabular-nums backdrop-blur sm:top-4 sm:right-4 sm:hidden">
            {index + 1} / {count}
          </span>
        )}

        {/* Desktop hint; it fades out once the magnifier is in use. */}
        <span
          aria-hidden
          className={cn(
            "glass pointer-events-none absolute bottom-4 left-4 hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity [@media(hover:hover)]:sm:inline-flex",
            zooming && "opacity-0",
          )}
        >
          <MoveIcon className="size-3.5" /> Hover to zoom
        </span>

        {multiple && (
          <>
            <PaneArrow label="Previous image" className="left-3" onClick={() => goTo(index - 1)}>
              <ChevronLeftIcon className="size-5" aria-hidden />
            </PaneArrow>
            <PaneArrow label="Next image" className="right-3" onClick={() => goTo(index + 1)}>
              <ChevronRightIcon className="size-5" aria-hidden />
            </PaneArrow>

            <div className="absolute inset-x-0 bottom-1.5 flex justify-center sm:hidden">
              {images.map((img, i) => (
                <button
                  key={`${img.url}-dot-${i}`}
                  type="button"
                  aria-label={`Go to image ${i + 1}`}
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => goTo(i, { smooth: true })}
                  className="grid h-7 min-w-6 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span
                    className={cn(
                      "block h-1.5 rounded-full shadow-[0_0_0_1px_rgb(0_0_0/0.18)] transition-all duration-300",
                      i === index ? "w-5 bg-white" : "w-1.5 bg-white/65",
                    )}
                  />
                </button>
              ))}
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          aria-label="View images full screen"
          className="glass absolute right-3 bottom-3 grid size-10 place-items-center rounded-full outline-none transition-transform hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/60 sm:right-4 sm:bottom-4"
        >
          <MaximizeIcon className="size-4" aria-hidden />
        </button>
      </div>

      {viewerOpen && (
        <ImageViewer images={images} name={name} index={index} onIndex={(i) => goTo(i)} onClose={() => setViewerOpen(false)} />
      )}
    </div>
  );
}

function RailArrow({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "glass-strong absolute left-1/2 z-10 grid size-8 -translate-x-1/2 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
        className,
      )}
    >
      {children}
    </button>
  );
}

function PaneArrow({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "glass absolute top-1/2 hidden size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full opacity-0 outline-none transition-opacity group-hover/pane:opacity-100 focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/60 sm:grid [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Full-screen viewer: the whole photo (uncropped), previous/next, thumbnails,
 * swipe between images, and tap or click to zoom, then move to pan.
 */
function ImageViewer({
  images,
  name,
  index,
  onIndex,
  onClose,
}: {
  images: ProductImage[];
  name: string;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const press = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = images.length;
  const current = images[Math.min(index, count - 1)]!;

  const go = (i: number) => {
    setZoomed(false);
    onIndex((i + count) % count);
  };

  return (
    <D.Root open onOpenChange={(open) => !open && onClose()}>
      <D.Portal>
        <D.Backdrop className="fixed inset-0 z-[60] bg-zinc-950/95 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <D.Popup
          className="fixed inset-0 z-[60] flex flex-col text-white outline-none transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") go(index - 1);
            else if (e.key === "ArrowRight") go(index + 1);
          }}
        >
          <div className="flex items-center gap-3 py-2 pr-2 pl-4 sm:pl-6">
            <D.Title className="min-w-0 flex-1 truncate text-sm font-medium">{name}</D.Title>
            {count > 1 && (
              <p className="text-sm text-white/70 tabular-nums">
                {index + 1} / {count}
              </p>
            )}
            <D.Close
              aria-label="Close"
              className="grid size-11 cursor-pointer place-items-center rounded-full outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white"
            >
              <XIcon className="size-5" aria-hidden />
            </D.Close>
          </div>
          <D.Description className="sr-only">
            {zoomed ? "Zoomed in. Move to look around." : "Tap or click the image to zoom in."}
            {count > 1 && " Use the left and right arrow keys to change image."}
          </D.Description>

          <div className="relative min-h-0 flex-1">
            <button
              key={current.url}
              type="button"
              aria-pressed={zoomed}
              aria-label={zoomed ? "Zoom out" : "Zoom in"}
              onPointerDown={(e) => {
                press.current = { x: e.clientX, y: e.clientY };
                swiped.current = false;
              }}
              onPointerMove={(e) => zoomed && setZoomOrigin(e)}
              onPointerUp={(e) => {
                const start = press.current;
                press.current = null;
                if (!start || zoomed || count < 2 || e.pointerType === "mouse") return;
                const dx = e.clientX - start.x;
                if (Math.abs(dx) > 50) {
                  swiped.current = true;
                  go(dx < 0 ? index + 1 : index - 1);
                }
              }}
              onClick={(e) => {
                if (swiped.current) return;
                setZoomOrigin(e);
                setZoomed((z) => !z);
              }}
              className={cn(
                "absolute inset-0 block overflow-hidden outline-none animate-in fade-in duration-200",
                zoomed ? "cursor-zoom-out touch-none" : "cursor-zoom-in touch-pan-y",
              )}
            >
              <span
                className="absolute inset-0 block transition-transform duration-200 ease-out"
                style={{
                  transform: zoomed ? `scale(${ZOOM})` : undefined,
                  transformOrigin: "var(--zoom-x, 50%) var(--zoom-y, 50%)",
                }}
              >
                <Image src={current.url} alt={current.alt || name} fill sizes="100vw" className="object-contain" />
              </span>
            </button>

            {count > 1 && (
              <>
                <ViewerArrow label="Previous image" className="left-2 sm:left-4" onClick={() => go(index - 1)}>
                  <ChevronLeftIcon className="size-6" aria-hidden />
                </ViewerArrow>
                <ViewerArrow label="Next image" className="right-2 sm:right-4" onClick={() => go(index + 1)}>
                  <ChevronRightIcon className="size-6" aria-hidden />
                </ViewerArrow>
              </>
            )}
          </div>

          {count > 1 && (
            <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden">
              {images.map((img, i) => (
                <button
                  key={`${img.url}-${i}`}
                  type="button"
                  aria-label={`Show image ${i + 1}`}
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => go(i)}
                  className={cn(
                    "relative aspect-[4/5] w-12 shrink-0 cursor-pointer overflow-hidden rounded-lg outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-white sm:w-14",
                    i === index ? "ring-2 ring-white" : "opacity-50 hover:opacity-100",
                  )}
                >
                  <Image src={img.url} alt="" fill sizes="56px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </D.Popup>
      </D.Portal>
    </D.Root>
  );
}

function ViewerArrow({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/40 outline-none backdrop-blur transition-colors hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white",
        className,
      )}
    >
      {children}
    </button>
  );
}
