import { previewImage } from "@/lib/preview";

export { contentType, size } from "@/lib/preview";
export const alt = "Catboxd";

export default function Image() {
  return previewImage([]);
}
