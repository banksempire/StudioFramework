<script setup lang="ts">
import { computed, provide, reactive, watch } from 'vue';
import { kPanelAction } from '../composables/usePanelAction';
import { getPanelComponent, getPanelData } from '../registry';
import type { MenuNodeDef } from '../types/layout';

import type {
  ButtonData,
  ButtonVariant,
  IconDef,
  PanelAction,
  PanelBannerData,
  PanelButtonSpec,
  PanelComponent,
  PanelHeaderData,
  PanelListData,
  PanelListItem,
  PanelTableColumn,
  PanelTableData,
  TreeNode,
} from '../types/panel';
import type { PopupField, PopupValues } from '../types/popup';
import { readUiStringArray, writeUiValue } from '../uiState';
import FormFields from './FormFields.vue';
import Icon from './Icon.vue';
import KeyValueList from './KeyValueList.vue';
import PanelBanner from './PanelBanner.vue';
import PanelButton from './PanelButton.vue';
import PanelHeader from './PanelHeader.vue';
import PanelList from './PanelList.vue';
import PanelTable from './PanelTable.vue';
import SvgIcon from './SvgIcon.vue';

const props = defineProps<{
  component: PanelComponent;
}>();

const emit = defineEmits<{
  action: [action: PanelAction];
  'content-changed': [];
}>();

provide(kPanelAction, (action: Omit<PanelAction, 'source'>) => {
  if (props.component.type !== 'component') return;
  emit('action', { source: props.component.key, action: action.action, payload: action.payload });
});

function emitAction(action?: string, payload?: unknown) {
  emit('action', { source: props.component.type, action, payload });
}

function emitBulk(gesture: string, extra: Record<string, unknown>) {
  emitAction('bulk', { gesture, bind: bindKeyOf(props.component), ...extra });
}

const warned = new Set<string>();
const bindKeyOf = (c: PanelComponent): string | undefined => (c as { bind?: string }).bind;
const bound = computed<unknown>(() => {
  const key = bindKeyOf(props.component);
  if (!key) return undefined;
  const getter = getPanelData(key);
  if (!getter) {
    if (!warned.has(key)) {
      warned.add(key);
      console.warn(`[sf] panel data "${key}" is not registered`);
    }
    return { __missing: key };
  }
  return getter();
});

const bindMissing = computed(() => !!(bound.value && (bound.value as { __missing?: string }).__missing));

const bindKey = computed(() => (bindMissing.value ? (bound.value as { __missing: string }).__missing : ''));

const customComp = computed(() =>
  props.component.type === 'component' ? (getPanelComponent(props.component.key) ?? null) : null,
);

const wrapStyle = computed(() => {
  const mh = props.component.maxHeight;
  return mh ? { maxHeight: `${mh}px`, overflowY: 'auto' as const } : undefined;
});

const kvItems = computed(() => {
  if (props.component.type !== 'keyValueList') return [];
  const b = bound.value;
  if (Array.isArray(b)) return b;
  const rec = b as { items?: PanelListItem[] } | undefined;
  return rec?.items ?? props.component.items ?? [];
});

const kvEmpty = computed(() => {
  if (props.component.type !== 'keyValueList') return undefined;
  const rec = bound.value as { empty?: string } | undefined;
  return rec?.empty ?? props.component.empty;
});

const listData = computed<PanelListData>(() => {
  if (props.component.type !== 'list') return { items: [] };
  const b = bound.value;
  if (Array.isArray(b)) return { items: b as PanelListItem[], empty: props.component.empty };
  const rec = b as PanelListData | undefined;
  if (rec && Array.isArray(rec.items))
    return {
      items: rec.items,
      empty: rec.empty ?? props.component.empty,
      bulk: rec.bulk,
      searchable: rec.searchable,
      searchPlaceholder: rec.searchPlaceholder,
      footer: rec.footer,
      add: rec.add,
      draggable: rec.draggable,
    };
  return { items: props.component.items ?? [], empty: props.component.empty };
});

const formFields = computed<PopupField[]>(() => {
  if (props.component.type !== 'form') return [];
  const b = bound.value as { fields?: PopupField[] } | undefined;
  if (b && Array.isArray(b.fields)) return b.fields;
  return props.component.fields ?? [];
});

const formValues = computed<PopupValues>(() => {
  if (props.component.type !== 'form') return {};
  const b = bound.value as { values?: PopupValues } | undefined;
  if (b?.values && typeof b.values === 'object') return b.values;
  return props.component.values ?? {};
});

const formUid = `sf-panel-form-${Math.random().toString(36).slice(2, 8)}`;

const formAction = computed(() => (props.component.type === 'form' ? props.component.action : undefined));

const inputState = reactive<{ value: string }>({ value: '' });
const inputField = computed(() => (props.component.type === 'input' ? props.component : undefined));
watch(
  () => [inputField.value, bound.value] as const,
  () => {
    const c = inputField.value;
    if (!c) return;
    const b = bound.value as { value?: string } | undefined;
    inputState.value = (b && typeof b.value === 'string' ? b.value : c.value) ?? '';
  },
  { immediate: true },
);

function onInputInput(e: Event) {
  inputState.value = (e.target as HTMLInputElement).value;
  const c = inputField.value;
  if (c?.action) emitAction(c.action, { key: c.key ?? 'value', value: inputState.value });
}

const headerData = computed<PanelHeaderData>(() => {
  if (props.component.type !== 'header') return {};
  const rec = (bound.value ?? {}) as PanelHeaderData;
  return {
    dot: rec.dot ?? props.component.dot,
    title: rec.title ?? props.component.title,
    tip: rec.tip ?? props.component.tip,
    sub: rec.sub ?? props.component.sub,
    disabled: rec.disabled,
  };
});

const headerActionId = computed(() => {
  if (props.component.type !== 'header') return undefined;
  return props.component.action?.action;
});

const bannerData = computed<PanelBannerData>(() => {
  if (props.component.type !== 'banner') return {};
  const b = bound.value;
  if (typeof b === 'string') return { text: b, tone: props.component.tone };
  const rec = (b ?? {}) as PanelBannerData;
  return { text: rec.text ?? props.component.text, tone: rec.tone ?? props.component.tone };
});

const bannerHidden = computed(
  () => !bindMissing.value && props.component.type === 'banner' && !bannerData.value.text,
);

const tableData = computed<PanelTableData>(() => {
  if (props.component.type !== 'table') return { rows: [] };
  const rec = (bound.value ?? {}) as PanelTableData;
  return {
    rows: Array.isArray(rec.rows) ? rec.rows : [],
    empty: rec.empty ?? props.component.empty,
    note: rec.note,
    noteTone: rec.noteTone,
  };
});

const tableColumns = computed<PanelTableColumn[]>(() =>
  props.component.type === 'table' ? props.component.columns : [],
);

const buttonItems = computed<MenuNodeDef[]>(() => {
  if (props.component.type !== 'button') return [];
  if (Array.isArray(bound.value)) return bound.value;
  return props.component.items ?? [];
});

const buttonAction = computed(() => (props.component.type === 'button' ? props.component.action : undefined));

const buttonData = computed(() => {
  const fallback = props.component.type === 'button' ? props.component : undefined;
  const rec = (Array.isArray(bound.value) ? {} : (bound.value ?? {})) as ButtonData;
  return {
    label: rec.label ?? fallback?.label ?? '',
    icon: rec.icon ?? fallback?.icon,
    disabled: rec.disabled ?? fallback?.disabled,
    title: rec.title ?? fallback?.title,
  };
});

const buttonRowSpecs = computed<PanelButtonSpec[]>(() => {
  if (props.component.type !== 'buttonRow') return [];
  const b = bound.value;
  if (Array.isArray(b)) return b as PanelButtonSpec[];
  return props.component.buttons ?? [];
});

interface ButtonRowButton {
  label: string;
  icon?: IconDef;
  title?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  items: MenuNodeDef[];
  action?: string;
  weight?: number;
}

const buttonRowButtons = computed<ButtonRowButton[]>(() =>
  buttonRowSpecs.value.map((spec) => {
    let items: MenuNodeDef[] = spec.items ?? [];
    let data: ButtonData | undefined;
    if (spec.bind) {
      const getter = getPanelData(spec.bind);
      if (!getter) {
        if (!warned.has(spec.bind)) {
          warned.add(spec.bind);
          console.warn(`[sf] panel data "${spec.bind}" is not registered`);
        }
      } else {
        const v = getter();
        if (Array.isArray(v)) items = v;
        else if (v && typeof v === 'object') data = v as ButtonData;
      }
    }
    return {
      label: data?.label ?? spec.label,
      icon: data?.icon ?? spec.icon,
      title: data?.title ?? spec.title,
      disabled: data?.disabled ?? spec.disabled,
      variant: spec.variant,
      items,
      action: spec.action,
      weight: spec.weight,
    };
  }),
);

const textData = computed(() => {
  if (props.component.type !== 'text') return '';
  return typeof bound.value === 'string' ? bound.value : props.component.text;
});

const offNodes = reactive(new Set<string>());

const treeStateKey = computed(() => {
  if (props.component.type !== 'tree') return 'tree';
  return props.component.stateKey ?? props.component.bind ?? 'tree';
});

const expandByDefault = computed(() => {
  if (props.component.type !== 'tree') return false;
  return props.component.expandByDefault === true;
});

watch(
  [treeStateKey],
  ([key]) => {
    const saved = readUiStringArray(`panel.tree.state.${key}`);
    offNodes.clear();
    if (saved) for (const id of saved) offNodes.add(id);
  },
  { immediate: true },
);

watch(offNodes, () => {
  writeUiValue(`panel.tree.state.${treeStateKey.value}`, [...offNodes]);
});

function isExpanded(id: string): boolean {
  return expandByDefault.value ? !offNodes.has(id) : offNodes.has(id);
}

interface FlatNode {
  node: TreeNode;
  depth: number;
}

function flatten(nodes: TreeNode[], depth: number, acc: FlatNode[]): FlatNode[] {
  for (const node of nodes) {
    acc.push({ node, depth });
    if (isExpanded(node.id) && node.children?.length) {
      flatten(node.children, depth + 1, acc);
    }
  }
  return acc;
}

const treeNodes = computed<TreeNode[]>(() => {
  if (props.component.type !== 'tree') return [];
  const b = bound.value;
  if (Array.isArray(b)) return b;
  return props.component.nodes ?? [];
});

const flatTree = computed<FlatNode[]>(() => flatten(treeNodes.value, 0, []));

function hasChildren(node: TreeNode): boolean {
  return !!node.children?.length;
}

function toggleNode(id: string) {
  if (offNodes.has(id)) offNodes.delete(id);
  else offNodes.add(id);
  emit('content-changed');
}

function onNodeArrow(node: TreeNode) {
  if (hasChildren(node)) toggleNode(node.id);
}

function onNodeClick(node: TreeNode) {
  if (node.action) emitAction(node.action, node);
}
</script>

<template>
  <div v-if="!bannerHidden" class="sf-pc" :style="wrapStyle">
    <span v-if="bindMissing" class="sf-pc-bind-missing">no data: {{ bindKey }}</span>

    <span
      v-else-if="component.type === 'text'"
      class="sf-pc-text"
      :class="{ 'sf-pc-text--muted': component.muted }"
    >{{ textData }}</span>

    <input
      v-else-if="component.type === 'input'"
      v-model="inputState.value"
      class="sf-form-input"
      :class="{ 'sf-form-input--mono': component.mono }"
      type="text"
      :placeholder="component.placeholder"
      :disabled="component.disabled"
      :spellcheck="component.spellcheck ?? false"
      @input="onInputInput"
    />

    <PanelButton
      v-else-if="component.type === 'button'"
      :label="buttonData.label"
      :icon="buttonData.icon"
      :title="buttonData.title"
      :variant="component.variant"
      :items="buttonItems"
      :disabled="buttonData.disabled"
      @press="emitAction(buttonAction)"
      @select="(item) => emitAction(buttonAction, item)"
    />

    <div v-else-if="component.type === 'buttonRow'" class="sf-pc-btn-row">
      <PanelButton
        v-for="(btn, i) in buttonRowButtons"
        :key="i"
        :label="btn.label"
        :icon="btn.icon"
        :title="btn.title"
        :variant="btn.variant"
        :items="btn.items"
        :disabled="btn.disabled"
        :weight="btn.weight"
        @press="emitAction(btn.action)"
        @select="(item) => emitAction(btn.action, item)"
      />
    </div>

    <div v-else-if="component.type === 'tree'" class="sf-pc-tree">
      <div v-if="flatTree.length === 0 && component.empty" class="sf-empty">{{ component.empty }}</div>
      <div
        v-for="item in flatTree"
        :key="item.node.id"
        class="sf-pc-tree-node"
        :class="{
          'sf-pc-tree-node--checked': item.node.check === 'on',
          'sf-pc-tree-node--indet': item.node.check === 'mid',
        }"
        :style="{ paddingLeft: 4 + item.depth * 16 + 'px' }"
        :title="item.node.title"
        @click="onNodeClick(item.node)"
      >
        <span
          v-if="item.node.check"
          class="sf-pc-tree-check"
          :class="'sf-pc-tree-check--' + item.node.check"
        >
          <SvgIcon v-if="item.node.check === 'on'" name="✓" />
          <SvgIcon v-else-if="item.node.check === 'mid'" name="–" />
        </span>
        <span
          class="sf-pc-tree-arrow"
          :class="{
            'sf-pc-tree-arrow--expanded': isExpanded(item.node.id),
            'sf-pc-tree-arrow--leaf': !hasChildren(item.node),
          }"
          @click.stop="onNodeArrow(item.node)"
        ><SvgIcon v-if="hasChildren(item.node)" name="▸" /></span>
        <Icon v-if="item.node.icon" class="sf-pc-tree-icon" :icon="item.node.icon" />
        <span class="sf-pc-tree-label">{{ item.node.label }}</span>
        <span v-if="item.node.badge" class="sf-pc-tree-badge">{{ item.node.badge }}</span>
      </div>
    </div>

    <KeyValueList v-else-if="component.type === 'keyValueList'" :items="kvItems" :empty="kvEmpty" />

    <PanelList
      v-else-if="component.type === 'list'"
      :items="listData.items"
      :empty="listData.empty"
      :variant="component.variant"
      :dismiss-on-activate="component.dismissOnActivate"
      :bulk="listData.bulk"
      :searchable="listData.searchable"
      :search-placeholder="listData.searchPlaceholder"
      :footer="listData.footer"
      :add="listData.add"
      :draggable="listData.draggable"
      @activate="(it) => emitAction(it.action, { gesture: 'activate', id: it.id })"
      @menu="(it, optionId) => emitAction(it.action, { gesture: 'menu', id: it.id, option: optionId })"
      @button="
        (it, buttonId, click) =>
          emitAction(it.action, {
            gesture: 'button',
            id: it.id,
            button: buttonId,
            x: click?.x,
            y: click?.y,
            open: click?.openMenu,
          })
      "
      @switch-toggle="(it) => emitAction(it.action, { gesture: 'switch', id: it.id, value: !(it.switch?.on ?? false) })"
      @footer="(buttonId) => emitAction(listData.footer?.action, { gesture: 'button', button: buttonId })"
      @add="(optionId) => emitAction(listData.add?.action, { gesture: 'add', option: optionId })"
      @bulk-action="(actionId) => emitBulk('action', { option: actionId })"
      @bulk-change="(selected) => emitBulk('toggle', { selected })"
      @bulk-reorder="(fromId, toId) => emitBulk('reorder', { from: fromId, to: toId })"
    />

    <template v-else-if="component.type === 'form'">
      <div v-if="formFields.length === 0 && component.empty" class="sf-empty">{{ component.empty }}</div>
      <FormFields
        v-else
        :h2="{ fields: formFields }"
        :values="formValues"
        :uid="formUid"
        @patch="(key, value) => emitAction(formAction, { key, value })"
        @action="(id) => emitAction(id ?? formAction, {})"
      >
      </FormFields>
    </template>

    <PanelHeader
      v-else-if="component.type === 'header'"
      :data="headerData"
      :variant="component.variant"
      :action="component.action"
      @action-click="emitAction(headerActionId)"
    />

    <PanelBanner
      v-else-if="component.type === 'banner'"
      :text="bannerData.text"
      :tone="bannerData.tone"
    />

    <template v-else-if="component.type === 'table'">
      <PanelBanner :text="tableData.note" :tone="tableData.noteTone === 'error' ? 'error' : 'info'" />
      <PanelTable
        :columns="tableColumns"
        :rows="tableData.rows"
        :empty="tableData.empty"
        :resizable="component.resizable"
      />
    </template>

    <component
      v-else-if="customComp"
      :is="customComp"
      v-bind="component.type === 'component' ? (component.props ?? {}) : {}"
    />
  </div>
</template>
