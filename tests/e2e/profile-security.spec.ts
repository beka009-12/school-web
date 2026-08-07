import { expect, test, type Page } from "@playwright/test"
import { getTodayRange } from "@/src/lib/date-helpers"
import { getTestDatabase } from "../helpers/test-database"
import { E2E_DIRECTOR, E2E_TEACHER } from "./test-data"

async function fillPin(page: Page, label: string, pin: string): Promise<void> {
  const inputs = page.getByRole("group", { name: label }).locator("input")

  for (const [index, digit] of [...pin].entries()) {
    await inputs.nth(index).fill(digit)
  }
}

async function login(page: Page, phone: string, pin: string): Promise<void> {
  await page.goto("/login")
  await page.getByPlaceholder("+996 700 00-00-00").fill(phone)
  await fillPin(page, "PIN-код", pin)
  await page.getByRole("button", { name: "Войти" }).click()
}

async function logout(page: Page): Promise<void> {
  await page.goto("/profile")
  await page.getByRole("button", { name: "Выйти из аккаунта" }).click()
  await page.getByRole("button", { name: "Да, выйти" }).click()
  await expect(page).toHaveURL(/\/login$/)
}

test("director and teacher profile security journey", async ({ page, context }) => {
  await login(page, E2E_DIRECTOR.phone, E2E_DIRECTOR.pin)
  await expect(page).toHaveURL(/\/admin$/)

  await page.getByRole("link", { name: "Учителя" }).click()
  await page.getByRole("button", { name: "Добавить учителя" }).click()
  const createDialog = page.getByRole("dialog", { name: "Новый учитель" })
  await createDialog.getByLabel("Имя").fill(E2E_TEACHER.firstName)
  await createDialog.getByLabel("Фамилия").fill(E2E_TEACHER.lastName)
  await createDialog.getByLabel("Номер телефона").fill(E2E_TEACHER.phone)
  await createDialog.getByRole("button", { name: "Добавить учителя" }).click()

  const pinDialog = page.getByRole("dialog", { name: "Временный PIN" })
  const temporaryPin = (await pinDialog.locator("code").textContent())?.trim()
  expect(temporaryPin).toMatch(/^\d{4}$/)
  await pinDialog.getByRole("button", { name: "Скопировать временный PIN" }).click()
  await expect(pinDialog.getByRole("status")).toContainText("PIN скопирован")
  await expect.poll(async () => page.evaluate(() => navigator.clipboard.readText())).toBe(temporaryPin)
  await pinDialog.getByRole("button", { name: "Я сохранил PIN" }).click()

  await page.getByRole("link", { name: /Касымова Айгуль/ }).click()
  await expect(page).toHaveURL(/\/admin\/teachers\/[^/]+$/)
  const teacherId = new URL(page.url()).pathname.split("/").at(-1)
  expect(teacherId).toBeTruthy()

  await logout(page)
  await login(page, E2E_TEACHER.phone, temporaryPin ?? "")
  await expect(page).toHaveURL(/\/change-pin$/)
  await fillPin(page, "Текущий PIN", temporaryPin ?? "")
  await fillPin(page, "Новый PIN", E2E_TEACHER.newPin)
  await fillPin(page, "Повторите новый PIN", E2E_TEACHER.newPin)
  await page.getByRole("button", { name: "Сохранить новый PIN" }).click()
  await expect(page).toHaveURL("http://127.0.0.1:3000/")

  await page.goto("/profile")
  await expect(page.getByRole("heading", { name: "Профиль" })).toBeVisible()
  await expect(page.getByText("Айгуль", { exact: true })).toBeVisible()

  await page.goto("/admin/teachers")
  await expect(page).toHaveURL("http://127.0.0.1:3000/")

  await page.route("**/api/attendance/today", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ record: null, isWorkingDay: true, holidayName: null }),
    })
  })
  await page.route("**/api/attendance/check-in", async (route) => {
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({ error: "geo_far" }),
    })
  })
  await context.setGeolocation({ latitude: 0, longitude: 0 })
  await page.reload()
  await page.getByRole("button", { name: "Я пришёл" }).click()
  await expect(page.getByRole("alert")).toContainText(
    "Вы вне территории школы. Отметиться можно только находясь на территории школы.",
  )
  await page.unroute("**/api/attendance/today")
  await page.unroute("**/api/attendance/check-in")

  await logout(page)

  const database = await getTestDatabase()
  try {
    await database.attendance.create({
      data: {
        userId: teacherId ?? "",
        date: getTodayRange().date,
        checkInAt: new Date(),
        status: "open",
        geoStatus: "ok",
        geoDistanceM: 10,
      },
    })
  } finally {
    await database.$disconnect()
  }

  await login(page, E2E_DIRECTOR.phone, E2E_DIRECTOR.pin)
  await page.goto(`/admin/teachers/${teacherId}`)
  await expect(page.getByRole("heading", { name: "Касымова Айгуль" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "История посещаемости" })).toBeVisible()
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1)

  await page.getByRole("button", { name: "Сбросить PIN" }).click()
  const resetDialog = page.getByRole("alertdialog", { name: "Сбросить PIN?" })
  await resetDialog.getByRole("button", { name: "Сбросить PIN" }).click()
  await expect(page.getByRole("dialog", { name: "Временный PIN" })).toBeVisible()
  await page.getByRole("button", { name: "Я сохранил PIN" }).click()

  await page.getByRole("button", { name: "Отключить аккаунт" }).click()
  const deactivateDialog = page.getByRole("alertdialog", { name: "Отключить аккаунт?" })
  await deactivateDialog.getByRole("button", { name: "Отключить" }).click()
  await expect(page.getByText("Аккаунт отключён", { exact: true })).toBeVisible()
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1)
})
