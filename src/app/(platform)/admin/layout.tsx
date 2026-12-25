import { AdminNavigation } from "@/features/admin/admin-navigation";
import { requirePlatformAdmin } from "@/lib/admin/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePlatformAdmin();
  return (
    <div className="page-container">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-primary font-mono text-[10px] font-bold uppercase">
              Platform admin
            </p>
            <h1 className="mt-2 font-serif text-3xl">Administration</h1>
          </div>
          <AdminNavigation />
        </div>
        {children}
      </div>
    </div>
  );
}
