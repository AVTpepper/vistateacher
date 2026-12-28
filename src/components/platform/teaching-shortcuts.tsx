import Link from "next/link";
import {
  Bookmark,
  BookOpen,
  FileText,
  FolderOpen,
  MessageCircle,
  Sparkles,
} from "lucide-react";

const tools = {
  browse: { href: "/resources", label: "Browse resources", icon: BookOpen },
  meet: { href: "/network", label: "Meet teachers", icon: MessageCircle },
  saved: { href: "/app?view=saved", label: "Saved posts", icon: Bookmark },
  mine: {
    href: "/resources?view=mine",
    label: "My resources",
    icon: FolderOpen,
  },
  lesson: { href: "/ai-lessons", label: "Build a lesson", icon: Sparkles },
  worksheet: {
    href: "/worksheets/new",
    label: "Create a worksheet",
    icon: FileText,
  },
  share: { href: "/resources/new", label: "Share a resource", icon: BookOpen },
  discuss: {
    href: "/forum/new",
    label: "Start a discussion",
    icon: MessageCircle,
  },
};

export function TeachingShortcuts({
  dashboard = false,
  firstDay = false,
}: {
  dashboard?: boolean;
  firstDay?: boolean;
}) {
  const entries: (keyof typeof tools)[] = firstDay
    ? ["browse", "meet", "lesson"]
    : dashboard
      ? ["saved", "mine", "lesson", "worksheet", "share", "discuss"]
      : ["lesson", "worksheet", "mine", "share"];
  return (
    <nav
      aria-label={dashboard ? "Dashboard quick actions" : "Teaching tools"}
      className="bg-secondary/65 grid grid-cols-2 gap-1 rounded-2xl p-2 sm:flex sm:flex-wrap sm:justify-between"
    >
      {entries.map((key) => {
        const { href, label, icon: Icon } = tools[key];
        return (
          <Link
            key={key}
            href={href}
            className="hover:bg-card flex min-h-11 items-center gap-2 rounded-xl px-2 text-xs font-bold sm:text-sm"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {!dashboard && key === "lesson" ? "Create a lesson" : label}
          </Link>
        );
      })}
    </nav>
  );
}
