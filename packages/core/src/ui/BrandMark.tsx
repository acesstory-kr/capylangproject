import { MARKS, type MarkName } from '../brand/marks';

export type BrandMarkVariant = 'home' | 'pattern' | 'roleplay' | 'listening' | 'review' | 'rest';

/** 화면별 로고 배분 (D-029). 홈·휴식 = 언어별 시그니처(중국어 = 만두 찜기). */
const VARIANT_TO_MARK: Record<BrandMarkVariant, MarkName> = {
  home: 'signatureZh',
  pattern: 'pattern',
  roleplay: 'roleplay',
  listening: 'listening',
  review: 'review',
  rest: 'signatureZh',
};

/**
 * 화면 머리글의 로고. 장식이므로 화면 낭독기에서는 숨긴다(화면 이름은 옆 글자가 전달).
 * SVG 내용은 고정 상수(brand/marks.ts)뿐이라 innerHTML 사용이 안전하다.
 */
export function BrandMark({ variant, size = 40 }: { variant: BrandMarkVariant; size?: number }) {
  return (
    <svg
      className="cl-brandmark"
      data-variant={variant}
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      dangerouslySetInnerHTML={{ __html: MARKS[VARIANT_TO_MARK[variant]] }}
    />
  );
}
