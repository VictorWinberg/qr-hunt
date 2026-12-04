import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useUserStore } from "@/store/store-user";
import { adminGuard } from "./admin-guard";

// The user store reads localStorage when it is imported.
vi.hoisted(() => vi.stubGlobal("localStorage", {}));

const HOME = { path: "/" };

describe("adminGuard", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("lets an admin through", async () => {
    useUserStore().setAuth({ isAuthenticated: true, id: 1, isAdmin: true });
    expect(await adminGuard()).toBe(true);
  });

  it("redirects a signed in user who is not an admin", async () => {
    useUserStore().setAuth({ isAuthenticated: true, id: 2, isAdmin: false });
    expect(await adminGuard()).toEqual(HOME);
  });

  it("redirects a user without the isAdmin flag", async () => {
    useUserStore().setAuth({ isAuthenticated: true, id: 3 });
    expect(await adminGuard()).toEqual(HOME);
  });

  it("redirects a signed out visitor", async () => {
    useUserStore().setAuth({ isAuthenticated: false });
    expect(await adminGuard()).toEqual(HOME);
  });

  it("ignores isAdmin on an unauthenticated payload", async () => {
    useUserStore().setAuth({ isAuthenticated: false, isAdmin: true });
    expect(await adminGuard()).toEqual(HOME);
  });

  it("waits for the user to load before deciding", async () => {
    const store = useUserStore();
    const pending = adminGuard();
    let settled = false;
    pending.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);

    store.setAuth({ isAuthenticated: true, id: 1, isAdmin: true });
    expect(await pending).toBe(true);
  });

  it("redirects when the user loads as a non-admin", async () => {
    const store = useUserStore();
    const pending = adminGuard();
    store.setAuth({ isAuthenticated: true, id: 2, isAdmin: false });
    expect(await pending).toEqual(HOME);
  });

  it("redirects when the user never loads", async () => {
    expect(await adminGuard(10)).toEqual(HOME);
  });
});
