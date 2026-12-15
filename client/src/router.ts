import { createRouter, createWebHistory, RouteRecordRaw } from "vue-router";

import Home from "@/views/Home.vue";
import User from "@/views/User.vue";
import NotFound from "@/views/NotFound.vue";
import { adminGuard } from "@/utils/admin-guard";

const defaultRoutes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "Home",
    component: Home
  },
  {
    path: "/user",
    name: "User",
    component: User
  },
  {
    path: "/users/:id",
    name: "Users",
    component: User,
    props: true
  },
  {
    path: "/rewind/:year(\\d{4})?",
    name: "Rewind",
    component: () => import("@/views/Rewind.vue")
  },
  {
    path: "/admin",
    name: "Admin",
    component: () => import("@/views/Admin.vue"),
    beforeEnter: () => adminGuard()
  },
  {
    path: "/:pathMatch(.*)*",
    component: NotFound
  }
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: defaultRoutes
});

export default router;
