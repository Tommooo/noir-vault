import HeroPreload from "@/components/HeroPreload";
import ProductShowcase from "@/components/ProductShowcase";

const HERO_SIZES = "(max-width: 899px) 78vw, 36vw";

export default function Home() {
  return (
    <main>
      <HeroPreload sizes={HERO_SIZES} />
      <ProductShowcase />
    </main>
  );
}
