import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  const diagnostics: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") diagnostics.push(message.text());
  });
  page.on("pageerror", (error) => diagnostics.push(error.message));
  page.on("requestfailed", (request) =>
    diagnostics.push(
      `${request.method()} ${request.url()}: ${request.failure()?.errorText ?? "failed"}`,
    ),
  );
  page.on("response", (response) => {
    if (response.status() >= 400)
      diagnostics.push(`${response.status()} ${response.url()}`);
  });
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("VistaTeacher1!");
  await page.getByRole("button", { name: "Sign in" }).click();
  try {
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  } catch (error) {
    throw new Error(
      `${String(error)}\nBrowser diagnostics:\n${diagnostics.join("\n") || "none"}`,
    );
  }
}

async function expectNoPageOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test("keeps every dashboard card inside narrow and wide viewports", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(120_000);
  await signIn(page, "community@vista.local");

  for (const width of [320, 360, 375, 390, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Welcome back, Alex." }),
    ).toBeVisible();
    await expectNoPageOverflow(page);

    const dashboard = page.getByTestId("dashboard");
    expect(
      await dashboard.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
      `${width}px dashboard overflow`,
    ).toBe(true);
    expect(
      await dashboard
        .locator(".surface-card, section.bg-sidebar")
        .evaluateAll(
          (elements) =>
            elements
              .map((element) => element.getBoundingClientRect())
              .filter(
                (rect) =>
                  rect.left < -0.5 || rect.right > window.innerWidth + 0.5,
              ).length,
        ),
      `${width}px clipped dashboard cards`,
    ).toBe(0);
  }
});

test("keeps message avatars fixed and focuses the rounded composer", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "community@vista.local");
  await page.goto("/messages");

  await page
    .getByRole("button")
    .filter({ hasText: "Maya Chen" })
    .first()
    .click();
  const activeConversation = page.getByRole("region", {
    name: "Conversation with Maya Chen",
  });
  await expect(page.getByLabel("Platform footer navigation")).toHaveCount(0);
  expect(
    await activeConversation.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  const avatars = activeConversation.locator(
    'img[alt="Maya Chen"], span[aria-label="Maya Chen"]',
  );
  await expect(avatars).toHaveCount(2);
  const sizes = await avatars.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return [rect.width, rect.height];
    }),
  );
  // Chromium can express exact CSS geometry with floating-point residue.
  for (const [index, [width, height]] of sizes.entries()) {
    const expected = index === 0 ? 40 : 32;
    expect(width).toBeCloseTo(expected, 3);
    expect(height).toBeCloseTo(expected, 3);
  }
  await expect
    .poll(() =>
      activeConversation
        .getByText("I sent over the organizer we discussed.")
        .evaluate((element) =>
          Number.parseFloat(getComputedStyle(element).fontSize),
        ),
    )
    .toBeLessThanOrEqual(14);

  const message = page.getByLabel("Message", { exact: true });
  await message.click();
  await expect(message).toHaveAttribute("autocomplete", "off");
  await expect(message).toHaveAttribute("inputmode", "text");
  await expect(message).toHaveAttribute("enterkeyhint", "send");
  expect(
    await message.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    ),
  ).toBeGreaterThanOrEqual(16);
  expect(
    await message.evaluate((element) => getComputedStyle(element).outlineStyle),
  ).toBe("none");
  const messageShell = message.locator(
    "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' input-shell ')][1]",
  );
  await expect(messageShell).toHaveCount(1);
  expect(
    await messageShell.evaluate((element) => element.matches(":focus-within")),
  ).toBe(true);
  await expect
    .poll(() =>
      messageShell.evaluate((element) => getComputedStyle(element).boxShadow),
    )
    .not.toBe("none");

  await page.getByRole("button", { name: "Back to conversations" }).click();
  const conversation = page
    .getByRole("button")
    .filter({ hasText: "Maya Chen" })
    .first();
  const inboxAvatar = conversation.locator(
    'img[alt="Maya Chen"], span[aria-label="Maya Chen"]',
  );
  await expect(inboxAvatar).toBeVisible();
  await expect(inboxAvatar).toHaveCSS("width", "48px");
  await expect(inboxAvatar).toHaveCSS("height", "48px");

  await page.goto("/post/demo-post");
  const comment = page.getByPlaceholder("Write a comment...");
  await comment.click();
  await expect(comment).toHaveAttribute("autocomplete", "off");
  await expect(comment).toHaveAttribute("inputmode", "text");
  await expect(comment).toHaveAttribute("enterkeyhint", "send");
  expect(
    await comment.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    ),
  ).toBeGreaterThanOrEqual(16);
  expect(
    await comment.evaluate((element) => getComputedStyle(element).outlineStyle),
  ).toBe("none");
  const commentShell = comment.locator(
    "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' input-shell ')][1]",
  );
  await expect(commentShell).toHaveCount(1);
  expect(
    await commentShell.evaluate((element) => element.matches(":focus-within")),
  ).toBe(true);
  await expect
    .poll(() =>
      commentShell.evaluate((element) => getComputedStyle(element).boxShadow),
    )
    .not.toBe("none");
});

test("signs in a seeded educator and protects platform workflows", async ({
  page,
}) => {
  await signIn(page, "community@vista.local");
  await expect(page.getByTestId("dashboard")).toBeVisible();
  await page.goto("/app");

  await expect(
    page.getByRole("heading", { name: "Community feed", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Community feed" }),
  ).toBeVisible();
  await expectNoPageOverflow(page);
  const mobileMenu = page.getByRole("button", { name: "Open menu" });
  if (await mobileMenu.isVisible()) {
    await mobileMenu.click();
    const navigation = page
      .getByLabel("Platform menu")
      .getByRole("navigation", { name: "Platform navigation" });
    await expect(navigation.getByRole("link", { name: "Feed" })).toBeVisible();
    await expect(
      navigation.getByRole("link", { name: "Dashboard" }),
    ).toBeVisible();
    await expect(
      navigation.getByRole("link", { name: "Help & feedback" }),
    ).toHaveCount(0);
    await expect(
      navigation.getByRole("link", { name: "About & policies" }),
    ).toHaveCount(0);
    await expect(
      navigation.getByRole("link", { name: "Settings" }),
    ).toHaveCount(0);
    await expect(
      navigation.getByRole("button", { name: "Log out" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Close menu" }).click();
  } else {
    const footerNavigation = page.getByLabel("Platform footer navigation");
    await expect(
      footerNavigation.getByRole("link", { name: "Plan & billing" }),
    ).toHaveAttribute("href", "/settings/billing");
    await expect(
      footerNavigation.getByRole("link", { name: "Help & feedback" }),
    ).toHaveAttribute("href", "/support");
    await expect(
      footerNavigation.getByRole("link", { name: "About & policies" }),
    ).toHaveAttribute("href", "/information");
  }

  await page.goto("/pricing");
  await expect(
    page.getByRole("link", { name: /^VistaTeacher(?: home)?$/ }).first(),
  ).toHaveAttribute("href", "/dashboard");
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveCount(0);

  await page.goto("/educators/plus-educator?tab=resources");
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Open profile menu" }),
  ).toBeVisible();
  await page.goto("/information");
  await expect(
    page.getByRole("heading", { name: "About & policies" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Privacy policy/ }),
  ).toHaveAttribute("href", "/privacy");
  await expect(
    page.getByRole("link", { name: /Contact and feedback/ }),
  ).toHaveAttribute("href", "/support");
  await expectNoPageOverflow(page);

  await page.goto("/settings/billing");
  await expect(
    page.getByRole("heading", { name: "Stripe test mode" }),
  ).toBeVisible();
  await expect(page.getByText("4242 4242 4242 4242")).toBeVisible();
  await expect(page.getByText("$0 membership fee")).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Choose the access that fits your work",
    }),
  ).toBeVisible();
  await expectNoPageOverflow(page);

  await page.goto("/support");
  await expect(
    page.getByRole("heading", { name: "Help & feedback" }),
  ).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Alex Rivera");
  await expect(page.getByLabel("Email")).toHaveValue("community@vista.local");
  await expectNoPageOverflow(page);

  await page.goto("/resources");
  await expect(
    page.getByRole("heading", { name: "Resources", exact: true }),
  ).toBeVisible();
  await expectNoPageOverflow(page);

  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Welcome back, Alex." }),
  ).toBeVisible();
  await expectNoPageOverflow(page);

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("keeps authenticated educator routes responsive and accessible", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, "community@vista.local");

  const routes = [
    "/app",
    "/dashboard",
    "/discover",
    "/network?view=followers",
    "/network?view=following",
    "/network?view=suggestions",
    "/forum",
    "/forum/demo-thread",
    "/messages",
    "/notifications",
    "/resources",
    "/resources/demo-resource",
    "/ai-lessons",
    "/worksheets",
    "/worksheets/new",
    "/profile",
    "/profile/plus-educator",
    "/settings",
    "/settings/profile",
    "/settings/security",
    "/settings/billing",
    "/support",
    "/information",
  ];

  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.ok(), `${route} response`).toBe(true);
    await expectNoPageOverflow(page);
    await expect(page.locator("main")).toHaveCount(1);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations, `${route} accessibility violations`).toEqual([]);
  }
});

test("previews and manages contextual notifications", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await signIn(page, "community@vista.local");

  await page
    .getByRole("button", { name: /^Notifications(?:, \d+ unread)?$/ })
    .click();
  const menu = page.getByLabel("Recent notifications");
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("link", { name: /Jordan Okafor followed you/ }),
  ).toHaveAttribute("href", "/profile/educator-three");
  await menu
    .getByRole("button", { name: /Mark as read: Jordan Okafor followed you/ })
    .click();
  await menu.getByRole("link", { name: "View all notifications" }).click();
  await expect(page).toHaveURL(/\/notifications$/);

  const notification = page
    .getByRole("article")
    .filter({ hasText: "Jordan Okafor followed you." });
  await notification.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("button", { name: "Archived" }).click();
  await expect(notification).toBeVisible();
  await notification.getByRole("button", { name: "Unarchive" }).click();

  await page.getByRole("button", { name: "All", exact: true }).click();
  await notification.getByRole("button", { name: "Mark as unread" }).click();
  await expect(
    notification.getByRole("button", { name: "Mark as read" }),
  ).toBeVisible();
  await notification.getByRole("button", { name: "Delete" }).click();
  await expect(notification).toHaveCount(0);
});

test("keeps administration routes responsive and accessible", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signIn(page, "admin@vista.local");

  for (const route of [
    "/admin",
    "/admin/users",
    "/admin/content",
    "/admin/reports",
    "/admin/verification",
  ]) {
    const response = await page.goto(route);
    expect(response?.ok(), `${route} response`).toBe(true);
    await expectNoPageOverflow(page);
    await expect(page.locator("main")).toHaveCount(1);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations, `${route} accessibility violations`).toEqual([]);
  }
});

test("keeps desktop platform navigation complete and within the viewport", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await page.setViewportSize({ width: 1100, height: 600 });
  await signIn(page, "community@vista.local");

  const navigation = page.getByRole("navigation", {
    name: "Primary platform navigation",
  });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole("link").first()).toHaveText(/Dashboard$/);
  expect(
    await navigation.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  for (const label of [
    "Dashboard",
    "Feed",
    "Discover",
    "Network",
    "Resources",
    "Forum",
    "Lessons",
    "Messages",
  ]) {
    await expect(navigation.getByRole("link", { name: label })).toBeVisible();
  }

  await page.getByRole("button", { name: "Open profile menu" }).click();
  const profileNavigation = page.getByLabel("Profile navigation");
  await expect(
    profileNavigation.getByRole("menuitem", { name: "Saved posts" }),
  ).toHaveAttribute("href", "/app?view=saved");
  await expect(
    profileNavigation.getByRole("menuitem", { name: "My Resources" }),
  ).toHaveAttribute("href", "/resources?view=mine");
  await expect(
    profileNavigation.getByRole("menuitem", { name: "Settings", exact: true }),
  ).toBeVisible();
  await expect(
    profileNavigation.getByRole("menuitem", { name: "Log out" }),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  const footerNavigation = page.getByLabel("Platform footer navigation");
  await footerNavigation.scrollIntoViewIfNeeded();
  await expect(
    footerNavigation.getByRole("link", { name: "About & policies" }),
  ).toBeVisible();
});

test("lets a platform administrator resolve and audit a report", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await signIn(page, "admin@vista.local");

  await page.goto("/admin/reports");
  await expect(
    page.getByRole("heading", { name: "Administration" }),
  ).toBeVisible();
  const report = page.getByRole("row").filter({ hasText: "demo-post" });
  await report.getByRole("button", { name: "Resolve" }).click();
  await page
    .getByLabel("Reason")
    .fill("Confirmed by the Phase 12 release workflow.");
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(report.getByText("resolved", { exact: true })).toBeVisible();

  await page.goto("/admin");
  await expect(
    page.getByText("Confirmed by the Phase 12 release workflow."),
  ).toBeVisible();
  await expectNoPageOverflow(page);
});

test("administrator controls protect paid plans and separate AI from registration", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium" ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS !== "true" ||
      Boolean(process.env.PLAYWRIGHT_BASE_URL),
  );
  await signIn(page, "admin@vista.local");
  await page.goto("/admin");
  async function confirm(label: string, fields: Record<string, string> = {}) {
    await page.getByRole("button", { name: label, exact: true }).click();
    const dialog = page.getByRole("dialog");
    for (const [name, value] of Object.entries(fields))
      await dialog.getByLabel(name, { exact: true }).fill(value);
    await dialog
      .getByLabel("Reason for audit log")
      .fill("Local release verification");
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await confirm("Pause signups");
  await expect(
    page.getByRole("button", { name: "Resume signups" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause AI" })).toBeVisible();
  await confirm("Resume signups");
  await confirm("Pause AI");
  await expect(
    page.getByRole("button", { name: "Pause signups" }),
  ).toBeVisible();
  await confirm("Resume AI");
  await page.goto("/admin/users");
  await confirm("Add educator", {
    "Full name": "Demo Teacher",
    "Email address": "managed-educator@vista.local",
  });
  await expect(page.getByText(/Setup email requested/)).toBeVisible();
  await page.locator("summary").filter({ hasText: "Alex Rivera" }).click();
  await confirm("Send password reset");
  await confirm("Edit profile", { School: "Temporary School" });
  await expect(page.getByText(/Temporary School/)).toBeVisible();
  await confirm("Edit profile", { School: "Cedar Grove School" });
  await confirm("Grant complimentary Plus");
  await expect(page.getByText(/Alex Rivera/).first()).toBeVisible();
  await confirm("Remove complimentary Plus");
  await expect(
    page.getByRole("button", { name: "Grant complimentary Plus" }),
  ).toBeVisible();
  const result = await page.request.post("/api/admin/management", {
    headers: { origin: new URL(page.url()).origin },
    data: {
      action: "user.plus",
      uid: "plus-educator",
      grant: false,
      reason: "Verify protection",
    },
  });
  expect(result.status()).toBe(409);
});
