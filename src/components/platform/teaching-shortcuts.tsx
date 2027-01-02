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
      ? ["lesson", "worksheet", "saved", "mine", "share", "discuss"]
      : ["lesson", "worksheet", "mine", "share"];
  return (
    <nav
      aria-label={dashboard ? "Dashboard quick actions" : "Teaching tools"}
      className="teaching-shortcut-grid"
    >
      {entries.map((key) => {
        const { href, label, icon: Icon } = tools[key];
        return (
          <Link
            key={key}
            href={href}
            className="teaching-shortcut-link"
            data-primary={key === "lesson" ? "true" : undefined}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {!dashboard && key === "lesson" ? "Create a lesson" : label}
          </Link>
        );
      })}
    </nav>
  );
}
