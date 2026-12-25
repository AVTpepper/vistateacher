import { SectionWave } from "./section-wave";
import { getCurrentAccount } from "@/lib/auth/session";
import { SessionAwareSiteShell } from "@/components/shared/session-aware-site-shell";

export async function ContentPage({
  eyebrow,
  title,
  intro,
  compact = false,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  const smallHeader = compact || Boolean(await getCurrentAccount());
  return (
    <SessionAwareSiteShell>
      <header className={smallHeader ? "bg-secondary/50" : "bg-cream text-ink"}>
        <div
          className={
            smallHeader
              ? "mx-auto max-w-5xl px-5 py-7 lg:px-8"
              : "mx-auto max-w-5xl px-5 py-10 lg:px-8 lg:py-14"
          }
        >
          <p className="story-label text-accent-readable">{eyebrow}</p>
          <h1
            className={
              smallHeader
                ? "mt-2 font-serif text-3xl"
                : "mt-4 max-w-3xl font-serif text-5xl leading-tight sm:text-6xl"
            }
          >
            {title}
          </h1>
          <p
            className={
              smallHeader
                ? "text-muted-foreground mt-2 max-w-2xl text-sm leading-6"
                : "text-muted-foreground mt-6 max-w-2xl text-lg leading-8"
            }
          >
            {intro}
          </p>
        </div>
      </header>
      {!smallHeader && <SectionWave className="bg-cream text-background" />}
      <div
        className={
          smallHeader
            ? "mx-auto max-w-5xl px-5 py-6 lg:px-8"
            : "mx-auto max-w-5xl px-5 py-9 lg:px-8 lg:py-12"
        }
      >
        {children}
      </div>
    </SessionAwareSiteShell>
  );
}
