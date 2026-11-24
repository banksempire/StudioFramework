<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useFallbackMobile } from '../composables/useFallbackMobile';
import { kIsMobile } from '../composables/useWorkspace';
import { createViewListenerBinder, hostViewOf, overlayRootOf } from '../lib/overlayHost';
import type { PopupField, PopupOption, PopupValues } from '../types/popup';
import { contrastText } from '../utils/color';
import SvgIcon from './SvgIcon.vue';

const props = defineProps<{
  field: PopupField;
  values: PopupValues;
  inputId: string;
  busy?: boolean;
}>();

const emit = defineEmits<(e: 'patch', key: string, value: string | number | boolean) => void>();

type Row = { kind: 'group'; label: string } | { kind: 'option'; option: PopupOption; index: number };

interface ChoiceGroup {
  group: string;
  options: PopupOption[];
}

const injectedMobile = inject(kIsMobile, null);
const mobile = injectedMobile ?? useFallbackMobile();

const sheetTarget = ref<HTMLElement | 'body'>('body');
onMounted(() => {
  sheetTarget.value = overlayRootOf(triggerEl.value);
});

const open = ref(false);
const active = ref(-1);
const popStyle = ref<{ left: string; top: string; width: string }>({ left: '0px', top: '0px', width: '0px' });
const triggerEl = ref<HTMLButtonElement | null>(null);
const popEl = ref<HTMLElement | null>(null);
let typeBuffer = '';
let typeTimer: ReturnType<typeof setTimeout> | undefined;

const popId = `${props.inputId}-listbox`;

const rows = computed<Row[]>(() => {
  const choices = props.field.options ?? [];
  if (choices.length > 0 && 'group' in choices[0]) {
    const out: Row[] = [];
    let index = 0;
    for (const g of choices as ChoiceGroup[]) {
      out.push({ kind: 'group', label: g.group });
      for (const option of g.options) out.push({ kind: 'option', option, index: index++ });
    }
    return out;
  }
  return (choices as PopupOption[]).map((option, index) => ({ kind: 'option', option, index }));
});

const optionRows = computed(() =>
  rows.value.filter((r): r is Extract<Row, { kind: 'option' }> => r.kind === 'option'),
);

const currentIndex = computed(() => {
  const v = props.values[props.field.key];
  return optionRows.value.findIndex((r) => String(r.option.value) === String(v ?? ''));
});

const triggerLabel = computed(() => {
  if (props.field.triggerLabel !== undefined) return props.field.triggerLabel;
  const at = currentIndex.value;
  if (at >= 0) return optionRows.value[at].option.label;
  return props.field.blankLabel ?? '';
});

const triggerBlank = computed(() => currentIndex.value < 0 && props.field.triggerLabel === undefined);

const triggerSwatch = computed(() => {
  if (props.field.triggerSwatch !== undefined) return props.field.triggerSwatch;
  return currentIndex.value >= 0 ? optionRows.value[currentIndex.value].option.swatch : undefined;
});

const fillStyle = computed(() => {
  const swatch = triggerSwatch.value;
  if (!props.field.triggerFill || !swatch) return undefined;
  const color = contrastText(swatch);
  return {
    '--sf-select-fill': swatch,
    color,
    textShadow: color === '#ffffff' ? '0 1px 2px rgba(0, 0, 0, 0.8)' : 'none',
  };
});

function optionId(index: number) {
  return `${props.inputId}-opt-${index}`;
}

function firstEnabled(from: number) {
  const n = optionRows.value.length;
  for (let step = 0; step < n; step++) {
    const i = (from + step + n * 4) % n;
    if (!optionRows.value[i].option.disabled) return i;
  }
  return -1;
}

function scrollActive() {
  if (!open.value || active.value < 0) return;
  popEl.value?.querySelector(`#${CSS.escape(optionId(active.value))}`)?.scrollIntoView({ block: 'nearest' });
}

function positionPopup() {
  const trigger = triggerEl.value;
  const pop = popEl.value;
  if (!trigger || !pop) return;
  const view = hostViewOf(trigger);
  const rect = trigger.getBoundingClientRect();
  const w =
    props.field.type === 'color' ? Math.min(Math.max(rect.width, 180), 260) : Math.max(rect.width, 120);
  const h = pop.offsetHeight || 40;
  let left = rect.left;
  if (left + w > view.innerWidth - 4) left = Math.max(4, view.innerWidth - w - 4);
  let top = rect.bottom + 2;
  if (top + h > view.innerHeight - 4) top = Math.max(4, rect.top - h - 2);
  popStyle.value = { left: `${left}px`, top: `${top}px`, width: `${w}px` };
}

async function openPopup() {
  if (props.field.disabled || props.busy || open.value) return;
  open.value = true;
  active.value = currentIndex.value >= 0 ? currentIndex.value : firstEnabled(0);
  if (mobile.value) {
    await nextTick();
    scrollActive();
    return;
  }
  await nextTick();
  positionPopup();
  popEl.value?.focus({ preventScroll: true });
  scrollActive();
}

function closePopup(refocus = true) {
  if (!open.value) return;
  open.value = false;
  typeBuffer = '';
  if (refocus && !mobile.value) triggerEl.value?.focus({ preventScroll: true });
}

function choose(option: PopupOption) {
  if (option.disabled) return;
  emit('patch', props.field.key, option.value);
  closePopup();
}

function move(delta: number) {
  const n = optionRows.value.length;
  if (n === 0) return;
  let i = active.value;
  for (let step = 0; step < n; step++) {
    i = (i + delta + n) % n;
    if (!optionRows.value[i].option.disabled) {
      active.value = i;
      scrollActive();
      return;
    }
  }
}

function jumpTo(prefix: string) {
  const needle = prefix.toLowerCase();
  const n = optionRows.value.length;
  for (let step = 1; step <= n; step++) {
    const i = (active.value + step) % n;
    const candidate = optionRows.value[i];
    if (!candidate.option.disabled && candidate.option.label.toLowerCase().startsWith(needle)) {
      active.value = i;
      scrollActive();
      return;
    }
  }
}

function onPopKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    move(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    move(-1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    const i = firstEnabled(0);
    if (i >= 0) {
      active.value = i;
      scrollActive();
    }
  } else if (e.key === 'End') {
    e.preventDefault();
    const i = firstEnabled(optionRows.value.length - 1);
    if (i >= 0) {
      active.value = i;
      scrollActive();
    }
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const row = optionRows.value[active.value];
    if (row) choose(row.option);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closePopup();
  } else if (e.key === 'Tab') {
    closePopup(false);
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    clearTimeout(typeTimer);
    typeBuffer += e.key.toLowerCase();
    typeTimer = setTimeout(() => {
      typeBuffer = '';
    }, 500);
    jumpTo(typeBuffer);
  }
}

function onDocDown(e: MouseEvent) {
  if (!open.value || mobile.value) return;
  const t = e.target as Node;
  if (triggerEl.value?.contains(t) || popEl.value?.contains(t)) return;
  closePopup(false);
}

const docBinding = createViewListenerBinder(
  (view) => {
    view.addEventListener('mousedown', onDocDown);
  },
  (view) => {
    view.removeEventListener('mousedown', onDocDown);
  },
);

function bindDocDown() {
  docBinding.sync(triggerEl.value);
}

watch(open, (v) => {
  if (!v) return;
  sheetTarget.value = overlayRootOf(triggerEl.value);
  bindDocDown();
});

onUnmounted(() => {
  docBinding.release();
  clearTimeout(typeTimer);
});
</script>

<template>
  <button
    :id="inputId"
    ref="triggerEl"
    type="button"
    class="sf-form-input sf-form-select"
    :class="[
      {
        'sf-form-select--blank': triggerBlank,
        'sf-form-select--fill': field.triggerFill && !!triggerSwatch,
        'sf-select-trigger--color': field.type === 'color',
      },
      field.inputClass,
    ]"
    :style="fillStyle"
    role="combobox"
    :aria-expanded="open"
    aria-haspopup="listbox"
    :aria-controls="open ? popId : undefined"
    :disabled="field.disabled || busy"
    :title="field.labelNote"
    @click="open ? closePopup() : openPopup()"
    @keydown.down.prevent="openPopup()"
    @keydown.enter.prevent="openPopup()"
    @keydown.space.prevent="openPopup()"
  >
    <span
      v-if="triggerSwatch && !field.triggerFill"
      class="sf-select-swatch"
      :style="{ background: triggerSwatch }"
    ></span>{{ triggerLabel }}</button
  >
  <Teleport :to="sheetTarget">
    <div v-if="open && mobile" class="sf-select-sheet">
      <div class="sf-select-sheet-bar">
        <span class="sf-select-sheet-title">{{ field.label ?? '' }}</span>
        <button class="sf-select-sheet-close" title="Close" @click="closePopup()"><SvgIcon name="✕" /></button>
      </div>
      <div
        :id="popId"
        ref="popEl"
        class="sf-select-sheet-body"
        :class="{ 'sf-select-pop--fill': field.triggerFill }"
        role="listbox"
        tabindex="-1"
        :aria-activedescendant="active >= 0 ? optionId(active) : undefined"
        @keydown="onPopKey"
      >
        <template v-for="(row, i) in rows" :key="row.kind === 'group' ? `m-group-${row.label}-${i}` : optionId(row.index)">
          <div v-if="row.kind === 'group'" class="sf-select-group">{{ row.label }}</div>
          <div
            v-else
            :id="optionId(row.index)"
            class="sf-select-row"
            :class="{
              'sf-select-row--selected': row.index === currentIndex,
              'sf-select-row--active': row.index === active,
              'sf-select-row--disabled': row.option.disabled,
            }"
            role="option"
            :aria-selected="row.index === currentIndex"
            :aria-disabled="row.option.disabled || undefined"
            :title="row.option.title"
            @click="choose(row.option)"
          >
            <span
              v-if="row.option.swatch"
              class="sf-select-swatch"
              :style="{ background: row.option.swatch }"
            ></span>
            <span class="sf-select-row-label">{{ row.option.label }}</span>
          </div>
        </template>
      </div>
    </div>
    <div v-else-if="open" :id="popId" ref="popEl" class="sf-select-pop" :class="{ 'sf-select-pop--fill': field.triggerFill }" :style="popStyle" role="listbox" tabindex="-1" :aria-activedescendant="active >= 0 ? optionId(active) : undefined" @keydown="onPopKey">
      <template v-for="(row, i) in rows" :key="row.kind === 'group' ? `group-${row.label}-${i}` : optionId(row.index)">
        <div v-if="row.kind === 'group'" class="sf-select-group">{{ row.label }}</div>
        <div
          v-else
          :id="optionId(row.index)"
          class="sf-select-row"
          :class="{
            'sf-select-row--selected': row.index === currentIndex,
            'sf-select-row--active': row.index === active,
            'sf-select-row--disabled': row.option.disabled,
          }"
          role="option"
          :aria-selected="row.index === currentIndex"
          :aria-disabled="row.option.disabled || undefined"
          :title="row.option.title"
          @mouseenter="!row.option.disabled && (active = row.index)"
          @click="choose(row.option)"
        >
          <span
            v-if="row.option.swatch"
            class="sf-select-swatch"
            :style="{ background: row.option.swatch }"
          ></span>
          <span class="sf-select-row-label">{{ row.option.label }}</span>
        </div>
      </template>
    </div>
  </Teleport>
</template>
