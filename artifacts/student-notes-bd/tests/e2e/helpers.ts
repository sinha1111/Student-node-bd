import type { Page } from "@playwright/test";

type Handler = (body: any) => unknown;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};

export const TEST_USER = { id: 1, name: "Test User", email: "test@example.com", role: "user", points: 10, avatarUrl: null };

/** Mock every snbd RPC. Pass overrides per function name. */
export async function mockSupabase(page: Page, overrides: Record<string, Handler> = {}) {
  const defaults: Record<string, Handler> = {
    get_notes: () => [],
    my_notes: () => [],
    leaderboard: () => [],
    me: () => TEST_USER,
    logout: () => null,
    login: () => ({ user: TEST_USER, token: "t".repeat(64) }),
    register: () => ({ user: TEST_USER, token: "t".repeat(64) }),
  };
  await page.route("**/rest/v1/rpc/*", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const fn = new URL(req.url()).pathname.split("/").pop()!;
    const handler = overrides[fn] ?? defaults[fn];
    const body = req.postData() ? JSON.parse(req.postData()!) : {};
    if (!handler) return route.fulfill({ status: 404, headers: CORS, json: { message: `unmocked rpc ${fn}` } });
    return route.fulfill({ status: 200, headers: CORS, json: handler(body) ?? null });
  });
}
