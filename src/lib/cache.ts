import { revalidatePath, revalidateTag } from "next/cache";

export const PUBLIC_NEWSROOM_TAG = "newsroom-public";

export function revalidateNewsroomPaths() {
  try {
    revalidateTag(PUBLIC_NEWSROOM_TAG, { expire: 0 });
    revalidatePath("/", "layout");
    revalidatePath("/en", "layout");
    revalidatePath("/hi", "layout");
    revalidatePath("/sitemap.xml");
    revalidatePath("/news-sitemap.xml");
    revalidatePath("/image-sitemap.xml");
  } catch {
    // No-op when executed inside standalone background worker (scripts/cron-worker.ts)
  }
}
