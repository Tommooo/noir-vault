import Link from "next/link";
import GuidePage from "@/components/GuidePage";
import NextPrint from "@/components/NextPrint";
import { pageMetadata } from "@/lib/metadata";
import { emailReady } from "@/lib/order-email";
import styles from "./page.module.css";

export const metadata = pageMetadata({
  title: "Free money wallpaper for your phone",
  description: "Millionaire Loading as a free wallpaper for your phone or computer. No sign-up.",
  path: "/wallpaper",
});

export default function WallpaperPage() {
  return (
    <GuidePage title="Still loading, on your phone" lead="Millionaire Loading as a wallpaper. It’s free, and there’s no sign-up.">
      <div className={styles.pair}>
        <figure>
          <img src="/images/real/wallpaper-phone.webp" width={600} height={1300} alt="The poster as a phone wallpaper, with clear black above it for the clock" />
          <a className="cta" href="/downloads/millionaire-loading-phone.jpg" download>
            Save for your phone
          </a>
        </figure>
        <figure>
          <img src="/images/real/wallpaper-computer.webp" width={1400} height={788} alt="The pile of notes from the poster, filling a wide screen" />
          <a className="cta" href="/downloads/millionaire-loading-computer.jpg" download>
            Save for your computer
          </a>
        </figure>
      </div>
      <p>
        On an iPhone, the picture may open in a new page. Touch and hold it, then choose Save to Photos.
      </p>
      <p>Yours to use on your own screens. Please don’t print or sell it.</p>
      <p>
        <Link href="/">See the real thing, framed</Link>
      </p>
      {emailReady() && process.env.ORDER_ALERT_TO?.trim() ? <NextPrint /> : null}
    </GuidePage>
  );
}
