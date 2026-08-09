import { describe, expect, test } from "bun:test";
import { createLogoutHandler } from "./route";

describe("POST /api/logout", () => {
  test("destroys the session and returns a successful response", async () => {
    let wasDestroyed = false;
    const handler = createLogoutHandler(async () => ({
      destroy() {
        wasDestroyed = true;
      },
    }));

    const response = await handler();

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
    );

    const response = await handler();

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Internal server error",
    });
  });
});
