import { NewsTableClient } from "@/components/admin/NewsTableClient";

export default function RejectedNewsPage() {
  return <NewsTableClient title="Rejected News" defaultStatus="rejected" />;
}
