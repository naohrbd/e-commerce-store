import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HomeSection } from "@/lib/validation";
import { SmartLink } from "./SmartLink";

type Props = Extract<HomeSection, { type: "hero" }>;

/** Headline banner: "split" (text beside the image) or "overlay" (text on the image). */
export function HeroBanner({ eyebrow, heading, text, primary, secondary, image, alt, layout }: Props) {
  if (!heading && !image) return null;
  const overlay = layout === "overlay" && Boolean(image);

  const buttons = (
    <div className="mt-6 flex flex-wrap gap-3">
      {primary.label && primary.href && (
        <SmartLink href={primary.href} className={buttonVariants({ size: "xl" })}>
          {primary.label}
        </SmartLink>
      )}
      {secondary.label && secondary.href && (
        <SmartLink
          href={secondary.href}
          className={cn(
            buttonVariants({ variant: "outline", size: "xl" }),
            "shadow-none hover:shadow-none",
            overlay && "border-white/60 bg-white/10 text-white hover:bg-white/20 hover:text-white",
          )}
        >
          {secondary.label}
        </SmartLink>
      )}
    </div>
  );

  const copy = (
    <>
      {eyebrow && (
        <p className={cn("text-xs font-semibold tracking-widest uppercase", overlay ? "text-white/80" : "text-primary")}>
          {eyebrow}
        </p>
      )}
      {heading && (
        <h2 className={cn("mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl", overlay && "text-white")}>
          {heading}
        </h2>
      )}
      {text && (
        <p className={cn("mt-4 max-w-xl text-base text-pretty sm:text-lg", overlay ? "text-white/85" : "text-muted-foreground")}>
          {text}
        </p>
      )}
      {buttons}
    </>
  );

  if (overlay) {
    return (
      <section aria-label={heading || "Featured"} className="relative isolate overflow-hidden rounded-3xl">
        <Image src={image} alt={alt} fill sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/70 via-black/40 to-black/10" aria-hidden />
        <div className="max-w-2xl px-6 py-16 sm:px-12 sm:py-24">{copy}</div>
      </section>
    );
  }

  return (
    <section
      aria-label={heading || "Featured"}
      className={cn("grid overflow-hidden rounded-3xl bg-accent", image && "lg:grid-cols-2")}
    >
      <div className={cn("flex flex-col justify-center px-6 py-12 sm:px-12 sm:py-16", !image && "items-center text-center")}>
        {copy}
      </div>
      {image && (
        <div className="relative min-h-72 sm:min-h-96">
          <Image src={image} alt={alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
      )}
    </section>
  );
}
