"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminUserRow } from "@/lib/admin/server";
import type { ManagementAction } from "@/schemas/management";
import { AdminActionButton } from "./admin-action-button";

type Request = ManagementAction extends infer A
  ? A extends ManagementAction
    ? Omit<A, "reason" | "email" | "displayName" | "profile">
    : never
  : never;
const fields = [
  ["displayName", "Full name", 80],
  ["school", "School", 120],
  ["city", "City", 80],
  ["country", "Country", 80],
  ["bio", "Bio", 500],
] as const;
function ManageDialog({
  label,
  title,
  description,
  request,
  user,
}: {
  label: string;
  title: string;
  description: string;
  request: Request;
  user?: AdminUserRow;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const { reason, ...values } = data;
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/management", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...request,
          reason,
          ...(request.action === "user.edit" ? { profile: values } : values),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    } catch {
      setError("Could not confirm the change. Refresh before retrying.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          setError("");
          setOpen(v);
        }
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          size="sm"
          variant={request.action === "user.create" ? "default" : "outline"}
        >
          {label}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-wine/40 fixed inset-0 z-50 backdrop-blur-sm" />
        <Dialog.Content className="bg-card fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl p-6 shadow-xl">
          <Dialog.Title className="font-serif text-2xl">{title}</Dialog.Title>
          <Dialog.Description className="text-muted-foreground mt-2 text-sm">
            {description}
          </Dialog.Description>
          <form
            onSubmit={submit}
            className="mt-5 grid gap-3 text-sm font-semibold"
          >
            {(request.action === "user.edit" ||
              request.action === "user.create") &&
              fields
                .filter(([key]) => user || key === "displayName")
                .map(([name, text, max]) => (
                  <label key={name}>
                    {text}
                    <Input
                      name={name}
                      defaultValue={user?.[name]}
                      maxLength={max}
                      required={name === "displayName"}
                      minLength={name === "school" || name === "bio" ? 0 : 2}
                    />
                  </label>
                ))}
            {request.action === "user.create" && (
              <label>
                Email address
                <Input name="email" type="email" required autoComplete="off" />
              </label>
            )}
            <label>
              Reason for audit log
              <Input
                name="reason"
                required
                minLength={3}
                maxLength={500}
                placeholder="Leave out private information"
              />
            </label>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" disabled={busy} variant="outline">
                  Cancel
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : label}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function AddUser() {
  return (
    <ManageDialog
      label="Add educator"
      title="Create an educator account"
      description="Firebase will email a password setup link. The teacher completes their own profile before appearing in Users."
      request={{ action: "user.create" }}
    />
  );
}
export function SiteControls({
  controls,
}: {
  controls: { signupsPaused: boolean; aiPaused: boolean };
}) {
  return (
    <section className="surface-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Site controls</h2>
        {!controls.signupsPaused && <AddUser />}
      </div>
      {(
        [
          [
            "signupsPaused",
            "New registrations",
            "Pausing blocks new educator profiles. Existing members can sign in.",
          ],
          [
            "aiPaused",
            "AI generation",
            "Pausing stops new AI requests. Existing work and exports stay available.",
          ],
        ] as const
      ).map(([control, label, description]) => {
        const paused = controls[control],
          verb = paused ? "Resume" : "Pause";
        return (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            key={control}
          >
            <div className="min-w-0 flex-1 basis-52">
              <h3 className="text-sm font-bold">
                {label}{" "}
                <span className="bg-muted ml-1 inline-block rounded-full px-2 py-1 text-xs">
                  {paused ? "Paused" : "Open"}
                </span>
              </h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {description}
              </p>
            </div>
            <ManageDialog
              label={verb + (control === "aiPaused" ? " AI" : " signups")}
              title={verb + " " + label.toLowerCase() + "?"}
              description={
                paused
                  ? "New requests will be allowed again, subject to existing limits."
                  : description
              }
              request={{ action: "site.pause", control, paused: !paused }}
            />
          </div>
        );
      })}
    </section>
  );
}
export function UserDirectory({
  users,
  paused,
}: {
  users: AdminUserRow[];
  paused: boolean;
}) {
  const [query, setQuery] = useState("");
  const rows = users.filter((u) =>
    [u.displayName, u.uid, u.school]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="surface-card p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto font-serif text-2xl">Educators</h2>
        {!paused && <AddUser />}
      </div>
      <Input
        type="search"
        aria-label="Filter educators on this page"
        placeholder="Filter this page by name, school or user ID"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="mt-4 divide-y">
        {rows.map((user) => {
          const { uid, displayName, status, change } = user;
          return (
            <details key={uid} className="group py-2">
              <summary className="hover:bg-muted cursor-pointer rounded-xl p-2 text-sm">
                <span className="font-bold [overflow-wrap:anywhere]">
                  {displayName}
                </span>{" "}
                ·{" "}
                {change === "remove"
                  ? "Complimentary Plus"
                  : user.plan === "plus"
                    ? "Plus"
                    : "Community"}{" "}
                · {status}
                <span className="text-muted-foreground mt-1 block pl-4 text-xs [overflow-wrap:anywhere]">
                  {user.role.replace("_", " ")} · {user.school || uid}
                </span>
              </summary>
              <div className="flex flex-wrap gap-2 p-2">
                {user.role === "platform_admin" || status === "deleted" ? (
                  <p className="text-sm">Protected account</p>
                ) : (
                  <>
                    {status === "active" && (
                      <>
                        <ManageDialog
                          label="Edit profile"
                          title={"Edit " + displayName}
                          description="Updates the public educator profile and discovery results."
                          user={user}
                          request={{ action: "user.edit", uid }}
                        />
                        <ManageDialog
                          label="Send password reset"
                          title={"Reset access for " + displayName + "?"}
                          description="Firebase sends a link to the registered address for email and password accounts. Google accounts use Google recovery."
                          request={{ action: "user.reset", uid }}
                        />
                        {change ? (
                          <ManageDialog
                            label={
                              change === "grant"
                                ? "Grant complimentary Plus"
                                : "Remove complimentary Plus"
                            }
                            title={displayName}
                            description={
                              change === "grant"
                                ? "Plus stays active until an administrator removes it. No payment is taken."
                                : "Community limits will apply immediately. Existing work stays available."
                            }
                            request={{
                              action: "user.plus",
                              uid,
                              grant: change === "grant",
                            }}
                          />
                        ) : (
                          <span className="self-center text-xs">
                            Plan protected by billing or checkout status
                          </span>
                        )}
                      </>
                    )}
                    <AdminActionButton
                      label={status === "active" ? "Suspend" : "Reactivate"}
                      title={
                        (status === "active" ? "Suspend " : "Reactivate ") +
                        displayName +
                        "?"
                      }
                      variant={status === "active" ? "destructive" : "outline"}
                      action={{
                        action: "user.status",
                        targetId: uid,
                        status: status === "active" ? "suspended" : "active",
                      }}
                    />
                  </>
                )}
              </div>
            </details>
          );
        })}
        {!rows.length && <p>No matching educators on this page.</p>}
      </div>
    </section>
  );
}
