import { watch } from "vue";
import { useUserStore } from "@/store/store-user";

const AUTH_TIMEOUT_MS = 10 * 1000;

type UserStore = ReturnType<typeof useUserStore>;

// The user is fetched once the app has mounted, which may be after the first
// navigation. Wait for it so a page reload on an admin route works.
export function whenAuthSettled(
  store: UserStore,
  timeoutMs = AUTH_TIMEOUT_MS
): Promise<void> {
  if (store.status !== "pending") return Promise.resolve();

  return new Promise(resolve => {
    const done = () => {
      clearTimeout(timeout);
      stop();
      resolve();
    };
    const timeout = setTimeout(done, timeoutMs);
    const stop = watch(
      () => store.status,
      status => status !== "pending" && done()
    );
  });
}

// Only a convenience for the UI: the server checks is_admin on every
// endpoint the admin pages use.
export async function adminGuard(timeoutMs = AUTH_TIMEOUT_MS) {
  const store = useUserStore();
  await whenAuthSettled(store, timeoutMs);
  return store.isAuthenticated && store.user.isAdmin === true
    ? true
    : { path: "/" };
}
