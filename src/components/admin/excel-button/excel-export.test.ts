import { expect, test } from "bun:test"
import { buildCsv } from "./excel-export"

test("quotes CSV cells and neutralizes spreadsheet formulas", () => {
  expect(buildCsv([["Учитель", "Итого"], ["=HYPERLINK(\"https://evil\")", "1ч"]]).slice(1)).toBe(
    '"Учитель";"Итого"\r\n"\'=HYPERLINK(""https://evil"")";"1ч"',
  )
})

test("adds a UTF-8 BOM for Excel-compatible Cyrillic", () => {
  expect(buildCsv([["Айгуль"]]).startsWith("\uFEFF")).toBe(true)
})
