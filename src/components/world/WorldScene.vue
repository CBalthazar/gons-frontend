<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { storeToRefs } from "pinia";
import { initWorld, type WorldHandle } from "@/world/useWorld";
import { usePreferencesStore } from "@/stores/preferences";
import { useWorldSessionStore } from "@/stores/worldSession";
import { useJoystickPad } from "@/composables/useJoystickPad";
import { resolveKeyLabel } from "@/world/keymap";
import WorldHud from "@/components/world/WorldHud.vue";

const emit = defineEmits<{ ready: [] }>();

const prefs = usePreferencesStore();
const session = useWorldSessionStore();
const { keymap, effectiveLayout } = storeToRefs(prefs);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const failed = ref(false);
let handle: WorldHandle | null = null;

const hintText = computed(() => {
  const moveKeys = (["forward", "strafeLeft", "back", "strafeRight"] as const)
    .map((a) => resolveKeyLabel(keymap.value[a], effectiveLayout.value))
    .join("");
  const turnL = resolveKeyLabel(keymap.value.turnLeft, effectiveLayout.value);
  const turnR = resolveKeyLabel(keymap.value.turnRight, effectiveLayout.value);
  return `Move with ${moveKeys} or arrows · tap ${turnL}/${turnR} to turn`;
});

const { padRef, knob, onPadDown, onPadMove, onPadUp } = useJoystickPad((input) =>
  handle?.setJoystick(input),
);

function markUnsupported(): void {
  failed.value = true;
  session.setWorldStatus("unsupported");
}

function onResetView(): void {
  handle?.resetView();
}

onMounted(() => {
  void prefs.refreshDetectedLayout();
  if (!canvasRef.value) {
    markUnsupported();
    return;
  }
  try {
    handle = initWorld(canvasRef.value, prefs.keymap, {
      // Mirrors heading into the DOM (event-driven, no per-frame cost) so
      // rotation is observable in tests and assistive tech.
      onHeadingChange: (heading) => {
        canvasRef.value?.setAttribute("data-heading", String(heading));
      },
      // Same for position, but rounded + write-only-on-change so the
      // per-frame callback costs a string compare, not a DOM write.
      onPosition: (x, z) => {
        const key = `${x.toFixed(2)},${z.toFixed(2)}`;
        if (canvasRef.value?.dataset.position !== key) {
          canvasRef.value?.setAttribute("data-position", key);
        }
      },
    });
  } catch {
    handle = null;
  }
  if (!handle) {
    markUnsupported();
    return;
  }
  session.setWorldStatus("ready");
  emit("ready");
});

onUnmounted(() => {
  handle?.dispose();
  handle = null;
});
</script>

<template>
  <div class="relative h-full w-full overflow-hidden bg-[#dfe9f5]">
    <canvas
      ref="canvasRef"
      class="block h-full w-full"
      aria-label="3D world canvas"
      data-heading="0"
      data-position="0.00,0.00"
      data-testid="world-canvas"
    />

    <WorldHud :hint-text="hintText" @reset="onResetView" />

    <!-- Touch joystick (mobile) -->
    <div
      ref="padRef"
      class="absolute bottom-6 left-6 size-28 touch-none rounded-full bg-white/30 shadow-inner sm:hidden"
      role="application"
      aria-label="Movement joystick"
      @pointerdown="onPadDown"
      @pointermove="onPadMove"
      @pointerup="onPadUp"
      @pointercancel="onPadUp"
    >
      <div
        class="absolute top-1/2 left-1/2 size-12 rounded-full bg-white/80 shadow"
        :style="{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }"
      />
    </div>

    <p v-if="failed" role="alert" class="absolute inset-0 flex items-center justify-center bg-white/80 p-8 text-center text-sm text-red-700">
      Could not start the 3D renderer on this device.
    </p>
  </div>
</template>
