import { watch } from "vue";
import { useUserStore } from "@/store/store-user";

// Only a convenience for the UI: the server checks is_admin on every endpoint
// the admin page uses. The user is fetched after the app has mounted, so wait
// for it to make a reload of /admin work.
export async function adminGuard(timeoutMs = 10 * 1000) {
  const store = useUserStore();
  if (store.status === "pending") {
    let stop = () => {};
    await new Promise<void>(resolve => {
      stop = watch(
        () => store.status,
        () => resolve()
      );
      setTimeout(resolve, timeoutMs);
    });
    stop();
  }
  return (
    (store.isAuthenticated && store.user.isAdmin === true) || { path: "/" }
  );
}
