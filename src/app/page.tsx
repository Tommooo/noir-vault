import Link from "next/link";
import GalleryRail from "@/components/GalleryRail";
import TiltFrame from "@/components/TiltFrame";
import { artworks } from "@/lib/artworks";
import { FROM_PRICE_LABEL } from "@/lib/site";

export default function Home() {
  const hero = artworks[0];
  return (
    <main>
      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="kicker">Collection 01 · six studies</p>
          <h1>Noir Vault</h1>
          <p className="hero-price" data-testid="hero-from-price">
            {FROM_PRICE_LABEL}
          </p>
          <p className="lede">
            Framed photographic editions for London rooms. Black, gold, and a 20 mm wood frame, hung in daylight as well as dusk.
          </p>
          <div className="hero-actions">
            <Link className="cta" href="/#editions">
              View the six studies
            </Link>
            <Link className="text-link" href={`/editions/${hero.slug}`}>
              Open {hero.name}
            </Link>
          </div>
        </div>
        <div className="hero-stage">
          <TiltFrame slug={hero.slug} alt={hero.alt} priority />
          <p className="hero-caption">
            <em>01</em> {hero.name}
          </p>
        </div>
      </section>

      <GalleryRail />

      <section className="craft" id="craft">
        <div className="craft-copy">
          <p className="kicker">The frame</p>
          <h2>Twenty millimetres of quiet wood.</h2>
          <p>
            Each edition is an archival giclée print, glazed with Clarity+ acrylic, and hand-framed in the UK. The current
            moulding is 20 mm matte-black UK timber, with no mount, ready to hang.
          </p>
          <ul className="specs">
            <li>Archival giclée on fine-art paper</li>
            <li>Clarity+ museum-grade acrylic</li>
            <li>20 mm UK timber gallery frame</li>
            <li>Matte Black available now · Natural Oak and Smoked Walnut coming soon</li>
          </ul>
        </div>
        <figure className="craft-figure">
          <img src="/images/craft/frame-macro.webp" alt="Close-up of a 20 mm matte-black wood frame" width={720} height={1280} />
        </figure>
      </section>

      <section className="rooms-editorial">
        <div className="section-head">
          <div>
            <p className="kicker">In the room</p>
            <h2>Daylight first. Then dusk.</h2>
          </div>
          <p className="muted">Open any edition to hang it in a daylight room, a gallery dusk room, or a frame close-up.</p>
        </div>
        <div className="room-pair">
          <figure>
            <img src="/images/rooms/daylight-london.webp" alt="Daylight London apartment with an empty limestone wall" />
            <figcaption>Daylight Room</figcaption>
          </figure>
          <figure>
            <img src="/images/rooms/gallery-dusk.webp" alt="Gallery dusk room with a dark leather sofa" />
            <figcaption>Gallery Dusk</figcaption>
          </figure>
        </div>
      </section>
    </main>
  );
}
