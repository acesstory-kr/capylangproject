import type { SegmentMetrics } from './types';

/** Q-3(잠정): 연구실 실측 후 확정. */
export const START_TARGET_SEC = 0.5;
export const START_ALLOWED_SEC = 1.0;
export const END_OVERSHOOT_ALLOWED_SEC = 0.5;

export type ToleranceGrade = 'target' | 'allowed' | 'fail' | 'unmeasured';

export interface ToleranceResult {
  start: ToleranceGrade;
  end: ToleranceGrade;
}

/** 시작: |오차| <= 0.5 목표, <= 1.0 허용, 초과 실패. 끝: 넘침 <= 0.5 허용(앞서 멈춤은 허용). */
export function gradeTolerance(m: SegmentMetrics): ToleranceResult {
  let start: ToleranceGrade = 'unmeasured';
  if (m.startErrorSec !== null) {
    const a = Math.abs(m.startErrorSec);
    start = a <= START_TARGET_SEC ? 'target' : a <= START_ALLOWED_SEC ? 'allowed' : 'fail';
  }
  let end: ToleranceGrade = 'unmeasured';
  if (m.endOvershootSec !== null) {
    end = m.endOvershootSec <= END_OVERSHOOT_ALLOWED_SEC ? 'allowed' : 'fail';
  }
  return { start, end };
}
