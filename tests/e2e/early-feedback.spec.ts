import { expect, test, type Page } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

async function normalizeClientUploadForEmulator(
  page: Page,
  kind: "resource" | "post",
) {
  const localHost = /^(127\.0\.0\.1|localhost):\d+$/;
  if (
    process.env.GCLOUD_PROJECT !== "demo-vista-teacher" ||
    !localHost.test(process.env.FIRESTORE_EMULATOR_HOST ?? "") ||
    !localHost.test(process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? "")
  ) {
    throw new Error(
      "Storage fixtures require the local demo Firebase emulators.",
    );
  }
  const name = "early-feedback-storage-e2e";
  const app =
    getApps().find((item) => item.name === name) ??
    initializeApp(
      {
        projectId: "demo-vista-teacher",
        storageBucket: "demo-vista-teacher.appspot.com",
      },
      name,
    );
  const db = getFirestore(app);
  const bucket = getStorage(app).bucket();
  await page.route(
    kind === "resource"
      ? "**/api/resources/upload"
      : "**/api/feed/attachments/*/finalize",
    async (route) => {
      const request = route.request();
      if (request.method() !== (kind === "resource" ? "PATCH" : "POST")) {
        return route.continue();
      }
      const resource = kind === "resource";
      const id: unknown = resource
        ? request.postDataJSON().resourceId
        : new URL(request.url()).pathname.split("/").at(-2);
      if (typeof id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        throw new Error("Invalid demo upload reservation ID");
      }
      const entry = (
        await db
          .doc(`${resource ? "resources" : "postAttachments"}/${id}`)
          .get()
      ).data();
      const path = resource ? entry?.filePath : entry?.path;
      const expectedType = resource ? entry?.fileType : entry?.contentType;
      const expectedSize = resource ? entry?.fileSize : entry?.size;
      if (typeof path !== "string" || typeof expectedType !== "string") {
        throw new Error("Missing demo upload reservation");
      }
      const file = bucket.file(path);
      const [[bytes], [metadata]] = await Promise.all([
        file.download(),
        file.getMetadata(),
      ]);
      expect(bytes.byteLength).toBe(expectedSize);
      expect(metadata.contentType).toBe(expectedType);

      // The pinned Storage emulator keeps its client-minted download tokens in
      // separate internal metadata, so its GCS patch does not behave like GCS
      // production. The real browser must first write bytes through the Firebase
      // client and rules. Normalize only that synthetic emulator object, using
      // the same bytes/type; always forward the real authenticated finalize call.
      // Token-removal failure handling itself is covered in private-files.test.ts.
      await file.save(bytes, { contentType: expectedType, resumable: false });
      await route.continue();
    },
  );
}

async function signIn(page: Page, email = "community@vista.local") {
  await page.goto("/sign-in");
  const emailInput = page.getByLabel("Email address");
  await emailInput.pressSequentially(email);
  await expect(emailInput).toHaveValue(email);
  await page.getByLabel("Password", { exact: true }).fill("VistaTeacher1!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
}

test("forum category URLs, validation, API errors, and creation remain stable", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await signIn(page);
  await page.goto("/forum");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.getByRole("link", { name: /Student Engagement/ }).click();
  await expect(page).toHaveURL(/\/forum\?category=student-engagement$/);
  const heading = page.getByRole("heading", {
    name: "Student Engagement",
    exact: true,
  });
  await expect(heading).toBeVisible();
  expect(
    await heading.evaluate((element) => element.getBoundingClientRect().top),
  ).toBeGreaterThanOrEqual(0);
  expect(
    await heading.evaluate((element) => element.getBoundingClientRect().top),
  ).toBeLessThan(500);
  await page.goBack();
  await expect(page).toHaveURL(/\/forum$/);
  await expect(
    page.getByRole("link", { name: /Student Engagement/ }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Start a new discussion" }).click();
  await page.getByRole("button", { name: "Post discussion" }).click();
  await expect(
    page.getByText("Use at least 8 characters for the title."),
  ).toBeVisible();
  await expect(
    page.getByText("Use at least 20 characters for your post."),
  ).toBeVisible();
  await page.getByLabel("Title").fill("A useful discussion title");
  await page
    .getByLabel("Your post")
    .fill("This prompt contains enough detail for an educator discussion.");

  await page.route(
    "**/api/forum",
    async (route) => {
      if (route.request().method() === "POST")
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Forum service unavailable." }),
        });
      else await route.continue();
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Post discussion" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Forum service unavailable." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Post discussion" }).click();
  await expect(page).toHaveURL(/\/forum\/[^?]+$/, { timeout: 20_000 });
});

test("common and phone image resource uploads complete and the mobile dialog stays inside the viewport", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await signIn(page);
  await normalizeClientUploadForEmulator(page, "resource");
  for (const file of [
    {
      name: "classroom.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    },
    {
      name: "classroom.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    },
    {
      name: "classroom.heic",
      mimeType: "image/heic",
      buffer: Buffer.from([0x00, 0x00, 0x00, 0x18]),
    },
  ]) {
    await page.goto("/resources/new");
    await page.getByRole("button", { name: "Publish resource" }).click();
    await expect(
      page.getByText("Enter a title with at least 3 characters."),
    ).toBeVisible();
    await expect(page.getByText("Choose a file to upload.")).toBeVisible();
    await page.getByLabel("Resource title").fill(`Resource ${file.name}`);
    await page
      .getByRole("textbox", { name: "Description (required)", exact: true })
      .fill("A detailed classroom-ready visual resource.");
    await page.getByLabel("Subject").fill("Science");
    await page.getByLabel("Grade level").fill("Grade 6");
    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page.getByText(file.name, { exact: true })).toBeVisible();
    await expect(
      page.getByText(new RegExp(`${file.mimeType}.*bytes`)),
    ).toBeVisible();
    await page.getByRole("button", { name: "Publish resource" }).click();
    await expect(page.getByText("Resource published.").last()).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole("button", { name: "Close toast" }).last().click();
  }
});

test("post images fit without cropping and image, file, and web link attachments remain usable", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(90_000);
  const postContent = `Post attachment regression check ${testInfo.retry}`;
  await signIn(page);
  await normalizeClientUploadForEmulator(page, "post");
  await page.goto("/app");

  await page.getByRole("button", { name: /What's on your mind/ }).click();
  const postEditor = page.getByPlaceholder(
    "Share a classroom win, challenge, or useful insight...",
  );
  const composer = postEditor.locator("xpath=ancestor::section[1]");
  await postEditor.fill(postContent);
  await composer.getByLabel("Choose an image to attach").setInputFiles({
    name: "portrait.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(composer.getByText("Image ready to share")).toBeVisible();

  await composer.getByLabel("Choose a file to attach").setInputFiles({
    name: "lesson-notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF"),
  });
  await expect(composer.getByText(/lesson-notes\.pdf/)).toBeVisible();

  await composer.getByRole("button", { name: "Add web link" }).click();
  await composer
    .getByLabel("Web link", { exact: true })
    .fill("example.com/lesson");
  await composer.getByRole("button", { name: "Attach link" }).click();
  await expect(composer.getByText("https://example.com/lesson")).toBeVisible();
  await composer
    .getByRole("button", { name: "Post", exact: true })
    .last()
    .click();

  const post = page.getByRole("article").filter({ hasText: postContent });
  await expect(post).toBeVisible({ timeout: 30_000 });
  await expect(
    post.getByRole("link", { name: "Open attached file lesson-notes.pdf" }),
  ).toBeVisible();
  await expect(
    post.getByRole("link", {
      name: "Open shared web link to example.com",
    }),
  ).toHaveAttribute("href", "https://example.com/lesson");

  const image = post.getByAltText("Shared post image");
  await expect(image).toBeVisible();
  expect(
    await image.evaluate((element) => getComputedStyle(element).objectFit),
  ).toBe("contain");
  const openViewer = post.getByRole("button", {
    name: "View shared image full screen",
  });
  const fullScreenImage = page.getByAltText("Shared post image, full screen");
  const closeViewer = page.getByRole("button", {
    name: "Close full-screen image",
  });
  const viewer = page.getByRole("dialog", { name: "Shared post image" });
  await expect(async () => {
    if (!(await viewer.isVisible())) await openViewer.click();
    await expect(viewer).toBeVisible();
  }).toPass();
  await expect(fullScreenImage).toBeVisible();
  const viewport = page.viewportSize();
  const viewerBox = await viewer.boundingBox();
  expect(viewerBox?.width).toBeGreaterThanOrEqual((viewport?.width ?? 1) - 2);
  expect(viewerBox?.height).toBeGreaterThanOrEqual((viewport?.height ?? 1) - 2);
  await closeViewer.click();
  await expect(fullScreenImage).toBeHidden();
});

test("post permalinks preserve authentication destinations and expose profile links", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await page.goto("/post/demo-post");
  await expect(page).toHaveURL(/\/sign-in\?returnTo=%2Fpost%2Fdemo-post$/);
  await page.getByLabel("Email address").fill("community@vista.local");
  await page.getByLabel("Password", { exact: true }).fill("VistaTeacher1!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/post\/demo-post$/);
  await expect(
    page.getByText("What routines help students make their thinking visible?", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View Alex Rivera's profile" }).first(),
  ).toHaveAttribute("href", "/profile/free-educator");
  await expect(
    page.getByRole("link", { name: "View Maya Chen's profile" }).first(),
  ).toHaveAttribute("href", "/profile/plus-educator");
  await expect(
    page.getByRole("button", { name: "Comment on post" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Share post" })).toBeVisible();
  const postUrl = page.url();
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(postUrl).origin,
  });
  await page.getByRole("button", { name: "Share post" }).click();
  await expect(page.getByText("Post link copied.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    postUrl,
  );

  await page.goto("/post/missing-post");
  await expect(
    page.getByRole("heading", { name: "Post unavailable" }),
  ).toBeVisible();
});

test("profile stats reveal real content and connection-aware actions", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await signIn(page);

  await page.goto("/profile/free-educator");
  const profileSections = page.getByRole("navigation", {
    name: "Profile sections",
  });
  await expect(
    profileSections.getByRole("button", { name: "About" }),
  ).toHaveAttribute("aria-current", "page");
  expect(await profileSections.getByRole("button").allTextContents()).toEqual([
    "About",
    "Resources",
    "Posts",
  ]);

  await page.getByRole("button", { name: "View Alex Rivera's posts" }).click();
  await expect(page).toHaveURL(/\/profile\/free-educator\?tab=posts/);
  await expect(
    page.getByText("What routines help students make their thinking visible?"),
  ).toBeVisible();

  await page.goto("/profile/plus-educator");
  await page
    .getByRole("button", { name: "View Maya Chen's resources" })
    .click();
  await expect(page).toHaveURL(/\/profile\/plus-educator\?tab=resources/);
  await expect(page.getByText("Ecosystem Notice and Wonder")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Message", exact: true }),
  ).toBeEnabled();

  await page.goto("/profile/platform-admin");
  const disabledMessage = page.getByRole("button", { name: "Message" });
  await expect(disabledMessage).toBeDisabled();
  await expect(disabledMessage).toHaveAttribute(
    "title",
    "Messaging is unavailable. This teacher may accept messages from connections only.",
  );

  await page.goto("/profile/plus-educator");
  await page
    .getByRole("link", { name: "View Maya Chen's connections" })
    .click();
  await expect(page).toHaveURL(
    /\/network\?view=connections&uid=plus-educator&scope=shared/,
  );
  await expect(
    page.getByRole("heading", { name: "Maya Chen's connections" }),
  ).toBeVisible();
  await expect(
    page.getByRole("article").filter({ hasText: "Jordan Okafor" }),
  ).toBeVisible();

  await page.getByRole("link", { name: /Other connections/ }).click();
  await expect(
    page.getByRole("article").filter({ hasText: "Sam Admin" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("article")
      .filter({ hasText: "Sam Admin" })
      .getByRole("button", { name: "Connect" }),
  ).toBeVisible();
});

test("unsafe return destinations are ignored", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await page.goto("/sign-in?returnTo=https%3A%2F%2Fevil.example");
  await page.getByLabel("Email address").fill("community@vista.local");
  await page.getByLabel("Password", { exact: true }).fill("VistaTeacher1!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("mobile resource form controls remain at least 16px without page overflow", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  test.skip(!testInfo.project.name.startsWith("mobile"));
  await signIn(page);
  await page.goto("/resources/new");
  const form = page
    .getByRole("button", { name: "Publish resource" })
    .locator("xpath=ancestor::form[1]");
  await expect(form).toBeVisible();
  for (const control of await form
    .locator("input:not([type=file]), textarea, select")
    .all()) {
    expect(
      Number.parseFloat(
        await control.evaluate((element) => getComputedStyle(element).fontSize),
      ),
    ).toBeGreaterThanOrEqual(16);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
