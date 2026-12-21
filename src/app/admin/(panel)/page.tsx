import { requireAdmin } from "@/server/auth/guards";

export default async function AdminPage() {
  await requireAdmin();
  return <h1 className="font-serif text-3xl font-semibold text-navy">Pregled</h1>;
}
