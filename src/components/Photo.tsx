const WIDTHS = [800, 1400, 2400] as const;

const srcSet = (name: string, format: "avif" | "webp", widths: readonly number[]) =>
  widths.map((width) => `/images/print/${name}-${width}.${format} ${width}w`).join(", ");

/** The upright crops for phones, and their shapes, so the page keeps the right space for them while they load. */
const TALL: Record<string, readonly [number, number]> = { "desk-noir": [1200, 1500], "sofa-large-noir": [1100, 1390], "sofa-small-noir": [1100, 1390] };

/** One of the site's photos. `tall` means there is a second, upright crop for phones. */
export default function Photo({
  name,
  width,
  height,
  sizes,
  alt,
  tall: upright = false,
  widths = WIDTHS,
  priority = false,
}: {
  name: string;
  width: number;
  height: number;
  sizes: string;
  alt: string;
  tall?: boolean;
  widths?: readonly number[];
  priority?: boolean;
}) {
  const media = "(max-width: 899px) and (orientation: portrait)";
  const [tallWidth, tallHeight] = TALL[name] ?? [width, height];
  return (
    <picture>
      {upright ? (
        <>
          <source media={media} width={tallWidth} height={tallHeight} type="image/avif" srcSet={`/images/print/${name}-tall.avif`} />
          <source media={media} width={tallWidth} height={tallHeight} type="image/webp" srcSet={`/images/print/${name}-tall.webp`} />
        </>
      ) : null}
      <source type="image/avif" srcSet={srcSet(name, "avif", widths)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(name, "webp", widths)} sizes={sizes} />
      <img
        src={`/images/print/${name}-${widths[1]}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}
