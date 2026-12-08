import { revalidatePath } from "next/cache";

export function revalidateNewsroomPaths() {
  try {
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
