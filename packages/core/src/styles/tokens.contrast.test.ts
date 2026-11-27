import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

/** 중괄호 짝을 세어 블록 본문을 꺼낸다. */
function blockAfter(selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`선택자를 찾을 수 없음: ${selector}`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error('중괄호 짝이 맞지 않음');
}

function vars(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--cl-[a-z0-9-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

const light = vars(blockAfter(':root {'));
const dark = vars(blockAfter(":root[data-theme='dark']"));
const system = vars(blockAfter(":root[data-theme='system']"));

type Pair = [fg: string, bg: string, min: number];
const c = (n: string) => `--cl-color-${n}`;
const g = (n: string) => `--cl-gram-${n}`;
const GRAM = ['peach', 'sage', 'sky', 'gold', 'teal', 'stone', 'mauve', 'rose', 'gray'];

// DESIGN_SYSTEM 1.3·1.4·1.6·1.7의 "사용하는 조합"만 검사한다. (금지 조합은 문서에 따라 제외)
const COMMON: Pair[] = [
  [c('text-primary'), c('bg-canvas'), 4.5],
  [c('text-primary'), c('surface'), 4.5],
  [c('text-primary'), c('surface-raised'), 4.5],
  [c('text-primary'), c('bg-subtle'), 4.5],
  [c('text-secondary'), c('bg-canvas'), 4.5],
  [c('text-secondary'), c('surface'), 4.5],
  [c('text-secondary'), c('surface-raised'), 4.5],
  [c('text-secondary'), c('bg-subtle'), 4.5],
  [c('text-muted'), c('bg-canvas'), 4.5],
  [c('text-muted'), c('surface'), 4.5],
  [c('text-on-brand'), c('brand'), 4.5],
  [c('text-on-brand'), c('brand-hover'), 4.5],
  [c('brand-strong'), c('bg-canvas'), 4.5],
  [c('brand-strong'), c('surface'), 4.5],
  [c('brand-strong'), c('bg-subtle'), 4.5],
  [c('text-primary'), c('highlight'), 4.5],
  [c('premium-fg'), c('premium-bg'), 4.5],
  [c('success-fg'), c('success-bg'), 4.5],
  [c('success-fg'), c('surface'), 4.5],
  [c('warning-fg'), c('warning-bg'), 4.5],
  [c('warning-fg'), c('surface'), 4.5],
  [c('error-fg'), c('error-bg'), 4.5],
  [c('error-fg'), c('surface'), 4.5],
  // 비글씨(경계·초점·진행 막대): 3:1
  [c('border-strong'), c('surface'), 3],
  [c('border-strong'), c('bg-canvas'), 3],
  [c('focus-ring'), c('bg-canvas'), 3],
  [c('focus-ring'), c('surface'), 3],
  [c('progress-fill'), c('progress-track'), 3],
  // 복습 평가 버튼
  ['--cl-rate-again-fg', '--cl-rate-again-bg', 4.5],
  ['--cl-rate-hard-fg', '--cl-rate-hard-bg', 4.5],
  ['--cl-rate-good-fg', '--cl-rate-good-bg', 4.5],
  ['--cl-rate-easy-fg', '--cl-rate-easy-bg', 4.5],
  // 문법 색 블록 9계열: 글씨는 항상 text-primary
  ...GRAM.map((n): Pair => [c('text-primary'), g(`${n}-bg`), 4.5]),
];

// 라이트 전용: 문서가 "경계 통과"로만 적은 조합과 서피스 구분 조합은 일반 기준으로 검사
const LIGHT_ONLY: Pair[] = [
  [c('text-muted'), c('bg-subtle'), 4.5],
  // 라이트에서 Sage·Peach 면 위 글씨는 text-primary 만 허용 (흰 글씨 금지)
  [c('text-primary'), c('accent-sage'), 4.5],
  [c('text-primary'), c('accent-peach'), 4.5],
];
// 다크 전용: border-strong 은 raised 위에서도 3:1
const DARK_ONLY: Pair[] = [
  // 다크에서 Sage·Peach 면 위 글씨는 어두운 잉크(text-on-brand)
  [c('text-on-brand'), c('accent-sage'), 4.5],
  [c('text-on-brand'), c('accent-peach'), 4.5],
  [c('border-strong'), c('surface-raised'), 3],
  [c('text-muted'), c('surface-raised'), 4.5],
  [c('brand-strong'), c('surface-raised'), 4.5],
];

function check(theme: string, vs: Record<string, string>, pairs: Pair[]) {
  describe(`대비 ${theme}`, () => {
    for (const [fg, bg, min] of pairs) {
      it(`${fg.replace('--cl-', '')} on ${bg.replace('--cl-', '')} >= ${min}`, () => {
        expect(vs[fg], `${fg} 정의 없음`).toBeDefined();
        expect(vs[bg], `${bg} 정의 없음`).toBeDefined();
        const r = contrastRatio(vs[fg]!, vs[bg]!);
        expect(r, `${vs[fg]} on ${vs[bg]} = ${r.toFixed(2)}`).toBeGreaterThanOrEqual(min);
      });
    }
  });
}

check('라이트', light, [...COMMON, ...LIGHT_ONLY]);
check('다크', dark, [...COMMON, ...DARK_ONLY]);

describe('토큰 구조', () => {
  it('라이트와 다크는 같은 색 토큰 이름을 가진다', () => {
    const colorKeys = (v: Record<string, string>) =>
      Object.keys(v)
        .filter((k) => /^--cl-(color|rate|gram|shadow)-/.test(k))
        .sort();
    expect(colorKeys(dark)).toEqual(colorKeys(light));
  });
  it('system 블록(prefers-color-scheme)은 다크 블록과 값이 같다', () => {
    expect(system).toEqual(dark);
  });
  it('문법 9계열이 모두 bg·bar 토큰을 가진다', () => {
    for (const n of GRAM) {
      expect(light[g(`${n}-bg`)]).toBeDefined();
      expect(light[g(`${n}-bar`)]).toBeDefined();
    }
  });
  it('토큰 접두어는 --cl- 하나뿐이다', () => {
    expect(css).not.toMatch(/--(?!cl-)[a-z]/);
  });
});
