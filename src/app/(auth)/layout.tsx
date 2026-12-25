import type { Metadata } from "next";

import { homeCopy } from "@/features/marketing/home-copy";
import { Suspense } from "react";
import { AuthHeader } from "@/components/marketing/marketing-shell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="bg-cream h-16" />}>
        <AuthHeader />
      </Suspense>
      <main className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(28rem,0.72fr)]">
        <section className="bg-sidebar text-sidebar-foreground relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-center">
          <p className="max-w-xl font-serif text-5xl leading-tight">
            {homeCopy.title}{" "}
            <em className="text-apricot">{homeCopy.emphasis}</em>
          </p>
          <p className="mt-6 max-w-lg text-lg leading-relaxed">
            {homeCopy.intro}
          </p>
        </section>
        <section className="bg-cream flex items-center justify-center px-5 py-12">
          <div className="w-full max-w-md">
            <div className="surface-card p-6 sm:p-8">{children}</div>
          </div>
        </section>
      </main>
    </div>
  );
}
