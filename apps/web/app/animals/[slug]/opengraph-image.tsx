import { getAnimal } from "@/lib/data";
import { previewImage } from "@/lib/preview";

export { contentType, size } from "@/lib/preview";
export const alt = "Photo of this pet";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const found = await getAnimal((await params).slug);
  return previewImage([found?.animal.photo ?? null]);
}
