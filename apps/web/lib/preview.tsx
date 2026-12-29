import { ImageResponse } from "next/og";
import sharp from "sharp";

// The picture that chat apps show with a link. They add the page's title and description themselves.
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

/** Up to three photos side by side, or the logo if there are none. */
export async function previewImage(found: (string | null)[]) {
  // The sample drawings are SVGs on our own site, which this cannot load.
  const photos = found.filter((p) => p?.startsWith("http")).slice(0, 3) as string[];
  const [first] = photos;
  /* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
  const drawn = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 24, background: "#15141a" }}>
      {first && <img src={first} width={1320} height={1980} style={{ position: "absolute", left: -60, top: -675, filter: "blur(24px)", opacity: 0.35 }} />}
      {photos.map((p) => <img key={p} src={p} width={photos.length === 1 ? 420 : 372} height={photos.length === 1 ? 630 : 558} style={{ objectFit: "cover", borderRadius: photos.length === 1 ? 0 : 8 }} />)}
      {!first && (
        <svg width="320" height="320" viewBox="2 1 20 21">
          <path fill="#e9a23b" d="M12 12c-3.2 0-6 3-6 5.8C6 20 7.6 21 9.3 21c1 0 1.8-.5 2.7-.5s1.7.5 2.7.5c1.7 0 3.3-1 3.3-3.2C18 15 15.2 12 12 12zM4.2 8a2 2.6 0 1 0 .01 0zM9 3a2 2.7 0 1 0 .01 0zM15 3a2 2.7 0 1 0 .01 0zM19.8 8a2 2.6 0 1 0 .01 0z" />
        </svg>
      )}
    </div>,
    size,
  );
  // It draws PNGs, which are too big for some chat apps when they hold photos.
  const jpeg = await sharp(await drawn.arrayBuffer()).jpeg({ quality: 82 }).toBuffer();
  // Kept for an hour, so a photo that is changed or deleted does not stay for long.
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
}
