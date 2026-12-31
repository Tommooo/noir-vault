import Link from "next/link";
import GuidePage from "@/components/GuidePage";
import NextPrint from "@/components/NextPrint";
import { pageMetadata } from "@/lib/metadata";
import { emailReady } from "@/lib/order-email";
import styles from "./page.module.css";

export const metadata = pageMetadata({
  title: "Free money wallpaper for phone and computer",
  description: "The Franklin print as a free wallpaper for your phone or computer. No sign-up.",
  path: "/wallpaper",
});

export default function WallpaperPage() {
  return (
    <GuidePage title="Free wallpaper" lead="The print, for your phone and your computer. No sign-up.">
      <div className={styles.pair}>
        <figure>
          <img src="/images/franklin/wallpaper-phone.webp" width={600} height={1300} alt="The print as a phone wallpaper, with plain black above it for the clock" />
          <a className="cta" href="/downloads/franklin-phone.jpg" download>
            Save for your phone
          </a>
        </figure>
        <figure>
          <img src="/images/franklin/wallpaper-computer.webp" width={1400} height={788} alt="The framed print on its wall, as a computer wallpaper" />
          <a className="cta" href="/downloads/franklin-computer.jpg" download>
            Save for your computer
          </a>
        </figure>
      </div>
      <p>
        On an iPhone, the picture may open in a new page. Touch and hold it, then choose Save to Photos.
      </p>
      <p>Yours to use on your own screens. Please don’t print or sell it.</p>
      <Link className="quiet-btn" href="/">
        See the framed print
      </Link>
      {emailReady() && process.env.ORDER_ALERT_TO?.trim() ? <NextPrint /> : null}
    </GuidePage>
  );
}
