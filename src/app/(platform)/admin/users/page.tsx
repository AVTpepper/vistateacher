import type { Metadata } from "next";

import { UserDirectory } from "@/features/admin/management";
import { getControls } from "@/lib/admin/management";
import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/admin/auth";
import { getAdminUsers } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Users | Administration" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ after?: string }>;
}) {
  const account = await requirePlatformAdmin();
  const { after } = await searchParams;
  const [users, controls] = await Promise.all([
    getAdminUsers(account, after),
    getControls(),
  ]);
  return (
    <>
      <UserDirectory
        users={users.slice(0, 50)}
        paused={controls.signupsPaused}
      />
      <div className="mt-4 flex gap-4 text-sm font-bold underline">
        {after && <Link href="/admin/users">First page</Link>}
        {users.length > 50 && (
          <Link
            href={"/admin/users?after=" + encodeURIComponent(users[49].uid)}
          >
            Next page
          </Link>
        )}
      </div>
    </>
  );
}
