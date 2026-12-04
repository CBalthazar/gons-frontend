import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import type { RouteLocationNormalized } from "vue-router";
import { requireAuth, syncNavigationMode } from "@/router";
import { useAuthStore } from "@/stores/auth";
import { usePreferencesStore } from "@/stores/preferences";
import type { User } from "@/types/auth";

function buyerUser(): User {
  return {
    id: "u1",
    email: "buyer@gons.test",
    username: "buyer",
    roles: ["buyer"],
    createdAt: new Date().toISOString(),
  };
}

function artistUser(): User {
  return { ...buyerUser(), id: "u2", username: "artist", roles: ["buyer", "artist"] };
}

type GuardTo = Parameters<typeof requireAuth>[0];
type GuardFrom = Parameters<typeof requireAuth>[1];

function to(
  path: string,
  extra: Partial<GuardTo> = {},
): GuardTo {
  return {
    path,
    fullPath: path,
    query: {},
    meta: {},
    matched: [{ path } as GuardTo["matched"][number]],
    ...extra,
  } as GuardTo;
}

function coldFrom(): GuardFrom {
  // START_LOCATION has no matched records.
  return { matched: [] } as unknown as GuardFrom;
}

function inAppFrom(path: string): GuardFrom {
  return { path, matched: [{}] } as unknown as GuardFrom;
}

function asRoute(path: string): RouteLocationNormalized {
  return to(path) as unknown as RouteLocationNormalized;
}

const noopNext = (() => {}) as never;

function runRequireAuth(to: GuardTo, from: GuardFrom) {
  return requireAuth.call(undefined, to, from, noopNext);
}

function runSyncMode(to: GuardTo, from: GuardFrom) {
  return syncNavigationMode.call(undefined, to, from, noopNext);
}

describe("requireAuth", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("redirects guests to login with a redirect query", async () => {
    const auth = useAuthStore();
    auth.$patch({ user: null, token: null, status: "guest" });
    const result = await runRequireAuth(
      to("/dashboard", {
        fullPath: "/dashboard",
        meta: { requiresAuth: true, roles: ["artist", "admin"] },
      }),
      inAppFrom("/"),
    );
    expect(result).toEqual({ path: "/login", query: { redirect: "/dashboard" } });
  });

  it("sends authenticated users without the role to /403", async () => {
    const auth = useAuthStore();
    auth.$patch({ user: buyerUser(), token: "t", status: "authenticated" });
    const result = await runRequireAuth(
      to("/moderation", {
        fullPath: "/moderation",
        meta: { requiresAuth: true, roles: ["moderator", "admin"] },
      }),
      inAppFrom("/"),
    );
    expect(result).toEqual({ path: "/403" });
  });

  it("lets artists into the dashboard", async () => {
    const auth = useAuthStore();
    auth.$patch({ user: artistUser(), token: "t", status: "authenticated" });
    const result = await runRequireAuth(
      to("/dashboard", {
        fullPath: "/dashboard",
        meta: { requiresAuth: true, roles: ["artist", "admin"] },
      }),
      inAppFrom("/"),
    );
    expect(result).toBe(true);
  });

  it("bounces authenticated users away from guest-only pages", async () => {
    const auth = useAuthStore();
    auth.$patch({ user: buyerUser(), token: "t", status: "authenticated" });
    const result = await runRequireAuth(
      to("/login", { meta: { guestOnly: true } }),
      inAppFrom("/"),
    );
    expect(result).toEqual({ path: "/" });
  });

  it("lets guests into guest-only pages", async () => {
    const auth = useAuthStore();
    auth.$patch({ user: null, token: null, status: "guest" });
    const result = await runRequireAuth(
      to("/login", { meta: { guestOnly: true } }),
      coldFrom(),
    );
    expect(result).toBe(true);
  });
});

describe("syncNavigationMode", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("opts into world mode when visiting /world", async () => {
    const prefs = usePreferencesStore();
    expect(prefs.navigationMode).toBe("marketplace");
    const result = await runSyncMode(asRoute("/world"), inAppFrom("/"));
    expect(result).toBe(true);
    expect(prefs.navigationMode).toBe("world");
  });

  it("restores /world on cold entry at / with a stored world preference", async () => {
    const prefs = usePreferencesStore();
    prefs.setMode("world");
    const result = await runSyncMode(to("/"), coldFrom());
    expect(result).toEqual({ path: "/world" });
  });

  it("never hijacks in-app navigation to /", async () => {
    const prefs = usePreferencesStore();
    prefs.setMode("world");
    const result = await runSyncMode(to("/"), inAppFrom("/browse"));
    expect(result).toBe(true);
  });

  it("never hijacks toggle-driven navigation", async () => {
    const prefs = usePreferencesStore();
    prefs.setMode("marketplace");
    const result = await runSyncMode(to("/?from=toggle"), coldFrom());
    expect(result).toBe(true);
  });

  it("leaves deep links like /browse alone in world mode", async () => {
    const prefs = usePreferencesStore();
    prefs.setMode("world");
    const result = await runSyncMode(to("/browse"), coldFrom());
    expect(result).toBe(true);
  });
});
