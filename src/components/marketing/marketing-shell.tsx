"use client";

import { Menu, X, BookOpen, HeartHandshake, CircleHelp } from "lucide-react";
import { Wordmark } from "@/components/shared/wordmark";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SIGNED_IN_HOME } from "@/lib/auth/policy";
import { hrefWithReturnTo } from "@/lib/auth/return-to";
import { parsePlanIntent, planIntentHref } from "@/lib/billing/plan-intent";

const publicLinks = [
  { href: "/about", label: "About", icon: HeartHandshake },
  { href: "/pricing", label: "Pricing", icon: BookOpen },
  { href: "/help", label: "Help", icon: CircleHelp },
];
export function AuthHeader() {
  const params = useSearchParams();
  const intent = parsePlanIntent(
    params.get("plan") ?? undefined,
    params.get("interval") ?? undefined,
  );
  const authHref = (path: string) =>
    hrefWithReturnTo(planIntentHref(path, intent), params.get("returnTo"));
  return (
    <MarketingHeader
      signInHref={authHref("/sign-in")}
      signUpHref={authHref("/sign-up")}
    />
  );
}

export function MarketingHeader({
  signedIn = false,
  signInHref = "/sign-in",
  signUpHref = "/sign-up",
}: {
  signedIn?: boolean;
  signInHref?: string;
  signUpHref?: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !controlsRef.current?.contains(target)
      ) {
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    const screen = window.matchMedia("(min-width: 768px)");
    const close = () => setMenuOpen(false);
    screen.addEventListener("change", close);
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      screen.removeEventListener("change", close);
      root.style.overflow = previousOverflow;
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  return (
    <header className="site-bar z-50">
      <nav
        aria-label="Main navigation"
        className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-5 lg:px-8"
      >
        <Link
          href="/"
          prefetch={false}
          className="text-ink flex min-h-11 items-center gap-2 rounded-md font-serif text-xl"
        >
          <Wordmark />
        </Link>
        <div className="hidden items-center gap-2 text-sm font-semibold md:flex">
          {publicLinks.map(({ href, label }) => (
            <Link
              className="site-menu-link"
              aria-current={pathname === href ? "page" : undefined}
              href={href}
              key={href}
            >
              {label}
            </Link>
          ))}
        </div>
        <div ref={controlsRef} className="flex items-center gap-2">
          {signedIn ? (
            <Button
              asChild
              className="hidden min-[420px]:inline-flex"
              size="sm"
            >
              <Link href={SIGNED_IN_HOME}>Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                className={
                  menuOpen
                    ? "hidden sm:inline-flex"
                    : "text-ink hover:bg-sage px-2"
                }
                size="sm"
                variant="ghost"
              >
                <Link href={signInHref}>Sign in</Link>
              </Button>
              <Button
                asChild
                className="hidden min-[420px]:inline-flex"
                size="sm"
                variant="default"
              >
                <Link href={signUpHref}>Create account</Link>
              </Button>
            </>
          )}
          <Button
            type="button"
            aria-controls="mobile-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close main menu" : "Open main menu"}
            className="text-ink hover:bg-sage md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            size="icon"
            variant="ghost"
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </Button>
        </div>
        <div
          data-navigation-overlay
          className={
            menuOpen
              ? "fixed inset-x-0 top-16 bottom-0 z-40 bg-black/45 md:hidden"
              : "hidden"
          }
          onClick={() => setMenuOpen(false)}
        />
        <div
          ref={menuRef}
          id="mobile-navigation"
          aria-hidden={!menuOpen}
          className="site-menu right-3 md:hidden"
          inert={!menuOpen}
        >
          {publicLinks.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              className="site-menu-link"
              aria-current={pathname === href ? "page" : undefined}
              href={href}
              onClick={() => setMenuOpen(false)}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          ))}
          {signedIn ? (
            <Button
              asChild
              className="mt-2 w-full min-[420px]:hidden"
              size="sm"
            >
              <Link
                href={SIGNED_IN_HOME}
                onClick={() => setMenuOpen(false)}
                tabIndex={menuOpen ? 0 : -1}
              >
                Dashboard
              </Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                className="border-wine bg-wine hover:bg-wine/90 mt-2 w-full text-white hover:text-white sm:hidden"
                size="sm"
                variant="outline"
              >
                <Link
                  href={signInHref}
                  onClick={() => setMenuOpen(false)}
                  tabIndex={menuOpen ? 0 : -1}
                >
                  Sign in
                </Link>
              </Button>
              <Button
                asChild
                className="mt-2 w-full min-[420px]:hidden"
                size="sm"
                variant="accent"
              >
                <Link
                  href={signUpHref}
                  onClick={() => setMenuOpen(false)}
                  tabIndex={menuOpen ? 0 : -1}
                >
                  Create account
                </Link>
              </Button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="bg-sidebar text-sidebar-foreground/75 px-5 py-10 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sidebar-foreground font-serif text-lg">
            VistaTeacher
          </p>
          <p className="mt-1">Professional community for educators.</p>
        </div>
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-5 gap-y-2"
        >
          <Link className="hover:text-sidebar-foreground" href="/about">
            About
          </Link>
          <Link className="hover:text-sidebar-foreground" href="/pricing">
            Pricing
          </Link>
          <Link className="hover:text-sidebar-foreground" href="/help">
            Help
          </Link>
          <Link className="hover:text-sidebar-foreground" href="/privacy">
            Privacy
          </Link>
          <Link className="hover:text-sidebar-foreground" href="/cookies">
            Cookies
          </Link>
          <Link className="hover:text-sidebar-foreground" href="/terms">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
