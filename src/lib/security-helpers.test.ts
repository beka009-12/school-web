import { describe, expect, test } from "bun:test";
import { ApiError, toErrorBody } from "./api-error";
import { isAllowedOrigin } from "./origin";
import { normalizePhone } from "./phone";

describe("normalizePhone", () => {
  test("normalizes a masked Kyrgyz phone number", () => {
    expect(normalizePhone("+996 700 12-34-56")).toBe("+996700123456");
  });

  test("rejects a local phone number without the country code", () => {
    expect(() => normalizePhone("0700123456")).toThrow("INVALID_PHONE");
  });
});

describe("API errors", () => {
  test("creates the stable public error envelope", () => {
    expect(toErrorBody(new ApiError(403, "FORBIDDEN", "Forbidden"))).toEqual({
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });
  });
});

describe("origin policy", () => {
  test("accepts the configured application origin", () => {
    expect(
      isAllowedOrigin("https://school.example", "https://school.example"),
    ).toBe(true);
  });

  test("rejects an untrusted origin", () => {
    expect(
      isAllowedOrigin("https://evil.example", "https://school.example"),
    ).toBe(false);
  });
});
