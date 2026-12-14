"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon, ExternalLinkIcon, MailIcon, MapPinIcon, PhoneIcon, ShoppingBagIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/ui";
import { AdminError, AdminLoading } from "@/components/admin/AdminStates";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { ImageField, TextField, type FieldErrors } from "@/components/admin/design/fields";
import { SocialIcon } from "@/components/common/SocialIcons";
import { StoreLogo } from "@/components/common/StoreLogo";
import { publicStoreInfo, shareTitleOf, SOCIAL_LABELS, SOCIAL_NETWORKS } from "@/lib/store-profile";
import { storeProfileSchema, type StoreProfile } from "@/lib/validation";
import { useGetStoreProfileQuery, useUpdateStoreProfileMutation } from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";

export function StoreProfileAdmin() {
  const query = useGetStoreProfileQuery();
  if (query.isError && !query.data) return <AdminError error={query.error} onRetry={query.refetch} />;
  if (!query.data) return <AdminLoading label="Loading store profile" />;
  return <StoreProfileForm key={query.fulfilledTimeStamp} saved={query.data} />;
}

function StoreProfileForm({ saved }: { saved: StoreProfile }) {
  const [draft, setDraft] = useState<StoreProfile>(saved);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [save, { isLoading: saving }] = useUpdateStoreProfileMutation();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const clearError = (key: string) => {
    if (!errors[key]) return;
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[key];
      return rest;
    });
  };
  const set = <K extends keyof StoreProfile>(key: K, value: StoreProfile[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    clearError(key);
  };
  const setSocial = (network: keyof StoreProfile["social"], value: string) => {
    setDraft((d) => ({ ...d, social: { ...d.social, [network]: value } }));
    clearError(`social.${network}`);
  };

  async function onSave() {
    const parsed = storeProfileSchema.safeParse(draft);
    if (!parsed.success) {
      const map: FieldErrors = {};
      for (const issue of parsed.error.issues) map[issue.path.join(".")] ??= issue.message;
      setErrors(map);
      dispatch(toastAdded({ kind: "error", title: "Check the highlighted fields", description: "Nothing was saved yet." }));
      return;
    }
    try {
      await save(parsed.data).unwrap();
      setErrors({});
      // Header, sidebar and page titles come from the server; refresh them now.
      router.refresh();
      dispatch(toastAdded({ kind: "success", title: "Store profile saved", description: "It's now used across your store and on invoices." }));
    } catch (err) {
      dispatch(toastAdded({ kind: "error", title: "Couldn't save the store profile", description: apiErrorMessage(err) }));
    }
  }

  return (
    <div className="grid gap-6 pb-24">
      <AdminPageHeader
        title="Store profile"
        description="Your store's name, logo and contact details. They appear in the header and footer, page titles and link previews, the admin panel, and on invoices and emails."
        actions={
          <a href="/" target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
            View store <ExternalLinkIcon aria-hidden />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid gap-5">
          <Section title="Brand" description="Shown in the header, footer, browser tab and search results.">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="store-name" label="Store name" value={draft.name} maxLength={60} onChange={(v) => set("name", v)} error={errors.name} />
              <TextField
                id="store-tagline"
                label="Tagline"
                value={draft.tagline}
                maxLength={80}
                placeholder="Shop the latest"
                onChange={(v) => set("tagline", v)}
                hint="Short phrase used in page titles and the footer"
              />
              <ImageField
                id="store-logo"
                label="Logo"
                value={draft.logoUrl}
                onChange={(v) => set("logoUrl", v)}
                error={errors.logoUrl}
                optional
                hint="Wide logo on a transparent background (PNG or WebP), at least 80 px tall. Replaces the name in the header."
              />
              <ImageField
                id="store-icon"
                label="Icon"
                value={draft.iconUrl}
                onChange={(v) => set("iconUrl", v)}
                error={errors.iconUrl}
                optional
                hint="Square, at least 512 × 512 px. Used as the browser tab icon, in the admin panel and on link previews."
              />
            </div>
          </Section>

          <Section
            title="Search & link previews"
            description="What people see when your store link is shared on Facebook, WhatsApp, Messenger or X, and in Google results."
          >
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="grid content-start gap-4">
                <TextField
                  id="store-share-title"
                  label="Title"
                  value={draft.shareTitle}
                  maxLength={70}
                  placeholder={shareTitleOf({ ...draft, shareTitle: "" })}
                  onChange={(v) => set("shareTitle", v)}
                  hint={`Leave empty to use “name — tagline” · ${draft.shareTitle.length}/70 (about 60 shows in Google)`}
                />
                <TextField
                  id="store-description"
                  label="Description"
                  value={draft.description}
                  maxLength={300}
                  multiline
                  onChange={(v) => set("description", v)}
                  hint={`${draft.description.length}/300 · about 155 characters show in Google`}
                />
                <ImageField
                  id="store-share-image"
                  label="Share image"
                  value={draft.shareImageUrl}
                  onChange={(v) => set("shareImageUrl", v)}
                  error={errors.shareImageUrl}
                  optional
                  hint="1200 × 630 px (landscape). Leave empty for a generated card with your name, icon and theme colour."
                />
                <TextField
                  id="store-keywords"
                  label="Keywords"
                  value={draft.keywords}
                  maxLength={300}
                  placeholder="online shopping Bangladesh, clothing, footwear"
                  onChange={(v) => set("keywords", v)}
                  hint="Comma-separated. Optional; most search engines rely on your content instead."
                />
              </div>
              <LinkCardPreview store={draft} />
            </div>
            <p className="mt-4 text-xs text-zinc-500">
              Product pages use their own photo, name and price. Facebook and WhatsApp cache previews; after a change, re-scrape the
              link in Facebook&apos;s Sharing Debugger to refresh it there.
            </p>
          </Section>

          <Section title="Contact" description="Shown in the footer and on invoices. Leave any field empty to hide it.">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="store-email" label="Email" value={draft.email} maxLength={120} placeholder="support@yourstore.com" onChange={(v) => set("email", v)} error={errors.email} />
              <TextField id="store-phone" label="Phone" value={draft.phone} maxLength={40} placeholder="+880 1700-000000" onChange={(v) => set("phone", v)} error={errors.phone} />
              <TextField
                id="store-whatsapp"
                label="WhatsApp"
                value={draft.whatsapp}
                maxLength={20}
                placeholder="01700000000"
                onChange={(v) => set("whatsapp", v)}
                error={errors.whatsapp}
                hint="Shoppers can message you from the footer"
              />
              <TextField
                id="store-hours"
                label="Opening hours"
                value={draft.hours}
                maxLength={80}
                placeholder="10am–8pm, every day"
                onChange={(v) => set("hours", v)}
              />
              <TextField
                id="store-address"
                label="Address"
                value={draft.address}
                maxLength={240}
                multiline
                placeholder={"House 12, Road 5, Dhanmondi\nDhaka 1205, Bangladesh"}
                onChange={(v) => set("address", v)}
                hint="Line breaks are kept"
                className="sm:col-span-2"
              />
            </div>
          </Section>

          <Section title="Social media" description="Links to your pages; icons appear in the footer.">
            <div className="grid gap-4 sm:grid-cols-2">
              {SOCIAL_NETWORKS.map((n) => (
                <TextField
                  key={n}
                  id={`store-social-${n}`}
                  label={SOCIAL_LABELS[n]}
                  value={draft.social[n]}
                  maxLength={300}
                  placeholder={`https://${n === "tiktok" ? "www.tiktok.com/@yourstore" : `${n}.com/yourstore`}`}
                  onChange={(v) => setSocial(n, v)}
                  error={errors[`social.${n}`]}
                />
              ))}
            </div>
          </Section>

          <Section title="Invoices" description="Extra details printed on invoices and invoice emails.">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="store-registration"
                label="Business registration"
                value={draft.registration}
                maxLength={80}
                placeholder="Trade licence 123456 · BIN 000123456-0101"
                onChange={(v) => set("registration", v)}
                hint="Trade licence, BIN or VAT number"
              />
              <TextField
                id="store-invoice-note"
                label="Invoice footer note"
                value={draft.invoiceNote}
                maxLength={300}
                multiline
                placeholder="Returns accepted within 7 days of delivery with the original invoice."
                onChange={(v) => set("invoiceNote", v)}
              />
            </div>
          </Section>
        </div>

        <Preview store={draft} />
      </div>

      {dirty && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur"
        >
          <p className="text-sm text-zinc-700">
            <strong className="font-medium">Unsaved changes.</strong> Your store won&apos;t change until you save.
          </p>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Button
              variant="ghost"
              size="lg"
              disabled={saving}
              onClick={() => {
                setDraft(saved);
                setErrors({});
              }}
            >
              Discard
            </Button>
            <Button size="lg" onClick={onSave} disabled={saving}>
              {saving && <Spinner label="Saving" className="size-3.5" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
      <h2 className="font-semibold text-zinc-900">{title}</h2>
      <p className="mt-0.5 mb-4 text-sm text-zinc-500">{description}</p>
      {children}
    </section>
  );
}

/** Live preview of where the profile shows up: header, footer contact and invoice header. */
function Preview({ store }: { store: StoreProfile }) {
  const info = publicStoreInfo({ ...store, name: store.name || "Your store" });
  const socials = SOCIAL_NETWORKS.filter((n) => store.social[n]);
  return (
    <aside aria-label="Preview" className="grid gap-4 xl:sticky xl:top-24">
      <p className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">Preview</p>

      <figure className="grid gap-2">
        <figcaption className="text-xs text-zinc-500">Store header</figcaption>
        <div className="rounded-xl border border-zinc-200 bg-[var(--bg-base)] p-3">
          <div className="glass flex h-12 items-center gap-3 rounded-xl px-3 text-base">
            <StoreLogo store={info} height={26} />
            <span className="ml-auto h-6 w-24 rounded-full border border-zinc-200 bg-white/70" aria-hidden />
            <ShoppingBagIcon className="size-4 text-zinc-600" aria-hidden />
          </div>
        </div>
      </figure>

      <figure className="grid gap-2">
        <figcaption className="text-xs text-zinc-500">Footer</figcaption>
        <div className="grid gap-2 rounded-xl border border-zinc-200 bg-white p-4 text-xs text-zinc-600">
          <StoreLogo store={info} height={22} className="text-sm text-zinc-900" />
          {(store.tagline || store.description) && <p className="line-clamp-2">{store.tagline || store.description}</p>}
          <ul className="grid gap-1">
            {store.phone && <PreviewLine icon={PhoneIcon} text={store.phone} />}
            {store.email && <PreviewLine icon={MailIcon} text={store.email} />}
            {store.hours && <PreviewLine icon={ClockIcon} text={store.hours} />}
            {store.address && <PreviewLine icon={MapPinIcon} text={store.address} />}
          </ul>
          {socials.length > 0 && (
            <div className="flex gap-1.5">
              {socials.map((n) => (
                <span key={n} className="inline-flex size-7 items-center justify-center rounded-full border border-zinc-200" title={SOCIAL_LABELS[n]}>
                  <SocialIcon network={n} className="size-3.5" />
                </span>
              ))}
            </div>
          )}
          {!store.phone && !store.email && !store.address && !store.hours && (
            <p className="text-zinc-400">Add contact details to show them here.</p>
          )}
        </div>
      </figure>

      <figure className="grid gap-2">
        <figcaption className="text-xs text-zinc-500">Invoice header</figcaption>
        <div className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          <div className="grid min-w-0 gap-1">
            <StoreLogo store={{ ...info, iconUrl: "" }} height={24} className="text-base text-primary" />
            <p className="text-[11px] whitespace-pre-line text-zinc-500">
              {[store.address, store.phone, store.email, store.registration].filter(Boolean).join("\n") || "Address, phone and email appear here"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold tracking-widest text-zinc-400">INVOICE</p>
            <p className="font-mono text-xs font-semibold text-zinc-900">#SF-261028-A1B2C3</p>
          </div>
        </div>
      </figure>
    </aside>
  );
}

/** Approximation of a shared-link card (Facebook / WhatsApp style). */
function LinkCardPreview({ store }: { store: StoreProfile }) {
  const title = shareTitleOf({ ...store, name: store.name || "Your store" });
  const host = typeof window === "undefined" ? "yourstore.com" : window.location.host;
  return (
    <figure className="grid content-start gap-2">
      <figcaption className="text-xs text-zinc-500">Shared link preview</figcaption>
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
        <div className="relative aspect-[1200/630] w-full overflow-hidden bg-white">
          {store.shareImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview of an arbitrary pasted URL
            <img src={store.shareImageUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full flex-col justify-between bg-gradient-to-br from-accent via-white to-accent p-3">
              <StoreLogo store={{ ...publicStoreInfo(store), logoUrl: "", name: store.name || "Your store" }} height={14} className="text-[11px] text-zinc-900" />
              <p className="text-sm leading-tight font-extrabold text-zinc-900">{store.tagline || "Fashion, footwear & accessories"}</p>
              <span className="text-[8px] text-zinc-500">Generated from your name, icon and theme</span>
            </div>
          )}
        </div>
        <div className="grid gap-0.5 border-t border-zinc-200 px-3 py-2">
          <p className="truncate text-[11px] text-zinc-500 uppercase">{host}</p>
          <p className="line-clamp-2 text-sm leading-snug font-semibold text-zinc-900">{title}</p>
          <p className="line-clamp-2 text-xs text-zinc-500">{store.description || "Add a description to show it here."}</p>
        </div>
      </div>
    </figure>
  );
}

function PreviewLine({ icon: Icon, text }: { icon: typeof PhoneIcon; text: string }) {
  return (
    <li className="flex items-start gap-1.5">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-zinc-400" aria-hidden />
      <span className="whitespace-pre-line">{text}</span>
    </li>
  );
}
