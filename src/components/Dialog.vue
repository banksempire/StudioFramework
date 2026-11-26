<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { hostViewOf, overlayRootOf } from '../lib/overlayHost';
import SvgIcon from './SvgIcon.vue';

const props = withDefaults(
  defineProps<{
    title: string;
    open: boolean;
    wide?: boolean;
    lockHeight?: boolean;
    narrow?: boolean;
    closeOnBackdrop?: boolean;
    closeOnEscape?: boolean;
    closeOnButton?: boolean;
  }>(),
  {
    wide: false,
    lockHeight: false,
    narrow: false,
    closeOnBackdrop: true,
    closeOnEscape: true,
    closeOnButton: true,
  },
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
  (e: 'close'): void;
}>();

const card = ref<HTMLElement | null>(null);
const anchorEl = ref<HTMLElement | null>(null);
const lockedHeight = ref('');
const lockedWidth = ref('');
const teleportTarget = ref<string | HTMLElement>('body');
let keyView: Window | null = null;

function resolveTeleportTarget() {
  if (typeof document === 'undefined') return;
  teleportTarget.value = overlayRootOf(anchorEl.value);
}

function bindKeyView() {
  const view = hostViewOf(anchorEl.value);
  if (keyView === view) return;
  unbindKeyView();
  keyView = view;
  keyView.addEventListener('keydown', onDocKey);
}

function unbindKeyView() {
  keyView?.removeEventListener('keydown', onDocKey);
  keyView = null;
}

function close() {
  if (!props.open) return;
  emit('update:open', false);
  emit('close');
}

function onBackdropDown(e: MouseEvent) {
  if (e.target === e.currentTarget && props.closeOnBackdrop) close();
}

function onDocKey(e: KeyboardEvent) {
  if (!props.open || !props.closeOnEscape) return;
  if (e.key === 'Escape') close();
}

watch(
  () => props.open,
  async (v) => {
    if (!v) {
      lockedHeight.value = '';
      lockedWidth.value = '';
      unbindKeyView();
      return;
    }
    resolveTeleportTarget();
    bindKeyView();
    await nextTick();
    if (props.lockHeight && card.value) {
      lockedHeight.value = `${card.value.offsetHeight}px`;
      lockedWidth.value = `${card.value.offsetWidth}px`;
    }
    card.value?.focus();
  },
  { immediate: true },
);

onMounted(() => {
  resolveTeleportTarget();
  bindKeyView();
});
onUnmounted(unbindKeyView);
</script>

<template>
  <span ref="anchorEl" class="sf-teleport-anchor">
    <Teleport :to="teleportTarget">
    <div v-if="props.open" class="sf-dialog-backdrop" @mousedown="onBackdropDown">
      <div
        ref="card"
        class="sf-dialog"
        :class="{ 'sf-dialog--wide': props.wide, 'sf-dialog--narrow': props.narrow }"
        :style="lockedHeight ? { height: lockedHeight, width: lockedWidth } : undefined"
        role="dialog"
        aria-modal="true"
        :aria-label="props.title"
        tabindex="-1"
      >
        <header class="sf-dialog-head">
          <span class="sf-dialog-title">{{ props.title }}</span>
          <button
            type="button"
            class="sf-dialog-close"
            title="Close"
            :disabled="!props.closeOnButton"
            @click="close"
          >
            <SvgIcon name="✕" />
          </button>
        </header>
        <div class="sf-dialog-body">
          <slot />
        </div>
        <footer v-if="$slots.actions" class="sf-dialog-foot">
          <slot name="actions" :close="close" />
        </footer>
      </div>
    </div>
    </Teleport>
  </span>
</template>

<style scoped>
.sf-teleport-anchor {
  display: contents;
}
.sf-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1100;
  background: var(--sf-backdrop, rgba(0, 0, 0, 0.45));
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.sf-dialog {
  --sf-dialog-pad-top: 12px;
  width: min(440px, 100%);
  max-height: 80%;
  display: flex;
  flex-direction: column;
  background: var(--sf-bg-lighter);
  border: 1px solid var(--sf-border);
  border-radius: var(--sf-radius);
  box-shadow: var(--sf-shadow);
  outline: none;
}

.sf-dialog--wide {
  width: min(680px, 100%);
}

.sf-dialog--narrow {
  width: min-content;
  max-width: 100%;
}

.sf-dialog-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--sf-border);
}

.sf-dialog-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 600;
  color: var(--sf-text-bright);
}

.sf-dialog-close {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--sf-danger);
  border-radius: var(--sf-radius-sm);
  background: var(--sf-danger);
  color: var(--sf-text-on-accent);
  font-family: var(--sf-font);
  font-size: 13px;
  cursor: pointer;
}

@media (hover: hover) {
  .sf-dialog-close:hover {
    box-shadow: inset 0 0 0 999px var(--sf-hover-overlay);
    color: var(--sf-text-on-accent);
  }
}

.sf-dialog-close:disabled {
  opacity: 0.4;
  cursor: default;
}

@media (hover: hover) {
  .sf-dialog-close:disabled:hover {
    box-shadow: none;
  }
}

.sf-dialog-body {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  gap: 9px;
  padding: var(--sf-dialog-pad-top) 14px 12px;
  overflow-y: auto;
  overflow-x: hidden;
}

.sf-root--mobile .sf-dialog-body :is(input, select, textarea) {
  font-size: 16px;
}

.sf-dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--sf-border);
}

.sf-dialog-foot :deep(.sf-dialog-btn) {
  flex: 1 1 0;
  max-width: 120px;
}

.sf-root--mobile .sf-dialog-backdrop {
  padding: 10px;
  padding-top: calc(var(--sf-safe-top, 0px) + 60px + 10px);
  padding-bottom: calc(
    60px + var(--sf-status-slot, 38px) * var(--sf-status-reveal, 1) + var(--sf-safe-bottom, 0px) + 10px
  );
}

.sf-root--mobile .sf-dialog-head {
  gap: 0;
  min-height: 60px;
  padding: 0 0 0 14px;
}

.sf-root--mobile .sf-dialog-title {
  font-size: 16px;
}

.sf-root--mobile .sf-dialog-close {
  align-self: stretch;
  width: 60px;
  height: 60px;
  border: none;
  border-left: 1px solid var(--sf-border);
  border-radius: 0;
  border-top-right-radius: calc(var(--sf-radius) - 1px);
  font-size: 24px;
}

.sf-root--mobile .sf-dialog-foot {
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px));
}

.sf-root--mobile .sf-dialog-foot :deep(.sf-dialog-btn) {
  min-height: 44px;
  font-size: 15px;
}
</style>
