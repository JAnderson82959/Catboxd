import { getProfile } from "@/lib/data";
import { previewImage } from "@/lib/preview";

export { contentType, size } from "@/lib/preview";
export const alt = "This person’s favorite pets";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const found = await getProfile((await params).username);
  return previewImage((found?.favorites.length ? found.favorites : found?.pets ?? []).map((a) => a.photo));
}
