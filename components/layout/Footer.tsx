import Link from "next/link";
import { ClockIcon, MailIcon, MapPinIcon, MessageCircleIcon, PhoneIcon } from "lucide-react";
import { StoreLogo } from "@/components/common/StoreLogo";
import { SocialIcon } from "@/components/common/SocialIcons";
import { getStoreProfile } from "@/lib/server/repos/site-design";
import { publicStoreInfo, SOCIAL_LABELS, SOCIAL_NETWORKS, whatsappLink } from "@/lib/store-profile";

/** Store details from the admin's store profile; empty fields are simply left out. */
export async function Footer() {
  const store = await getStoreProfile();
  const socials = SOCIAL_NETWORKS.filter((n) => store.social[n]);
  const hasContact = Boolean(store.phone || store.whatsapp || store.email || store.hours);
  const linkClass = "rounded hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

  return (
    <footer className="site-container mt-16 pb-6">
      <div className="glass grid gap-8 rounded-2xl px-6 py-8 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="grid content-start gap-3">
          <Link href="/" className="justify-self-start text-lg text-foreground" aria-label={`${store.name} home`}>
            <StoreLogo store={publicStoreInfo(store)} height={28} />
          </Link>
          {(store.tagline || store.description) && <p className="max-w-sm">{store.tagline || store.description}</p>}
          {socials.length > 0 && (
            <ul className="flex gap-2" aria-label="Follow us">
              {socials.map((n) => (
                <li key={n}>
                  <a
                    href={store.social[n]}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${store.name} on ${SOCIAL_LABELS[n]} (opens in a new tab)`}
                    className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-background/60 text-foreground/80 transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <SocialIcon network={n} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid content-start gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">Shop</h2>
          <Link href="/products" className={linkClass}>All products</Link>
          <Link href="/products?sort=popular" className={linkClass}>Bestsellers</Link>
          <Link href="/products?onSale=1" className={linkClass}>On sale</Link>
          <Link href="/profile/orders" className={linkClass}>Track your order</Link>
        </div>

        {(hasContact || store.address) && (
          <div className="grid content-start gap-2">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">Contact</h2>
            <ul className="grid gap-2">
              {store.phone && (
                <li className="flex items-start gap-2">
                  <PhoneIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <a href={`tel:${store.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>{store.phone}</a>
                </li>
              )}
              {store.whatsapp && (
                <li className="flex items-start gap-2">
                  <MessageCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <a href={whatsappLink(store.whatsapp)} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    WhatsApp {store.whatsapp}
                  </a>
                </li>
              )}
              {store.email && (
                <li className="flex items-start gap-2">
                  <MailIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <a href={`mailto:${store.email}`} className={`${linkClass} break-all`}>{store.email}</a>
                </li>
              )}
              {store.hours && (
                <li className="flex items-start gap-2">
                  <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{store.hours}</span>
                </li>
              )}
              {store.address && (
                <li className="flex items-start gap-2">
                  <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <address className="whitespace-pre-line not-italic">{store.address}</address>
                </li>
              )}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-1 border-t border-border pt-4 text-xs sm:col-span-2 sm:flex-row sm:justify-between lg:col-span-3">
          <p>
            © {store.name}. All prices in BDT.
            {store.registration && <span> · {store.registration}</span>}
          </p>
          <p>Cash on delivery available nationwide.</p>
        </div>
      </div>
    </footer>
  );
}
