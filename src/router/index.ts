import {
  createRouter,
  createWebHistory,
  type NavigationGuardWithThis,
  type RouteRecordRaw,
} from "vue-router";

import type { Role } from "@/types/auth";

declare module "vue-router" {
  interface RouteMeta {
    layout?: "DefaultLayout" | "AuthLayout" | "WorldLayout";
    requiresAuth?: boolean;
    /** Cumulable roles: access granted if the user has ANY of them. */
    roles?: Role[];
    guestOnly?: boolean;
  }
}

/**
 * Views are lazy-loaded so each page (including the three.js world) ships in
 * its own chunk instead of bloating the initial bundle.
 */
const routes: RouteRecordRaw[] = [
  { path: "/", name: "home", component: () => import("@/views/HomeView.vue") },
  { path: "/about", name: "about", component: () => import("@/views/AboutView.vue") },
  { path: "/browse", name: "browse", component: () => import("@/views/BrowseView.vue") },
  {
    path: "/login",
    name: "login",
    component: () => import("@/views/LoginView.vue"),
    meta: { layout: "AuthLayout", guestOnly: true },
  },
  {
    path: "/register",
    name: "register",
    component: () => import("@/views/RegisterView.vue"),
    meta: { layout: "AuthLayout", guestOnly: true },
  },
  {
    path: "/forgot-password",
    name: "forgot-password",
    component: () => import("@/views/ForgotPasswordView.vue"),
    meta: { layout: "AuthLayout", guestOnly: true },
  },
  {
    path: "/dashboard",
    name: "dashboard",
    component: () => import("@/views/DashboardView.vue"),
    meta: { requiresAuth: true, roles: ["artist", "admin"] },
  },
  {
    path: "/upload",
    name: "upload",
    component: () => import("@/views/UploadView.vue"),
    meta: { requiresAuth: true, roles: ["artist", "admin"] },
  },
  {
    path: "/moderation",
    name: "moderation",
    component: () => import("@/views/ModerationView.vue"),
    meta: { requiresAuth: true, roles: ["moderator", "admin"] },
  },
  {
    path: "/profile",
    name: "profile",
    component: () => import("@/views/ProfileView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/world",
    name: "world",
    component: () => import("@/views/WorldView.vue"),
    meta: { layout: "WorldLayout" },
  },
  {
    path: "/models/:id",
    name: "model-detail",
    component: () => import("@/views/ModelDetailView.vue"),
  },
  { path: "/403", name: "forbidden", component: () => import("@/views/ForbiddenView.vue") },
  {
    path: "/:pathMatch(.*)*",
    name: "not-found",
    component: () => import("@/views/NotFoundView.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash };
    return { top: 0 };
  },
});

/**
 * Keeps the persisted navigation preference in sync with the URL.
 * Visiting /world opts into world mode. A stored world preference restores
 * /world only on cold entry at exactly "/" — never during in-app navigation,
 * so shared deep links (products, checkout, artist pages) are never hijacked.
 */
export const syncNavigationMode: NavigationGuardWithThis<undefined> = async (
  to,
  from,
) => {
  // Lazy import avoids polluting the router module graph in unit tests.
  const { usePreferencesStore } = await import("@/stores/preferences");
  const prefs = usePreferencesStore();

  if (to.path === "/world" && prefs.navigationMode !== "world") {
    prefs.setMode("world");
  } else if (
    to.path === "/" &&
    to.query.from !== "toggle" &&
    // Cold entry only: on initial load `from` is START_LOCATION (no matches).
    from.matched.length === 0 &&
    prefs.navigationMode === "world"
  ) {
    return { path: "/world" };
  }
  return true;
};

/** Auth + role + guest-only enforcement with one-time session restore. */
export const requireAuth: NavigationGuardWithThis<undefined> = async (to) => {
  const { useAuthStore } = await import("@/stores/auth");
  const auth = useAuthStore();

  // Restore session once on first navigation if a token exists but status is idle.
  if (auth.status === "idle") {
    await auth.init();
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { path: "/login", query: { redirect: to.fullPath } };
  }

  if (to.meta.roles && to.meta.roles.length > 0) {
    if (!auth.isAuthenticated) {
      return { path: "/login", query: { redirect: to.fullPath } };
    }
    if (!auth.hasAnyRole(...to.meta.roles)) {
      return { path: "/403" };
    }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    const redirect = typeof to.query.redirect === "string" ? to.query.redirect : "/";
    return { path: redirect };
  }

  return true;
};

router.beforeEach(syncNavigationMode);
router.beforeEach(requireAuth);

export default router;
