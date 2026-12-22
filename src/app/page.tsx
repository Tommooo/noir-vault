import Link from "next/link";
import { ViewTransition } from "react";
import FrameCorner from "@/components/FrameCorner";
import FramedPrint from "@/components/FramedPrint";
import GalleryGrid from "@/components/GalleryGrid";
import HeroPreload from "@/components/HeroPreload";
import { artworks } from "@/lib/artworks";
import { FROM_PRICE_LABEL } from "@/lib/site";

const HERO_SIZES = "(max-width: 760px) 72vw, 34vw";

export default function Home() {
  const hero = artworks[0];
  return (
    <main>
      <HeroPreload artwork={hero} sizes={HERO_SIZES} />
      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="kicker">Editions</p>
          <h1>Noir Vault</h1>
          <p className="hero-price" data-testid="hero-from-price">
            {FROM_PRICE_LABEL}
          </p>
          <p className="lede">
            Photographic prints, framed to order in the UK. 20 mm matte-black wood frame, acrylic glaze, ready to hang.
          </p>
          <div className="hero-actions">
            <Link className="text-link" href="/#editions">
              View all editions →
            </Link>
          </div>
        </div>
        <div className="hero-stage">
          <ViewTransition name={`art-${hero.slug}`}>
            <FramedPrint artwork={hero} sizes={HERO_SIZES} priority reveal />
          </ViewTransition>
          <p className="hero-caption">
            {hero.edition} {hero.name}
          </p>
        </div>
      </section>

      <GalleryGrid />

      <section className="framing" id="framing">
        <FrameCorner />
        <div className="framing-copy">
          <p className="kicker">Framing</p>
          <h2>How each print is framed</h2>
          <p>
            Each print is made to order on fine-art paper and framed in the UK in 20 mm matte-black wood, with no mount.
            It arrives ready to hang.
          </p>
          <ul className="specs">
            <li>Archival pigment print on fine-art paper</li>
            <li>Clarity+ acrylic glaze</li>
            <li>20 mm matte-black wood frame</li>
            <li>Matte Black available now · Natural Oak and Smoked Walnut coming soon</li>
          </ul>
        </div>
      </section>

      <section className="delivery-block">
        <p className="kicker">Delivery and returns</p>
        <h2>UK tracked courier</h2>
        <p>
          UK tracked courier is free on orders of £80 or more. See <Link href="/delivery">delivery</Link> for timing and{" "}
          <Link href="/returns">returns</Link> for cancellation and damaged-frame cover.
        </p>
      </section>
    </main>
  );
}
