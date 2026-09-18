import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useAuthStore } from "@/stores/auth";
import { getAccessToken, setAccessToken } from "@/api/accessToken";
import { resetMockUsers } from "@/mocks/authMock";

describe("useAuthStore", () => {
  beforeEach(() => {
    localStorage.clear();
    setAccessToken(null);
    resetMockUsers();
    setActivePinia(createPinia());
  });

  it("logs in with the token in memory only (never localStorage)", async () => {
    const auth = useAuthStore();
    const ok = await auth.login({ identifier: "admin@gons.test", password: "Admin1234" });
    expect(ok).toBe(true);
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.hasAnyRole("admin")).toBe(true);
    expect(getAccessToken()).toBeTruthy();
    expect(auth.token).toBe(getAccessToken());
    expect(localStorage.getItem("gons.auth.token")).toBeNull();
    expect(localStorage.getItem("gons.auth.user")).toContain("admin");
  });

  it("restores the session after reload via refresh (memory wiped, cookie sim survives)", async () => {
    const auth = useAuthStore();
    await auth.login({ identifier: "admin@gons.test", password: "Admin1234" });
    expect(auth.isAuthenticated).toBe(true);

    // Simulate a page reload: fresh Pinia + wiped memory, same storage.
    setAccessToken(null);
    setActivePinia(createPinia());
    const reloaded = useAuthStore();
    expect(reloaded.isAuthenticated).toBe(false);
    await reloaded.init();
    expect(reloaded.isAuthenticated).toBe(true);
    expect(reloaded.user?.username).toBe("admin");
    expect(getAccessToken()).toBeTruthy();
  });

  it("boots as guest when no refresh session exists", async () => {
    const auth = useAuthStore();
    await auth.init();
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.status).toBe("guest");
    expect(auth.error).toBeNull();
  });

  it("surfaces generic errors on bad credentials", async () => {
    const auth = useAuthStore();
    const ok = await auth.login({ identifier: "admin@gons.test", password: "nope" });
    expect(ok).toBe(false);
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.error).toBe("Invalid credentials.");
  });

  it("registers a buyer and logs out cleanly (session revoked)", async () => {
    const auth = useAuthStore();
    const ok = await auth.register({
      email: "fresh@example.com",
      username: "fresh",
      password: "Valid1234",
    });
    expect(ok).toBe(true);
    expect(auth.user?.roles).toEqual(["buyer"]);

    await auth.logout();
    expect(auth.isAuthenticated).toBe(false);
    expect(getAccessToken()).toBeNull();

    // Logged-out refresh session no longer restores anything.
    setActivePinia(createPinia());
    const reloaded = useAuthStore();
    await reloaded.init();
    expect(reloaded.isAuthenticated).toBe(false);
  });
});
