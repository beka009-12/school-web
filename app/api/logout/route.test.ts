import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "@/src/lib/api-error";
import { createLogoutHandler } from "./logout-handler";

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

    assert.strictEqual(wasDestroyed, true);
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(await response.json(), { ok: true });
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

    assert.strictEqual(response.status, 500);
    assert.deepStrictEqual(await response.json(), {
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
        throw new ApiError(403, "Forbidden");
      },
    );

    const response = await handler(request);

    assert.strictEqual(wasSessionRead, false);
    assert.strictEqual(response.status, 403);
    assert.deepStrictEqual(await response.json(), {
      error: { code: "FORBIDDEN", message: "Forbidden" },
    });
  });
});
