import { NewsTableClient } from "@/components/admin/NewsTableClient";

export default function PublishedNewsPage() {
  return <NewsTableClient title="Published News" defaultStatus="published" />;
}
