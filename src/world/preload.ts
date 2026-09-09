/**
 * Warms up the 3D world chunk in the background while the user browses the
 * classic marketplace, so switching to 3D feels instant.
 * Skipped on data-saver connections and when WebGL is unavailable.
 */
import { useWorldSessionStore } from "@/stores/worldSession";
import { isWebGLAvailable } from "@/world/supportsWebGL";

let started = false;

export function preloadWorld(): void {
  if (started) return;
  started = true;

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  if (connection?.saveData) return;
  if (!isWebGLAvailable()) return;

  const warm = () => {
    const session = useWorldSessionStore();
    if (session.worldStatus !== "idle") return;
    session.setWorldStatus("loading");
    import("@/components/world/WorldScene.vue")
      .then(() => {
        if (useWorldSessionStore().worldStatus === "loading") {
          useWorldSessionStore().setWorldStatus("ready");
        }
      })
      .catch(() => {
        useWorldSessionStore().setWorldStatus("idle");
      });
  };

  const idle = (window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  }).requestIdleCallback;
  if (idle) idle(warm, { timeout: 8000 });
  else window.setTimeout(warm, 2000);
}
