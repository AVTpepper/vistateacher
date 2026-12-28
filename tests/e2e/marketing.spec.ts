import { expect, test } from "@playwright/test";

test("renders the VistaTeacher marketing foundation", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "A staffroom beyond your school." }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await expect(
    page.getByAltText(
      "Two teachers folding coloured paper strips together in a classroom",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Join free" }).first(),
  ).toBeVisible();
  await expect(page).toHaveTitle(/VistaTeacher/);

  await expect(
    page.getByRole("link", { name: "Compare plans" }),
  ).toHaveAttribute("href", "/pricing");
  await expect(page.getByText("Become a founding teacher")).toBeVisible();
  await page.getByRole("link", { name: "Try a lesson" }).click();
  const sample = page.locator("#sample");
  await expect(
    sample.getByRole("button", { name: "Previous slide" }),
  ).toBeDisabled();
  await sample.getByRole("button", { name: "Next slide" }).click();
  await expect(
    sample.getByRole("heading", { name: "Make the pieces" }),
  ).toBeVisible();
  await sample
    .getByRole("button", { name: "Lesson plan", exact: true })
    .click();
  await expect(
    sample.getByText("Comparing unit fractions").first(),
  ).toBeVisible();
  await sample.getByRole("button", { name: "Worksheet", exact: true }).click();
  await expect(
    sample.getByRole("button", { name: "Print worksheet" }),
  ).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(
    page.getByRole("heading", { name: "Which piece is bigger?" }),
  ).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await page.emulateMedia({ media: "screen" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(
    await page
      .getByAltText(
        "Two teachers folding coloured paper strips together in a classroom",
      )
      .evaluate((image: HTMLImageElement) => image.naturalWidth > 0),
  ).toBe(true);

  await expect(
    page.getByRole("link", { name: "Pricing" }).first(),
  ).toHaveAttribute("href", "/pricing");
  await page.goto("/pricing");
  await expect(
    page.getByRole("heading", {
      name: "Connect for free. Add Plus for more AI planning.",
    }),
  ).toBeVisible();
  await expect(page.getByText("$9 USD / month", { exact: true })).toBeVisible();

  const plusPlan = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Plus", exact: true }) });
  await expect(
    plusPlan.getByRole("link", { name: "Choose Plus" }),
  ).toHaveAttribute("href", "/sign-up?plan=plus&interval=month");

  await plusPlan.getByRole("link", { name: "Choose Plus" }).click();
  await expect(page).toHaveURL(/\/sign-up\?plan=plus&interval=month$/);
  await expect(page.getByText("Plus · $9 USD monthly")).toBeVisible();
  await expect(
    page.getByText(
      "Create your educator account to continue with VistaTeacher Plus.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }).last(),
  ).toHaveAttribute("href", "/sign-in?plan=plus&interval=month");
});

test("password recovery keeps the requested worksheet and query", async ({
  page,
}) => {
  const destination = encodeURIComponent("/worksheets/new?lesson=example");
  await page.goto("/sign-in?returnTo=" + destination);
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("link", { name: "Back to sign in" }),
  ).toHaveAttribute("href", "/sign-in?returnTo=" + destination);
  await expect(
    page.locator("header a[href^='/sign-up']").first(),
  ).toHaveAttribute("href", "/sign-up?returnTo=" + destination);
});

test("opens the marketing navigation on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const menuButton = page.getByRole("button", { name: "Open main menu" });
  const mainNavigation = page.getByRole("navigation", {
    name: "Main navigation",
  });

  await expect(menuButton).toBeVisible();
  await expect(
    mainNavigation.getByRole("link", { name: "About" }),
  ).toBeHidden();
  await expect(
    mainNavigation.getByRole("link", { name: "Create account" }),
  ).toBeHidden();

  await page.evaluate(() => window.scrollTo(0, 500));
  await expect
    .poll(() =>
      page
        .getByRole("banner")
        .evaluate((header) => Math.round(header.getBoundingClientRect().top)),
    )
    .toBe(0);
  const scrollPosition = await page.evaluate(() => window.scrollY);

  await menuButton.click();

  await expect(
    page.getByRole("button", { name: "Close main menu" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    mainNavigation.getByRole("link", { name: "About" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator("#mobile-navigation")
        .evaluate((menu) => Math.round(menu.getBoundingClientRect().top)),
    )
    .toBe(64);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollPosition);
  await expect(page.locator("#mobile-navigation")).toHaveCSS(
    "max-width",
    "320px",
  );
  await expect(page.locator("#mobile-navigation")).toHaveCSS(
    "max-height",
    "780px",
  );
  expect(
    await page
      .locator("#mobile-navigation")
      .evaluate((menu) => menu.getBoundingClientRect().width),
  ).toBeLessThanOrEqual(320);
  expect(
    await page
      .locator("#mobile-navigation")
      .evaluate((menu) => menu.getBoundingClientRect().height),
  ).toBeLessThan(844 - 64);
  await expect(
    mainNavigation.getByRole("link", { name: "Create account" }),
  ).toBeVisible();
  const mobileSignIn = mainNavigation.getByRole("link", {
    name: "Sign in",
    exact: true,
  });
  await expect(mobileSignIn).toBeVisible();
  await expect(mobileSignIn).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(mobileSignIn).toHaveCSS("border-top-style", "solid");
  expect(
    await mobileSignIn.evaluate((link) => link.getBoundingClientRect().height),
  ).toBeGreaterThanOrEqual(44);
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");

  await page.keyboard.press("Escape");

  await expect(
    page.getByRole("button", { name: "Open main menu" }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(
    mainNavigation.getByRole("link", { name: "About" }),
  ).toBeHidden();
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");

  await menuButton.click();

  await mainNavigation.getByRole("link", { name: "About" }).click();

  await expect(page).toHaveURL(/\/about$/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Open main menu" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("protects the platform shell without a server session", async ({
  page,
}) => {
  for (const path of [
    "/app",
    "/discover",
    "/network",
    "/worksheets/new?lesson=example",
    "/worksheets/example?view=answer-key&from=pack",
    "/lessons/example",
    "/settings/billing/checkout?interval=month",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?returnTo=/);
    expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path);
    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
  }
});

test("keeps sign-in details entered before scripts load", async ({ page }) => {
  let release!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await scriptsReady;
    await route.continue();
  });
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  try {
    await page.goto("/sign-in", { waitUntil: "commit" });
    await expect(submit).toBeDisabled();
    await page.getByLabel("Email address").fill("community@vista.local");
    await page.getByLabel("Password", { exact: true }).fill("VistaTeacher1!");
  } finally {
    release();
  }
  await expect(submit).toBeEnabled({ timeout: 15_000 });
  await submit.click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
});

test("exposes accessible account entry and recovery routes", async ({
  page,
}) => {
  await page.goto("/sign-in");

  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();

  await expect(
    page.getByRole("link", { name: "Forgot password?" }),
  ).toHaveAttribute("href", "/forgot-password");
  await page.goto("/forgot-password");
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();

  await page.goto("/sign-up");
  await expect(
    page.getByRole("button", { name: "Show password" }),
  ).toBeVisible();
});

test("publishes help and legal pages", async ({ page }) => {
  await page.goto("/help");
  await expect(
    page.getByRole("heading", { name: "Answers for getting started." }),
  ).toBeVisible();

  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy Policy" }),
  ).toBeVisible();

  await page.goto("/cookies");
  await expect(
    page.getByRole("heading", { name: "Cookie Policy" }),
  ).toBeVisible();

  await page.goto("/terms");
  await expect(
    page.getByRole("heading", { name: "Terms of Service" }),
  ).toBeVisible();
});
