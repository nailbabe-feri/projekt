import { expect, test } from "@playwright/test"
import { loginViaUi, registerUserViaApi } from "./support"

test("vodja salona se s strani za povabilo nail artista prek stranske vrstice vrne na druge strani", async ({ page, request }) => {
  const manager = await registerUserViaApi(request, "salon_manager", "vodja")

  await loginViaUi(page, manager.email)
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole("link", { name: "Invite nail artists", exact: true }).click()

  await expect(page).toHaveURL(/\/dashboard\/invite$/)
  await expect(page.getByRole("heading", { name: "Invite a nail artist" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible()

  await page.getByRole("link", { name: "Storitve", exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard\/services$/)
  await expect(page.getByRole("heading", { name: "Storitve", exact: true })).toBeVisible()
})
