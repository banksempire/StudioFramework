import type {
  DockerAppDef,
  LayoutDefinition,
  MenuNodeDef,
  PanelDef,
  StatusItemDef,
  WorkspaceTabDef,
} from '../types/layout';
import type {
  BadgeTone,
  ButtonVariant,
  DotTone,
  IconDef,
  KeyValueItem,
  PanelButtonSpec,
  PanelComponent,
  PanelComponentBase,
  PanelH1,
  PanelH2,
  PanelH3,
  PanelHeaderAction,
  PanelListButton,
  PanelListItem,
  PanelListOption,
  PanelTableColumn,
  PanelUtility,
  TreeCheckState,
  TreeNode,
} from '../types/panel';
import type { PopupField, PopupOption, PopupOptionGroup, PopupValues } from '../types/popup';
import builtinsJson from './builtins.json' with { type: 'json' };
import frameworkJson from './framework.layout.json' with { type: 'json' };

let sourceLabel = 'framework.layout.json';

function fail(path: string, msg: string): never {
  throw new Error(`${sourceLabel}: ${path}: ${msg}`);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function needRecord(v: unknown, path: string): Record<string, unknown> {
  if (!isRecord(v)) fail(path, 'expected an object');
  return v;
}

function needArray(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, 'expected an array');
  return v;
}

function needString(v: unknown, path: string): string {
  if (typeof v !== 'string') fail(path, 'expected a string');
  return v;
}

function optString(v: unknown, path: string): string | undefined {
  if (v === undefined) return undefined;
  return needString(v, path);
}

function needId(v: unknown, path: string): string {
  const s = needString(v, path);
  if (!s.trim()) fail(path, 'id must be non-empty');
  return s;
}

function toIcon(v: unknown, path: string): IconDef | undefined {
  if (v === undefined) return undefined;
  if (typeof v === 'string') return v;
  if (isRecord(v) && v.type === 'image' && typeof v.url === 'string') {
    return { type: 'image', url: v.url };
  }
  fail(path, 'icon must be a string (unicode char) or { "type": "image", "url": "..." }');
}

function toButtonSpec(v: unknown, path: string): PanelButtonSpec {
  const r = needRecord(v, path);
  const variant = optString(r.variant, `${path}.variant`);
  if (variant !== undefined && !(BUTTON_VARIANTS as readonly string[]).includes(variant)) {
    fail(`${path}.variant`, `unknown variant "${variant}"`);
  }
  return {
    label: needString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    action: optString(r.action, `${path}.action`),
    variant: variant as PanelButtonSpec['variant'],
    title: optString(r.title, `${path}.title`),
    disabled: optBool(r.disabled, `${path}.disabled`),
    items:
      r.items === undefined
        ? undefined
        : needArray(r.items, `${path}.items`).map((m, i) => toMenuNode(m, `${path}.items[${i}]`)),
    bind: optString(r.bind, `${path}.bind`),
    weight: optInt(r.weight, `${path}.weight`),
  };
}

const COMPONENT_TYPES = [
  'text',
  'input',
  'button',
  'buttonRow',
  'tree',
  'keyValueList',
  'list',
  'form',
  'header',
  'banner',
  'table',
  'component',
] as const;

const DOT_TONES: readonly DotTone[] = ['muted', 'ok', 'ok-pulse', 'err', 'warn', 'accent'];
const BADGE_TONES: readonly BadgeTone[] = ['ok', 'ok-blink', 'accent', 'accent-soft', 'err', 'muted'];
const BUTTON_VARIANTS: readonly ButtonVariant[] = ['default', 'accent', 'danger', 'ghost'];
const TREE_CHECKS: readonly TreeCheckState[] = ['on', 'mid', 'off'];
const POPUP_FIELD_TYPES = [
  'input',
  'number',
  'password',
  'datetime-local',
  'textarea',
  'select',
  'pills',
  'multi',
  'switch',
  'stepper',
  'button',
  'info',
  'slot',
] as const;

const COLUMN_KINDS: readonly NonNullable<PanelTableColumn['kind']>[] = [
  'text',
  'status',
  'time',
  'mono',
  'danger',
];

function optInt(v: unknown, path: string): number | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) fail(path, 'must be a positive number');
  return Math.round(v);
}

function optBool(v: unknown, path: string): boolean | undefined {
  if (v === undefined) return undefined;
  if (typeof v === 'boolean') return v;
  return fail(path, 'expected true or false');
}

function optDotTone(v: unknown, path: string): DotTone | undefined {
  if (v === undefined) return undefined;
  const s = needString(v, path);
  return (DOT_TONES as readonly string[]).includes(s)
    ? (s as DotTone)
    : fail(path, `unknown dot tone "${s}"`);
}

function toListButton(v: unknown, path: string): PanelListButton {
  const r = needRecord(v, path);
  return {
    id: needId(r.id, `${path}.id`),
    icon: toIcon(r.icon, `${path}.icon`) ?? fail(`${path}.icon`, 'button requires an icon'),
    title: optString(r.title, `${path}.title`),
    danger: optBool(r.danger, `${path}.danger`),
    disabled: optBool(r.disabled, `${path}.disabled`),
  };
}

function toListOption(v: unknown, path: string): PanelListOption {
  const r = needRecord(v, path);
  return {
    id: needId(r.id, `${path}.id`),
    label: optString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    danger: optBool(r.danger, `${path}.danger`),
    disabled: optBool(r.disabled, `${path}.disabled`),
  };
}

function toListItem(v: unknown, path: string): PanelListItem {
  const r = needRecord(v, path);
  const badgeTone = optString(r.badgeTone, `${path}.badgeTone`);
  if (badgeTone !== undefined && !(BADGE_TONES as readonly string[]).includes(badgeTone)) {
    fail(`${path}.badgeTone`, `unknown badge tone "${badgeTone}"`);
  }
  const sw = r.switch === undefined ? undefined : needRecord(r.switch, `${path}.switch`);
  const truncate = optString(r.truncate, `${path}.truncate`);
  if (truncate !== undefined && truncate !== 'label' && truncate !== 'meta') {
    fail(`${path}.truncate`, `expected "label" or "meta", got "${truncate}"`);
  }
  return {
    id: needId(r.id, `${path}.id`),
    label: needString(r.label, `${path}.label`),
    truncate: truncate as PanelListItem['truncate'],
    meta: optString(r.meta, `${path}.meta`),
    detail: optString(r.detail, `${path}.detail`),
    note: optString(r.note, `${path}.note`),
    badge: optString(r.badge, `${path}.badge`),
    badgeTone: badgeTone as PanelListItem['badgeTone'],
    dot: optDotTone(r.dot, `${path}.dot`),
    icon: toIcon(r.icon, `${path}.icon`),
    iconBlink: optBool(r.iconBlink, `${path}.iconBlink`),
    title: optString(r.title, `${path}.title`),
    active: optBool(r.active, `${path}.active`),
    muted: optBool(r.muted, `${path}.muted`),
    switch: sw
      ? {
          on: sw.on === true || fail(`${path}.switch.on`, 'expected true or false'),
          title: optString(sw.title, `${path}.switch.title`),
        }
      : undefined,
    buttons:
      r.buttons === undefined
        ? undefined
        : needArray(r.buttons, `${path}.buttons`).map((b, i) => toListButton(b, `${path}.buttons[${i}]`)),
    options:
      r.options === undefined
        ? undefined
        : needArray(r.options, `${path}.options`).map((o, i) => toListOption(o, `${path}.options[${i}]`)),
    action: optString(r.action, `${path}.action`),
    dragType: optString(r.dragType, `${path}.dragType`),
    dragData: optString(r.dragData, `${path}.dragData`),
    dragText: optString(r.dragText, `${path}.dragText`),
  };
}

function toFormChoice(v: unknown, path: string): PopupOption {
  const r = needRecord(v, path);
  return {
    value: needString(r.value, `${path}.value`),
    label: needString(r.label, `${path}.label`),
    title: optString(r.title, `${path}.title`),
  };
}

function toPopupField(v: unknown, path: string): PopupField {
  const r = needRecord(v, path);
  const type = optString(r.type, `${path}.type`);
  if (type === undefined || !(POPUP_FIELD_TYPES as readonly string[]).includes(type)) {
    fail(`${path}.type`, `expected one of ${POPUP_FIELD_TYPES.join(', ')}`);
  }
  let options: PopupField['options'];
  if (r.options !== undefined) {
    const arr = needArray(r.options, `${path}.options`).map<PopupOption | PopupOptionGroup>((o, i) => {
      const rec = needRecord(o, `${path}.options[${i}]`);
      if (rec.group !== undefined) {
        return {
          group: needString(rec.group, `${path}.options[${i}].group`),
          options: needArray(rec.options, `${path}.options[${i}].options`).map((c, j) =>
            toFormChoice(c, `${path}.options[${i}].options[${j}]`),
          ),
        };
      }
      return toFormChoice(o, `${path}.options[${i}]`);
    });
    options = arr.length > 0 && 'group' in arr[0] ? (arr as PopupOptionGroup[]) : (arr as PopupOption[]);
  }
  let variant: PopupField['variant'];
  if (r.variant !== undefined) {
    const v = optString(r.variant, `${path}.variant`);
    if (v === undefined || !(BUTTON_VARIANTS as readonly string[]).includes(v)) {
      fail(`${path}.variant`, `expected one of ${BUTTON_VARIANTS.join(', ')}`);
    }
    variant = v as PopupField['variant'];
  }
  return {
    key: needString(r.key, `${path}.key`),
    type: type as PopupField['type'],
    action: optString(r.action, `${path}.action`),
    variant,
    label: optString(r.label, `${path}.label`),
    labelNote: optString(r.labelNote, `${path}.labelNote`),
    placeholder: optString(r.placeholder, `${path}.placeholder`),
    required: optBool(r.required, `${path}.required`),
    hint: optString(r.hint, `${path}.hint`),
    mono: optBool(r.mono, `${path}.mono`),
    span: optInt(r.span, `${path}.span`),
    disabled: optBool(r.disabled, `${path}.disabled`),
    rows: optInt(r.rows, `${path}.rows`),
    spellcheck: optBool(r.spellcheck, `${path}.spellcheck`),
    options,
    blankLabel: optString(r.blankLabel, `${path}.blankLabel`),
    min: optInt(r.min, `${path}.min`),
    max: optInt(r.max, `${path}.max`),
    step: optInt(r.step, `${path}.step`),
    text: optString(r.text, `${path}.text`),
  };
}

function toPopupValues(v: unknown, path: string): PopupValues {
  const rec = needRecord(v, path);
  const out: PopupValues = {};
  for (const key of Object.keys(rec)) {
    const v = rec[key];
    out[key] =
      typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
        ? v
        : fail(`${path}.${key}`, 'expected a string, number or boolean');
  }
  return out;
}

function toHeaderAction(v: unknown, path: string): PanelHeaderAction {
  const r = needRecord(v, path);
  const variant = optString(r.variant, `${path}.variant`);
  if (variant !== undefined && !(BUTTON_VARIANTS as readonly string[]).includes(variant)) {
    fail(`${path}.variant`, `unknown variant "${variant}"`);
  }
  return {
    label: optString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    variant: variant as PanelHeaderAction['variant'],
    title: optString(r.title, `${path}.title`),
    action: optString(r.action, `${path}.action`),
  };
}

function toTableColumn(v: unknown, path: string): PanelTableColumn {
  const r = needRecord(v, path);
  const kind = optString(r.kind, `${path}.kind`);
  if (kind !== undefined && !(COLUMN_KINDS as readonly string[]).includes(kind)) {
    fail(`${path}.kind`, `unknown column kind "${kind}"`);
  }
  const mobile = optString(r.mobile, `${path}.mobile`);
  if (
    mobile !== undefined &&
    mobile !== 'lead' &&
    mobile !== 'sub' &&
    mobile !== 'title' &&
    mobile !== 'hidden'
  ) {
    fail(`${path}.mobile`, `expected "lead", "sub", "title" or "hidden", got "${mobile}"`);
  }
  const align = optString(r.align, `${path}.align`);
  if (align !== undefined && align !== 'left' && align !== 'right' && align !== 'center') {
    fail(`${path}.align`, `expected "left", "right" or "center", got "${align}"`);
  }
  return {
    key: needId(r.key, `${path}.key`),
    label: needString(r.label, `${path}.label`),
    min: optInt(r.min, `${path}.min`),
    mobile: mobile as PanelTableColumn['mobile'],
    kind: kind as PanelTableColumn['kind'],
    titleKey: optString(r.titleKey, `${path}.titleKey`),
    align: align as PanelTableColumn['align'],
  };
}

function toComponent(v: unknown, path: string): PanelComponent {
  const r = needRecord(v, path);
  const type = needString(r.type, `${path}.type`);
  if (!(COMPONENT_TYPES as readonly string[]).includes(type)) {
    if (type === 'menuButton') {
      fail(
        `${path}.type`,
        'menuButton was unified into button — declare type "button" (items may come from the field or the bind)',
      );
    }
    fail(`${path}.type`, `unknown component type "${type}" (expected one of ${COMPONENT_TYPES.join(', ')})`);
  }
  const bind = optString(r.bind, `${path}.bind`);
  const maxHeight = optInt(r.maxHeight, `${path}.maxHeight`);
  let base: PanelComponentBase;
  switch (type) {
    case 'text':
      base = {
        type,
        text: needString(r.text ?? '', `${path}.text`),
        muted: r.muted === true ? true : undefined,
        bind,
      };
      break;
    case 'input':
      base = {
        type,
        value: r.value === undefined ? undefined : needString(r.value, `${path}.value`),
        key: optString(r.key, `${path}.key`),
        action: optString(r.action, `${path}.action`),
        placeholder: optString(r.placeholder, `${path}.placeholder`),
        mono: optBool(r.mono, `${path}.mono`),
        disabled: optBool(r.disabled, `${path}.disabled`),
        spellcheck: optBool(r.spellcheck, `${path}.spellcheck`),
        bind,
      };
      break;
    case 'button': {
      const variant = optString(r.variant, `${path}.variant`);
      if (variant !== undefined && !(BUTTON_VARIANTS as readonly string[]).includes(variant)) {
        fail(`${path}.variant`, `unknown variant "${variant}"`);
      }
      base = {
        type,
        label: needString(r.label, `${path}.label`),
        icon: toIcon(r.icon, `${path}.icon`),
        action: optString(r.action, `${path}.action`),
        variant: variant as Extract<PanelComponentBase, { type: 'button' }>['variant'],
        title: optString(r.title, `${path}.title`),
        disabled: optBool(r.disabled, `${path}.disabled`),
        items:
          r.items === undefined
            ? undefined
            : needArray(r.items, `${path}.items`).map((m, i) => toMenuNode(m, `${path}.items[${i}]`)),
        bind,
      };
      break;
    }
    case 'buttonRow':
      base = {
        type,
        buttons:
          r.buttons === undefined
            ? undefined
            : needArray(r.buttons, `${path}.buttons`).map((b, i) => toButtonSpec(b, `${path}.buttons[${i}]`)),
        bind,
      };
      break;
    case 'component':
      base = {
        type,
        key: needString(r.key, `${path}.key`),
        props: r.props === undefined ? undefined : needRecord(r.props, `${path}.props`),
      };
      break;
    case 'tree':
      base = {
        type,
        nodes:
          r.nodes === undefined
            ? undefined
            : needArray(r.nodes, `${path}.nodes`).map((n, i) => toTreeNode(n, `${path}.nodes[${i}]`)),
        bind,
        empty: optString(r.empty, `${path}.empty`),
        stateKey: optString(r.stateKey, `${path}.stateKey`),
        expandByDefault: optBool(r.expandByDefault, `${path}.expandByDefault`),
      };
      break;
    case 'keyValueList':
      base = {
        type,
        items:
          r.items === undefined
            ? undefined
            : needArray(r.items, `${path}.items`).map((it, i) => toKeyValueItem(it, `${path}.items[${i}]`)),
        bind,
        empty: optString(r.empty, `${path}.empty`),
      };
      break;
    case 'list': {
      const variant = optString(r.variant, `${path}.variant`);
      if (variant !== undefined && variant !== 'plain' && variant !== 'card') {
        fail(`${path}.variant`, `expected "plain" or "card", got "${variant}"`);
      }
      base = {
        type,
        items:
          r.items === undefined
            ? undefined
            : needArray(r.items, `${path}.items`).map((it, i) => toListItem(it, `${path}.items[${i}]`)),
        bind,
        empty: optString(r.empty, `${path}.empty`),
        variant: variant as 'plain' | 'card',
        dragType: optString(r.dragType, `${path}.dragType`),
        dismissOnActivate: optBool(r.dismissOnActivate, `${path}.dismissOnActivate`),
      };
      break;
    }
    case 'form':
      base = {
        type,
        action: optString(r.action, `${path}.action`),
        fields:
          r.fields === undefined
            ? undefined
            : needArray(r.fields, `${path}.fields`).map((f, i) => toPopupField(f, `${path}.fields[${i}]`)),
        values: r.values === undefined ? undefined : toPopupValues(r.values, `${path}.values`),
        bind,
        empty: optString(r.empty, `${path}.empty`),
      };
      break;
    case 'header': {
      const variant = optString(r.variant, `${path}.variant`);
      if (variant !== undefined && variant !== 'plain' && variant !== 'bar') {
        fail(`${path}.variant`, `expected "plain" or "bar", got "${variant}"`);
      }
      base = {
        type,
        bind,
        variant: variant as 'plain' | 'bar',
        dot: optDotTone(r.dot, `${path}.dot`),
        title: optString(r.title, `${path}.title`),
        tip: optString(r.tip, `${path}.tip`),
        sub: optString(r.sub, `${path}.sub`),
        action: r.action === undefined ? undefined : toHeaderAction(r.action, `${path}.action`),
      };
      break;
    }
    case 'banner': {
      const tone = optString(r.tone, `${path}.tone`);
      if (tone !== undefined && tone !== 'info' && tone !== 'error') {
        fail(`${path}.tone`, `expected "info" or "error", got "${tone}"`);
      }
      base = {
        type,
        bind,
        text: optString(r.text, `${path}.text`),
        tone: tone as 'info' | 'error',
      };
      break;
    }
    case 'table':
      base = {
        type,
        bind,
        columns: needArray(r.columns, `${path}.columns`).map((c, i) =>
          toTableColumn(c, `${path}.columns[${i}]`),
        ),
        empty: optString(r.empty, `${path}.empty`),
        resizable: optBool(r.resizable, `${path}.resizable`),
      };
      break;
    case 'menuButton':
      return fail(
        `${path}.type`,
        'menuButton was unified into button — declare type "button" (items may come from the field or the bind)',
      );
    default:
      return fail(`${path}.type`, 'unreachable');
  }
  return maxHeight === undefined ? base : { ...base, maxHeight };
}

function toTreeNode(v: unknown, path: string): TreeNode {
  const r = needRecord(v, path);
  const check = optString(r.check, `${path}.check`);
  if (check !== undefined && !(TREE_CHECKS as readonly string[]).includes(check)) {
    fail(`${path}.check`, `expected "on", "mid" or "off", got "${check}"`);
  }
  return {
    id: needId(r.id, `${path}.id`),
    label: needString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    badge: optString(r.badge, `${path}.badge`),
    title: optString(r.title, `${path}.title`),
    check: check as TreeNode['check'],
    action: optString(r.action, `${path}.action`),
    children:
      r.children === undefined
        ? undefined
        : needArray(r.children, `${path}.children`).map((c, i) => toTreeNode(c, `${path}.children[${i}]`)),
  };
}

function toKeyValueItem(v: unknown, path: string): KeyValueItem {
  const r = needRecord(v, path);
  return {
    key: needString(r.key, `${path}.key`),
    value: r.value === undefined ? undefined : needString(r.value, `${path}.value`),
    pill: optBool(r.pill, `${path}.pill`),
    tone: optString(r.tone, `${path}.tone`),
    header: optBool(r.header, `${path}.header`),
    indent: optInt(r.indent, `${path}.indent`),
    title: optString(r.title, `${path}.title`),
  };
}

function toUtility(v: unknown, path: string): PanelUtility {
  const r = needRecord(v, path);
  return {
    id: needId(r.id, `${path}.id`),
    icon: toIcon(r.icon, `${path}.icon`) ?? fail(`${path}.icon`, 'utility requires an icon'),
    label: optString(r.label, `${path}.label`),
    tooltip: optString(r.tooltip, `${path}.tooltip`),
    closeMobilePanel:
      r.closeMobilePanel === undefined
        ? undefined
        : r.closeMobilePanel === true || fail(`${path}.closeMobilePanel`, 'expected true'),
  };
}

function toH3(v: unknown, path: string): PanelH3 {
  const r = needRecord(v, path);
  const heading = r.heading === undefined ? 3 : r.heading;
  if (heading !== 3) {
    fail(`${path}.heading`, `a section nested in an h2 must declare heading 3, got "${heading}"`);
  }
  if (r.height !== undefined) {
    fail(`${path}.height`, 'h3 sections are flat: "height" is not allowed');
  }
  const components = needArray(r.components, `${path}.components`).map((c, i) => {
    if (isRecord(c) && c.type === undefined) {
      fail(
        `${path}.components[${i}]`,
        'h3 sections cannot nest sections — layouts have exactly three levels',
      );
    }
    return toComponent(c, `${path}.components[${i}]`);
  });
  if (components.length === 0) {
    fail(`${path}.components`, 'a section needs at least one component — empty sections are illegal');
  }
  return {
    id: needId(r.id, `${path}.id`),
    title: needString(r.title, `${path}.title`),
    heading: 3,
    components,
  };
}

function toH2(v: unknown, path: string): PanelH2 {
  const r = needRecord(v, path);
  const height = optString(r.height, `${path}.height`) ?? 'fixed';
  if (height !== 'fixed' && height !== 'variable') {
    fail(`${path}.height`, `expected "fixed" or "variable", got "${height}"`);
  }
  const heading = r.heading === undefined ? 2 : r.heading;
  if (heading !== 2) {
    fail(
      `${path}.heading`,
      `h1 groups own h2 sections only — heading ${heading} here is a level jump; nest h3 sections inside an h2's components`,
    );
  }
  const components = needArray(r.components, `${path}.components`).map((c, i) => {
    if (isRecord(c) && c.type === undefined) {
      return toH3(c, `${path}.components[${i}]`);
    }
    return toComponent(c, `${path}.components[${i}]`);
  });
  if (components.length === 0) {
    fail(`${path}.components`, 'a section needs at least one component — empty sections are illegal');
  }
  return {
    id: needId(r.id, `${path}.id`),
    title: needString(r.title, `${path}.title`),
    heading: 2,
    isHeightVariable: height === 'variable',
    minHeight:
      r.minHeight === undefined
        ? undefined
        : typeof r.minHeight === 'number'
          ? r.minHeight
          : fail(`${path}.minHeight`, 'expected a number'),
    bind: optString(r.bind, `${path}.bind`),
    utilities:
      r.utilities === undefined
        ? undefined
        : needArray(r.utilities, `${path}.utilities`).map((u, i) => toUtility(u, `${path}.utilities[${i}]`)),
    components,
  };
}

function toH1(v: unknown, path: string): PanelH1 {
  const r = needRecord(v, path);
  if (r.heading !== undefined && r.heading !== 1) {
    fail(
      `${path}.heading`,
      'h1 groups own h2 sections only — nothing but h2 sections may be added to an h1 group',
    );
  }
  if (r.components !== undefined) {
    fail(`${path}.components`, 'h1 groups own h2 sections only — components must live inside an h2 section');
  }
  const h2 = needArray(r.h2, `${path}.h2`).map((s, i) => toH2(s, `${path}.h2[${i}]`));
  if (h2.length === 0) {
    fail(`${path}.h2`, 'an h1 group needs at least one h2 section');
  }
  return {
    id: needId(r.id, `${path}.id`),
    title: needString(r.title, `${path}.title`),
    h2,
  };
}

function toPanelDef(v: unknown, path: string): PanelDef {
  const r = needRecord(v, path);
  const h1 = needArray(r.h1, `${path}.h1`).map((g, i) => toH1(g, `${path}.h1[${i}]`));
  if (h1.length === 0) {
    fail(`${path}.h1`, 'a panel needs at least one h1 group');
  }
  return {
    title: needString(r.title, `${path}.title`),
    h1,
  };
}

function toMenuNode(v: unknown, path: string): MenuNodeDef {
  const r = needRecord(v, path);
  if (r.separator === true) return { separator: true };
  return {
    id: optString(r.id, `${path}.id`),
    label: needString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    accelerator: optString(r.accelerator, `${path}.accelerator`),
    action: optString(r.action, `${path}.action`),
    items:
      r.items === undefined
        ? undefined
        : needArray(r.items, `${path}.items`).map((s, i) => toMenuNode(s, `${path}.items[${i}]`)),
  };
}

function toDockerApp(v: unknown, path: string): DockerAppDef {
  const r = needRecord(v, path);
  return {
    id: needId(r.id, `${path}.id`),
    displayName: needString(r.displayName, `${path}.displayName`),
    icon: toIcon(r.icon, `${path}.icon`) ?? fail(`${path}.icon`, 'docker app requires an icon'),
    badge: optString(r.badge, `${path}.badge`),
    panel: toPanelDef(r.panel, `${path}.panel`),
  };
}

function toDockerEntry(v: unknown, path: string): { app: DockerAppDef; builtin?: string } {
  const r = needRecord(v, path);
  if (r.builtin === undefined) return { app: toDockerApp(v, path) };
  if (Object.keys(r).length !== 1) {
    fail(`${path}.builtin`, 'a builtin entry is exactly { "builtin": "<name>" } — no other keys');
  }
  const name = needString(r.builtin, `${path}.builtin`);
  const catalog = builtinsJson as Record<string, unknown>;
  if (!(name in catalog)) {
    fail(`${path}.builtin`, `unknown builtin "${name}" (available: ${Object.keys(catalog).join(', ')})`);
  }
  return { app: toDockerApp(catalog[name], `${path}.builtin(${name})`), builtin: name };
}

function toStatusItem(v: unknown, path: string): StatusItemDef {
  const r = needRecord(v, path);
  const component = optString(r.component, `${path}.component`);
  return {
    id: optString(r.id, `${path}.id`),
    label: component
      ? r.label === undefined
        ? ''
        : needString(r.label, `${path}.label`)
      : needString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    component,
    bind: optString(r.bind, `${path}.bind`),
    props: r.props === undefined ? undefined : needRecord(r.props, `${path}.props`),
  };
}

function toWorkspaceTab(v: unknown, path: string): WorkspaceTabDef {
  const r = needRecord(v, path);
  return {
    id: needId(r.id, `${path}.id`),
    label: needString(r.label, `${path}.label`),
    icon: toIcon(r.icon, `${path}.icon`),
    closeable: r.closeable === undefined ? undefined : r.closeable === true,
    content: optString(r.content, `${path}.content`),
    props: r.props === undefined ? undefined : needRecord(r.props, `${path}.props`),
  };
}

function optIntUsedByWorkspace(v: unknown, path: string): number | undefined {
  return optInt(v, path);
}

function toBuiltinFlags(v: unknown, path: string): Record<string, boolean> {
  const rec = needRecord(v, path);
  const catalog = builtinsJson as Record<string, unknown>;
  const out: Record<string, boolean> = {};
  for (const key of Object.keys(rec)) {
    if (!(key in catalog)) {
      fail(`${path}.${key}`, `unknown builtin "${key}" (available: ${Object.keys(catalog).join(', ')})`);
    }
    out[key] =
      optBool(rec[key] ?? true, `${path}.${key}`) ?? fail(`${path}.${key}`, 'expected true or false');
  }
  return out;
}

export function loadLayout(json: unknown = frameworkJson, label = 'framework.layout.json'): LayoutDefinition {
  sourceLabel = label;
  const root = needRecord(json, '<root>');

  const builtinFlags = root.builtins === undefined ? {} : toBuiltinFlags(root.builtins, '<root>.builtins');
  const menu = needArray(root.menu ?? [], '<root>.menu').map((m, i) => toMenuNode(m, `<root>.menu[${i}]`));
  const docker: DockerAppDef[] = [];
  const placedBuiltins = new Set<string>();
  needArray(root.docker ?? [], '<root>.docker').forEach((d, i) => {
    const { app, builtin } = toDockerEntry(d, `<root>.docker[${i}]`);
    if (builtin) placedBuiltins.add(builtin);
    docker.push(app);
  });
  const catalog = builtinsJson as Record<string, unknown>;
  for (const name of Object.keys(catalog)) {
    if (!placedBuiltins.has(name) && builtinFlags[name] !== false) {
      docker.push(toDockerApp(catalog[name], `<root>.docker[builtin:${name}]`));
    }
  }
  if (docker.length === 0) fail('<root>.docker', 'at least one docker item is required');

  return {
    framework: {
      title: needString(
        needRecord(root.framework ?? {}, '<root>.framework').title ?? 'Studio Framework',
        '<root>.framework.title',
      ),
    },
    menu,
    docker,
    rightPanels: (() => {
      const src = root.rightPanels;
      if (src === undefined || src === null) return {};
      const rec = needRecord(src, '<root>.rightPanels');
      const out: Record<string, PanelDef> = {};
      for (const key of Object.keys(rec)) {
        out[key] = toPanelDef(rec[key], `<root>.rightPanels[${key}]`);
      }
      return out;
    })(),
    workspace: (() => {
      const ws = needRecord(root.workspace ?? {}, '<root>.workspace');
      return {
        tabs: needArray(ws.tabs ?? [], '<root>.workspace.tabs').map((t, i) =>
          toWorkspaceTab(t, `<root>.workspace.tabs[${i}]`),
        ),
        minTileWidth: optIntUsedByWorkspace(ws.minTileWidth, '<root>.workspace.minTileWidth') ?? 160,
        minTileHeight: optIntUsedByWorkspace(ws.minTileHeight, '<root>.workspace.minTileHeight') ?? 100,
        emptyContent: optString(ws.emptyContent, '<root>.workspace.emptyContent'),
      };
    })(),
    status: (() => {
      const st = needRecord(root.status ?? {}, '<root>.status');
      return {
        left: needArray(st.left ?? [], '<root>.status.left').map((s, i) =>
          toStatusItem(s, `<root>.status.left[${i}]`),
        ),
        right: needArray(st.right ?? [], '<root>.status.right').map((s, i) =>
          toStatusItem(s, `<root>.status.right[${i}]`),
        ),
      };
    })(),
  };
}

export const layout: LayoutDefinition = loadLayout();
