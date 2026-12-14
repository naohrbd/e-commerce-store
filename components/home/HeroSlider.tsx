"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HomeSection } from "@/lib/validation";
import { SmartLink } from "./SmartLink";

type Props = Extract<HomeSection, { type: "slider" }>;

const ALIGN = {
  left: { box: "items-start text-left", shade: "bg-gradient-to-r from-black/70 via-black/35 to-transparent" },
  center: { box: "items-center text-center mx-auto", shade: "bg-black/45" },
  right: { box: "items-end text-right ml-auto", shade: "bg-gradient-to-l from-black/70 via-black/35 to-transparent" },
} as const;

/**
 * Full-width banner carousel (WAI-ARIA carousel pattern): previous/next and
 * dot controls, a pause button for autoplay (WCAG 2.2.2), pauses while hovered
 * or focused, starts paused for reduced-motion users, swipe on touch.
 * Off-screen slides are `inert`, so keyboard and screen readers only reach
 * the visible one.
 */
export function HeroSlider({ slides, autoplay, interval }: Props) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const reducedMotion = useReducedMotion();
  // null = follow the default (autoplay unless the visitor prefers reduced motion).
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const playing = userPlaying ?? (autoplay && !reducedMotion);
  const [held, setHeld] = useState(false); // hovered or focused
  const touchX = useRef<number | null>(null);

  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (!playing || held || count < 2) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % count);
    }, interval * 1000);
    return () => window.clearInterval(id);
  }, [playing, held, count, interval]);

  if (!count) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured offers"
      className="relative isolate overflow-hidden rounded-3xl bg-zinc-900"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start === null || end === undefined || Math.abs(end - start) < 40) return;
        go(end < start ? index + 1 : index - 1);
      }}
    >
      <div
        className="flex transition-transform duration-700 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${index * 100}%)` }}
        aria-live={playing && !held ? "off" : "polite"}
      >
        {slides.map((slide, i) => {
          const align = ALIGN[slide.align];
          const active = i === index;
          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={!active}
              inert={!active}
              className="relative h-[26rem] w-full shrink-0 sm:h-[30rem] lg:h-[34rem]"
            >
              <Image
                src={slide.image}
                alt={slide.alt}
                fill
                sizes="100vw"
                priority={i === 0}
                className="-z-10 object-cover"
              />
              <div className={cn("absolute inset-0 -z-10", align.shade)} aria-hidden />
              <div className="flex h-full w-full px-6 pb-16 sm:px-12 lg:px-16">
                <div className={cn("flex max-w-xl flex-col justify-center", align.box)}>
                  {slide.eyebrow && (
                    <p className="text-xs font-semibold tracking-widest text-white/80 uppercase">{slide.eyebrow}</p>
                  )}
                  {slide.heading && (
                    <h2 className="mt-2 text-3xl font-bold tracking-tight text-balance text-white sm:text-5xl">
                      {slide.heading}
                    </h2>
                  )}
                  {slide.text && <p className="mt-3 text-base text-pretty text-white/85 sm:text-lg">{slide.text}</p>}
                  {slide.cta.label && slide.cta.href && (
                    <SmartLink href={slide.cta.href} className={cn(buttonVariants({ size: "xl" }), "mt-6")}>
                      {slide.cta.label}
                    </SmartLink>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-2 px-4">
          <SliderButton label="Previous slide" onClick={() => go(index - 1)}>
            <ChevronLeftIcon className="size-4" aria-hidden />
          </SliderButton>
          <div className="flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-2 backdrop-blur">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "h-2 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
                  i === index ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80",
                )}
              />
            ))}
          </div>
          <SliderButton label="Next slide" onClick={() => go(index + 1)}>
            <ChevronRightIcon className="size-4" aria-hidden />
          </SliderButton>
          {autoplay && (
            <SliderButton label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setUserPlaying(!playing)}>
              {playing ? <PauseIcon className="size-4" aria-hidden /> : <PlayIcon className="size-4" aria-hidden />}
            </SliderButton>
          )}
        </div>
      )}
    </section>
  );
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED_MOTION);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

function SliderButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="inline-flex size-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur transition-colors hover:bg-black/50 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
    >
      {children}
    </button>
  );
}
