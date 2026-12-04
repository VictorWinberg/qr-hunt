import { beforeEach, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useUserStore } from "@/store/store-user";
import { adminGuard } from "./admin-guard";

// The user store reads localStorage when it is imported.
vi.hoisted(() => vi.stubGlobal("localStorage", {}));

const HOME = { path: "/" };

beforeEach(() => setActivePinia(createPinia()));

it.each([
  ["an admin", { isAuthenticated: true, isAdmin: true }, true],
  ["a non-admin", { isAuthenticated: true, isAdmin: false }, HOME],
  ["a user without the flag", { isAuthenticated: true }, HOME],
  ["a signed out visitor", { isAuthenticated: false, isAdmin: true }, HOME]
])("decides for %s", async (_, auth, expected) => {
  useUserStore().setAuth(auth);
  expect(await adminGuard()).toEqual(expected);
});

it("waits for the user to load", async () => {
  const pending = adminGuard();
  useUserStore().setAuth({ isAuthenticated: true, isAdmin: false });
  expect(await pending).toEqual(HOME);
});

it("redirects when the user never loads", async () => {
  expect(await adminGuard(10)).toEqual(HOME);
});
