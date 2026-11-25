<script setup lang="ts">
import { computed, ref } from 'vue';
import type { MenuNodeDef } from '../types/layout';
import Icon from './Icon.vue';
import Menu from './Menu.vue';

const props = withDefaults(
  defineProps<{
    label: string;
    icon?: MenuNodeDef['icon'];
    title?: string;
    variant?: string;
    items?: MenuNodeDef[];
    disabled?: boolean;
    weight?: number;
  }>(),
  { items: () => [] },
);

const emit = defineEmits<{ press: []; select: [item: MenuNodeDef] }>();

const open = ref(false);

const variantClass = computed(() =>
  props.variant && props.variant !== 'default' ? `sf-dialog-btn--${props.variant}` : undefined,
);

const weightStyle = computed(() => (props.weight ? { '--sf-btn-grow': String(props.weight) } : undefined));
</script>

<template>
  <Menu
    v-if="props.items.length > 0"
    :items="props.items"
    :open="open"
    :title="props.title ?? props.label"
    @update:open="(v) => (open = v)"
    @select="(item) => emit('select', item)"
  >
    <template #trigger="{ toggle }">
      <button
        class="sf-dialog-btn sf-panel-btn"
        :class="variantClass"
        :style="weightStyle"
        type="button"
        :disabled="props.disabled"
        :title="props.title"
        @click="toggle"
      >
        <span class="sf-dialog-btn-inner">
          <Icon v-if="props.icon" :icon="props.icon" />
          <span>{{ props.label }}</span>
        </span>
      </button>
    </template>
  </Menu>
  <button
    v-else
    class="sf-dialog-btn sf-panel-btn"
    :class="variantClass"
    :style="weightStyle"
    type="button"
    :disabled="props.disabled"
    :title="props.title"
    @click="emit('press')"
  >
    <span class="sf-dialog-btn-inner">
      <Icon v-if="props.icon" :icon="props.icon" />
      <span>{{ props.label }}</span>
    </span>
  </button>
</template>
