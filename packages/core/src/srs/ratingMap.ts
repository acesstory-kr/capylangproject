import type { Rating } from './types';

/** 2.3 PAT: 결과 -> 4버튼. SRS 로그에는 이 평가만 저장한다(문항 결과는 별도 저장). */
export type PatternResult =
  | { kind: 'error-tagged' } // 오답, 오류 태그
  | { kind: 'hinted-correct' } // 힌트 사용 후 정답
  | { kind: 'pattern-not-used' }
  | { kind: 'correct'; userChoice: 'good' | 'easy' }
  | { kind: 'self'; level: 'wrong' | 'unsure' | 'right'; userChoice?: 'good' | 'easy' };

export function mapPatternResult(r: PatternResult): Rating {
  switch (r.kind) {
    case 'error-tagged':
      return 'again';
    case 'hinted-correct':
    case 'pattern-not-used':
      return 'hard';
    case 'correct':
      return r.userChoice;
    case 'self':
      return r.level === 'wrong'
        ? 'again'
        : r.level === 'unsure'
          ? 'hard'
          : (r.userChoice ?? 'good');
  }
}

export interface ListeningResult {
  /** 문항 수(0이면 자기 평가만) */
  questions: number;
  wrong: number;
  /** 자기 평가 점수: <=1 다시, 2 어려움, >=3 기억함 이상 (문서 2.3) */
  selfRating: number;
  /** 전부 정답이고 자기 평가 >= 3일 때만 사용자가 고르는 값 */
  userChoice?: 'good' | 'easy';
}

/** 2.3 LSEG: 위에서부터 먼저 맞는 것 */
export function mapListeningResult(r: ListeningResult): Rating {
  if (r.questions <= 0) return r.selfRating >= 3 ? 'good' : r.selfRating === 2 ? 'hard' : 'again';
  if (r.wrong > r.questions / 2 || r.selfRating <= 1) return 'again';
  if (r.wrong >= 1 || r.selfRating === 2) return 'hard';
  return r.userChoice ?? 'good';
}
