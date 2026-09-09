import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useAuthStore } from "@/stores/auth";
import { resetMockUsers } from "@/mocks/authMock";

describe("useAuthStore", () => {
  beforeEach(() => {
    localStorage.clear();
    resetMockUsers();
    setActivePinia(createPinia());
  });

  it("logs in, persists session, and restores it via init()", async () => {
    const auth = useAuthStore();
    const ok = await auth.login({ identifier: "admin@gons.test", password: "Admin1234" });
    expect(ok).toBe(true);
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.hasAnyRole("admin")).toBe(true);
    expect(localStorage.getItem("gons.auth.token")).toBeTruthy();

    // Simulate a page reload: fresh Pinia, same localStorage.
    setActivePinia(createPinia());
    const reloaded = useAuthStore();
    expect(reloaded.isAuthenticated).toBe(false);
    await reloaded.init();
    expect(reloaded.isAuthenticated).toBe(true);
    expect(reloaded.user?.username).toBe("admin");
  });

  it("surfaces generic errors on bad credentials", async () => {
    const auth = useAuthStore();
    const ok = await auth.login({ identifier: "admin@gons.test", password: "nope" });
    expect(ok).toBe(false);
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.error).toBe("Invalid credentials.");
  });

  it("registers a buyer and logs out cleanly", async () => {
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
    expect(localStorage.getItem("gons.auth.token")).toBeNull();
  });
});
