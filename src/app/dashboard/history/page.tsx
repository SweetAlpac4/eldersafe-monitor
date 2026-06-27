import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/session";
import FallHistoryClient from "./history-client";

// Proteksi sama seperti dashboard utama (lihat dashboard/page.tsx) -
// verifikasi ulang session secara kriptografis, bukan cuma cek proxy.
export default async function FallHistoryPage() {
  const session = await getVerifiedSession();

  if (!session) {
    redirect("/login");
  }

  return <FallHistoryClient />;
}
