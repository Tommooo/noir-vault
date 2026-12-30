const WIDTHS = [800, 1400, 2400] as const;

const srcSet = (name: string, format: "avif" | "webp", widths: readonly number[]) =>
  widths.map((width) => `/images/real/${name}-${width}.${format} ${width}w`).join(", ");

/** One of the site's photos. `tall` means there is a second, upright crop for phones. */
export default function Photo({
  name,
  width,
  height,
  sizes,
  alt,
  tall = false,
  widths = WIDTHS,
}: {
  name: string;
  width: number;
  height: number;
  sizes: string;
  alt: string;
  tall?: boolean;
  widths?: readonly number[];
}) {
  const upright = "(max-width: 899px) and (orientation: portrait)";
  return (
    <picture>
      {tall ? (
        <>
          <source media={upright} type="image/avif" srcSet={`/images/real/${name}-tall.avif`} />
          <source media={upright} type="image/webp" srcSet={`/images/real/${name}-tall.webp`} />
        </>
      ) : null}
      <source type="image/avif" srcSet={srcSet(name, "avif", widths)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(name, "webp", widths)} sizes={sizes} />
      <img
        src={`/images/real/${name}-${widths[1]}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}
