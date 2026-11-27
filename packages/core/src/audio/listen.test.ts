import { describe, expect, it, vi } from 'vitest';
import { playRepeated, repeatCount, toggleRepeat, toggleSlow } from './listen';

describe('labVoice', () => {
  it('지정한 횟수만큼 반복하고 사이에 쉰다', async () => {
    const playOnce = vi.fn(async () => true);
    const wait = vi.fn(async () => {});
    const n = await playRepeated({ total: 3, isCurrent: () => true, playOnce, wait });
    expect(n).toBe(3);
    expect(playOnce).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);
  });
  it('멈추면(isCurrent false) 남은 반복을 하지 않는다', async () => {
    let cur = true;
    const playOnce = vi.fn(async () => {
      cur = false; // 첫 재생 중에 사용자가 멈춤
      return true;
    });
    const n = await playRepeated({
      total: 5,
      isCurrent: () => cur,
      playOnce,
      wait: async () => {},
    });
    expect(playOnce).toHaveBeenCalledTimes(1);
    expect(n).toBe(0);
  });
  it('재생 실패면 반복을 멈춘다. 계속(∞)은 멈출 때까지', async () => {
    const fail = vi.fn(async () => false);
    expect(
      await playRepeated({ total: 3, isCurrent: () => true, playOnce: fail, wait: async () => {} }),
    ).toBe(0);
    let k = 0;
    const n = await playRepeated({
      total: repeatCount('infinite'),
      isCurrent: () => k < 7,
      playOnce: async () => {
        k++;
        return true;
      },
      wait: async () => {},
    });
    expect(k).toBe(7); // 멈출 때까지 계속
    expect(n).toBeGreaterThanOrEqual(6);
  });
  it('R/S 전환', () => {
    expect(toggleRepeat(1, 1)).toBe(3);
    expect(toggleRepeat(1, 5)).toBe(5);
    expect(toggleRepeat(5, 5)).toBe(1);
    expect(toggleSlow(1)).toBe(0.75);
    expect(toggleSlow(0.6)).toBe(1);
  });
});
