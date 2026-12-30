import { expect, test } from "@playwright/test"
import {
  createSalonViaApi,
  createServiceViaApi,
  loginViaUi,
  registerUserViaApi,
  uniqueSuffix,
} from "./support"

const DAY_IN_MS = 24 * 60 * 60 * 1000

test("vodja doda in odstrani proste termine storitve, stranka jih vidi na profilu salona", async ({
  page,
  browser,
  request,
}) => {
  const manager = await registerUserViaApi(request, "salon_manager", "vodja")
  const salon = await createSalonViaApi(request, manager.accessToken, {
    name: `E2E Termini ${uniqueSuffix()}`,
    categoryName: "Trajni lak (Gelish)",
    regionName: "Savinjska",
  })
  await createServiceViaApi(request, manager.accessToken, {
    name: "Gelish manikura",
    duration_minutes: 60,
    price: 35,
    category_id: salon.categoryId,
  })
  const date = new Date(Date.now() + 30 * DAY_IN_MS).toISOString().slice(0, 10)

  await loginViaUi(page, manager.email)
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole("link", { name: "Storitve", exact: true }).click()
  await expect(page.getByText("Ni prostih terminov")).toBeVisible()

  await page.getByRole("button", { name: "Dodaj termin" }).click()
  await expect(page.getByText("Izberite datum.")).toBeVisible()
  await expect(page.getByText("Vnesite uro.")).toBeVisible()

  const slots = page.getByRole("list", { name: "Prosti termini" }).getByRole("listitem")
  for (const [index, time] of ["14:30", "09:15"].entries()) {
    await page.getByLabel("Datum").fill(date)
    await page.getByLabel("Ura", { exact: true }).fill(time)
    await page.getByRole("button", { name: "Dodaj termin" }).click()
    await expect(slots).toHaveCount(index + 1)
  }
  await expect(slots).toHaveText([/09:15/, /14:30/])

  await page.getByRole("button", { name: /Odstrani termin .*14:30/ }).click()
  await expect(slots).toHaveCount(1)
  await page.reload()
  await expect(slots).toHaveText([/09:15/])

  const customer = await registerUserViaApi(request, "customer", "stranka")
  const customerContext = await browser.newContext()
  const customerPage = await customerContext.newPage()
  await loginViaUi(customerPage, customer.email)
  await expect(customerPage).toHaveURL(/\/dashboard$/)
  await customerPage.goto(`/salon/${salon.id}`)

  const service = customerPage.getByRole("listitem").filter({ hasText: "Gelish manikura" })
  await expect(service).toContainText("09:15")
  await expect(service).not.toContainText("14:30")
  await expect(service.getByRole("button")).toHaveCount(0)
  await customerContext.close()
})
