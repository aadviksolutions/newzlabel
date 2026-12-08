import { NewsTableClient } from "@/components/admin/NewsTableClient";

export default function DraftsPage() {
  return <NewsTableClient title="Editorial Drafts" defaultStatus="under_editing" />;
}
