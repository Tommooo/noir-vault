import Link from "next/link";
import GuidePage from "@/components/GuidePage";
import NextPrint from "@/components/NextPrint";
import { pageMetadata } from "@/lib/metadata";
import { emailReady } from "@/lib/order-email";
import styles from "./page.module.css";

export const metadata = pageMetadata({
  title: "Free gold wallpaper for your phone",
  description: "The melting gold bar from Liquid Assets as a free wallpaper for your phone or computer. No sign-up.",
  path: "/wallpaper",
});

export default function WallpaperPage() {
  return (
    <GuidePage title="Take the gold with you" lead="Liquid Assets as a wallpaper. It’s free, and there’s no sign-up.">
      <div className={styles.pair}>
        <figure>
          <img src="/images/liquid/wallpaper-phone.webp" width={600} height={1300} alt="The melting gold bar on a black phone screen" />
          <a className="cta" href="/downloads/liquid-assets-phone.jpg" download>
            Save for your phone
          </a>
        </figure>
        <figure>
          <img src="/images/liquid/wallpaper-computer.webp" width={1400} height={788} alt="The melting gold bar across a wide black screen" />
          <a className="cta" href="/downloads/liquid-assets-computer.jpg" download>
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
