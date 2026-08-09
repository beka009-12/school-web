import { describe, expect, test } from "bun:test";
import { ApiError } from "@/src/lib/api-error";
import { createLogoutHandler } from "./route";

const request = new Request("https://school.example/api/logout", {
  method: "POST",
  headers: { Origin: "https://school.example" },
});

describe("POST /api/logout", () => {
  test("destroys the session and returns a successful response", async () => {
    let wasDestroyed = false;
    const handler = createLogoutHandler(
      async () => ({
        destroy() {
          wasDestroyed = true;
        },
      }),
      () => undefined,
      () => undefined,
    );

    const response = await handler(request);

    expect(wasDestroyed).toBe(true);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  test("returns a stable server error when the session cannot be read", async () => {
    const handler = createLogoutHandler(
      async () => {
        throw new Error("session unavailable");
      },
      () => undefined,
      () => undefined,
    );

    const response = await handler(request);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Internal server error",
      },
    });
  });

  test("rejects a request from an untrusted origin before reading the session", async () => {
    let wasSessionRead = false;
    const handler = createLogoutHandler(
      async () => {
        wasSessionRead = true;
        return { destroy() {} };
      },
      () => undefined,
      () => {
        throw new ApiError(403, "FORBIDDEN", "Forbidden");
      },
    );

    const response = await handler(request);

    expect(wasSessionRead).toBe(false);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });
  });
});
