import { SiteControls } from "@/features/admin/management";
import { getControls } from "@/lib/admin/management";
import type { Metadata } from "next";

import { AdminOverviewView } from "@/features/admin/admin-views";
import { requirePlatformAdmin } from "@/lib/admin/auth";
import { getAdminOverview } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminPage() {
  const account = await requirePlatformAdmin();
  const [controls, overview] = await Promise.all([
    getControls(),
    getAdminOverview(account),
  ]);
  return (
    <div className="space-y-6">
      <SiteControls controls={controls} />
      <AdminOverviewView overview={overview} />
    </div>
  );
}
