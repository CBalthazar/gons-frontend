import { describe, expect, it } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import HomeView from "@/views/HomeView.vue";

describe("HomeView", () => {
  it("links trending cards to their model page", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: HomeView }],
    });
    await router.push("/");
    const wrapper = mount(HomeView, { global: { plugins: [router] } });
    await new Promise((resolve) => setTimeout(resolve, 500));
    await flushPromises();

    const links = wrapper.findAll("#trendings a");
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.attributes("href")).toMatch(/^\/models\/.+/);
    }
  });
});
