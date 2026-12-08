import { test, expect, Page } from "@playwright/test";
async function prepare(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Start a practice" }).click();
  await page.getByRole("button", { name: "Give me another topic" }).click();
  await page.getByRole("button", { name: "Begin preparation" }).click();
  await expect(page.getByText("Find your starting point")).toBeVisible();
}
async function speak(page: Page) {
  await page.getByRole("button", { name: "I’m ready to speak" }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByText("● Recording")).toBeVisible();
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "Finish recording" }).click();
}
test("phone-sized guest records twice, compares, saves and deletes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page);
  await page.reload();
  await page.getByRole("button", { name: "Hide hints" }).click();
  await speak(page);
  await page.getByLabel("Keep this recording").check();
  await page.getByRole("button", { name: "Send for feedback" }).click();
  await expect(
    page.getByRole("heading", { name: "Your speaking report." }),
  ).toBeVisible();
  await expect(page.getByText("Try this instead",{exact:true})).toHaveCount(2);
  await expect(page.getByText(/Synthetic provider feedback/)).toBeVisible();
  await page.getByText("Communication notes and improvement plan").click();
  await expect(page.getByRole("heading",{name:"Your improvement plan"})).toBeVisible();
  await page.getByRole("button", { name: "Try the same topic again" }).click();
  await expect(page.getByRole("heading",{name:"One change for this take"})).toBeVisible();
  await expect(page.getByText("Add one true detail.",{exact:true})).toBeVisible();
  await speak(page);
  await page.getByRole("button", { name: "Send for feedback" }).click();
  await expect(
    page.getByRole("heading", { name: "Your two takes" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "See my progress" }).click();
  await page.getByRole("button", { name: "Create an account to save" }).click();
  await page.getByLabel("Email", { exact: true }).fill("browser@example.test");
  await page.getByLabel("Password").fill("my test password");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText(/2 completed takes/)).toBeVisible();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete recording" }).click();
  await expect(
    page.getByRole("button", { name: "Delete recording" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Account ↗" }).click();
  await page.getByRole("button", { name: "Delete account and data" }).click();
  await expect(
    page.getByRole("heading", { name: "How it works" }),
  ).toBeVisible();
});
for (const [error, message] of [
  ["NotAllowedError", "permission was declined"],
  ["NotFoundError", "No microphone was found"],
]) {
  test(error, async ({ page }) => {
    await page.addInitScript((name) => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("unavailable", name);
      };
    }, error);
    await prepare(page);
    await page.getByRole("button", { name: "I’m ready to speak" }).click();
    await page.getByRole("button", { name: "Start recording" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText(
      message,
    );
  });
}
test("failed upload preserves the captured take", async ({ page }) => {
  await prepare(page);
  await speak(page);
  await page.route("**/recording?**", (route) =>
    route.fulfill({ status: 503, body: "unavailable" }),
  );
  await page.getByRole("button", { name: "Send for feedback" }).click();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(1);
});

test("the speaking deadline ends capture locally before consent", async ({
  page,
}) => {
  let uploads = 0;
  page.on("request", (req) => {
    if (req.url().includes("/recording?")) uploads++;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start a practice" }).click();
  await page.getByLabel("Speaking time").selectOption("30");
  await page.getByRole("button", { name: "Begin preparation" }).click();
  await page.getByRole("button", { name: "I’m ready to speak" }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(
    page.getByRole("button", { name: "Send for feedback" }),
  ).toBeVisible({ timeout: 38000 });
  expect(uploads).toBe(0);
});
