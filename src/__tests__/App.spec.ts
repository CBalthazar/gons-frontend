import { describe, expect, it } from "vitest";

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
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(wrapper.text()).toContain("Home Page");
    // HomeView loads the catalog asynchronously (mock latency).
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(wrapper.text()).toContain("No trending models yet");
  });
});
