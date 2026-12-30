import WallTry from "@/components/WallTry";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Try it on your wall",
  description: "See the Millionaire Loading framed print on five wall colours, or on a photo of your own wall, at the right scale.",
  path: "/wall",
});

export default function WallPage() {
  return (
    <main id="main" tabIndex={-1} className="wide-page">
      <header>
        <h1>Try it on your wall</h1>
        <p>Pick a paint colour, or use a photo of the room it’s going in.</p>
      </header>
      <WallTry />
    </main>
  );
}
