import { test, expect } from "@playwright/test";

test("small-screen WebKit loads topics, preserves preparation and explains missing capture support", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Choose a topic" }).click();
  await page.getByLabel("Category").selectOption("Work");
  await page.getByLabel("Difficulty").selectOption("Advanced");
  await expect(page.getByLabel("Speaking topic")).toHaveValue(/Make a case/);
  await page.getByRole("button", { name: "Begin preparation" }).click();
  await page.reload();
  await expect(page.getByText("Find your starting point")).toBeVisible();
  await expect(page.getByText("assumption", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "I’m ready to speak" }).click();
  const capable = await page.evaluate(
    () =>
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof AudioContext === "function" &&
      typeof AudioWorkletNode === "function",
  );
  if (!capable) {
    await page.getByRole("button", { name: "Start recording" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText(
      "This browser cannot record here",
    );
  }
});

test("WebKit creates and deletes an account through the journal", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await page.getByRole("button", { name: "Create an account to save" }).click();
  await page.getByLabel("Email", { exact: true }).fill("webkit@example.test");
  await page.getByLabel("Password").fill("webkit test password");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your progress." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Account ↗" }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete account and data" }).click();
  await expect(
    page.getByRole("heading", { name: "How it works" }),
  ).toBeVisible();
});
