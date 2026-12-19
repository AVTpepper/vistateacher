import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireCurrentAccount } from "@/lib/auth/session";
import { getWorksheet, WorksheetActionError } from "@/lib/worksheets/server";
import { WorksheetView } from "@/features/worksheets/worksheet-view";
export const metadata: Metadata = { title: "Worksheet" };
export default async function WorksheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ worksheetId: string }>;
  searchParams: Promise<{ view?: string; from?: string }>;
}) {
  const account = await requireCurrentAccount();
  let worksheet;
  try {
    worksheet = await getWorksheet(account.uid, (await params).worksheetId);
  } catch (error) {
    if (error instanceof WorksheetActionError && error.code === "not-found")
      notFound();
    throw error;
  }
  const { view, from } = await searchParams;
  const initialMode = view === "answer-key" ? "key" : "student";
  return (
    <div className="page-container">
      <WorksheetView
        key={`${worksheet.id}:${initialMode}`}
        uid={account.uid}
        initial={worksheet}
        initialMode={initialMode}
        backToPack={from === "pack"}
      />
    </div>
  );
}
