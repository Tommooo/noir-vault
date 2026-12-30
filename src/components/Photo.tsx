const WIDTHS = [800, 1400, 2400] as const;

const srcSet = (name: string, format: "avif" | "webp", widths: readonly number[]) =>
  widths.map((width) => `/images/stack/${name}-${width}.${format} ${width}w`).join(", ");

/** One of the site's photos. `tall` means there is a second, upright crop for phones. */
export default function Photo({
  name,
  width,
  height,
  sizes,
  alt,
  tall = false,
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
  const upright = "(max-width: 899px) and (orientation: portrait)";
  return (
    <picture>
      {tall ? (
        <>
          <source media={upright} type="image/avif" srcSet={`/images/stack/${name}-tall.avif`} />
          <source media={upright} type="image/webp" srcSet={`/images/stack/${name}-tall.webp`} />
        </>
      ) : null}
      <source type="image/avif" srcSet={srcSet(name, "avif", widths)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(name, "webp", widths)} sizes={sizes} />
      <img
        src={`/images/stack/${name}-${widths[1]}.webp`}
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
