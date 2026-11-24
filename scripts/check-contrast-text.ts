import { contrastText } from '../src/utils/color.ts';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function report(name: string, ok: boolean, extra = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(`✗ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const DARK = '#1a1a1a';
const LIGHT = '#ffffff';

report('white swatch picks dark text', contrastText('#ffffff') === DARK);
report('near-white #e8e8e8 picks dark text', contrastText('#e8e8e8') === DARK);
report('amber preset picks dark text', contrastText('#e7c548') === DARK);
report('black swatch picks light text', contrastText('#000000') === LIGHT);
report('dark blue picks light text', contrastText('#1e3a8a') === LIGHT);
report('invalid color falls back to light text', contrastText('not-a-color') === LIGHT);
report(
  'grey #8a919c flips to dark under wcag (readable either way, dark wins)',
  contrastText('#8a919c') === DARK,
);
report('opaque red #ef5350 picks dark text', contrastText('#ef5350') === DARK, contrastText('#ef5350'));
report(
  'fully transparent color blends to the dark backdrop and picks light text',
  contrastText('#ffffff00') === LIGHT,
  contrastText('#ffffff00'),
);
report(
  'semi-transparent white over dark backdrop becomes mid-gray and picks dark text',
  contrastText('#ffffff80') === DARK,
  contrastText('#ffffff80'),
);
report(
  'custom backdrop shifts the pick for translucent colors',
  contrastText('#ffffff00', { r: 250, g: 250, b: 250 }) === DARK,
  contrastText('#ffffff00', { r: 250, g: 250, b: 250 }),
);

console.log(`contrast-text checks: ${passed} passed, ${failed} failed`);
for (const f of failures) console.error(f);
if (failed > 0) process.exit(1);
