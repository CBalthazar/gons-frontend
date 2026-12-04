import { describe, expect, it, vi } from "vitest";

import { flushPromises, mount } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { createPinia } from "pinia";
import App from "@/App.vue";
import HomeView from "@/views/HomeView.vue";

function makeRouter() {
  return createRouter({
    history: createWebHistory(),
    routes: [{ path: "/", component: HomeView }],
  });
}

describe("App", () => {
  it("mounts and renders the routed view inside a layout", async () => {
    const router = makeRouter();
    const wrapper = mount(App, {
      global: { plugins: [createPinia(), router] },
    });
    await router.isReady();
    // DefaultLayout is async: let it resolve before asserting.
    await flushPromises();
    // Poll instead of sleeping: the first import of the layout tree can be slow on a cold cache.
    await vi.waitFor(() => expect(wrapper.text()).toContain("Home Page"), { timeout: 5000 });
    // HomeView loads the catalog asynchronously (mock latency).
    await vi.waitFor(() => expect(wrapper.text()).toContain("Rubber Duck"), { timeout: 5000 });
  });
});
