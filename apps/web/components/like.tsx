import { plural } from "@/lib/format";
import { toggleLike } from "@/lib/actions";

export function LikeButton({ id, likes, liked }: { id: string; likes: number; liked: boolean }) {
  return (
    <form action={toggleLike.bind(null, id)}>
      <button className="link-button" aria-pressed={liked}>
        {liked ? "Liked" : "Like"}{likes > 0 && ` · ${plural(likes, "like")}`}
      </button>
    </form>
  );
}
