// @vitest-environment jsdom
import type { VoiceId } from '@capylang/core';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  REPORT_KEY,
  REPORT_MAX,
  addReport,
  clearReports,
  formatReports,
  getReports,
  parseReports,
  reportVoice,
  type VoiceReport,
} from './voiceReports';

const r = (text: string, gender: VoiceId = 'm', path = '/ep/1/1'): VoiceReport => ({
  text,
  gender,
  path,
});

beforeEach(() => localStorage.clear());

describe('voiceReports', () => {
  it('같은 문장·목소리는 중복 없이, 새 것은 맨 앞에', () => {
    const a = addReport([], r('你好'));
    expect(a.added).toBe(true);
    const b = addReport(a.list, r('你好'));
    expect(b.added).toBe(false);
    expect(b.list).toHaveLength(1);
    const c = addReport(b.list, r('你好', 'f'));
    expect(c.added).toBe(true);
    expect(c.list[0]).toEqual(r('你好', 'f'));
  });

  it('50개를 넘으면 오래된 것부터 버린다', () => {
    let list: VoiceReport[] = [];
    for (let i = 0; i < REPORT_MAX + 5; i++) list = addReport(list, r(`문장${i}`)).list;
    expect(list).toHaveLength(REPORT_MAX);
    expect(list[0]!.text).toBe(`문장${REPORT_MAX + 4}`);
    expect(list.some((x) => x.text === '문장0')).toBe(false);
  });

  it('복사 글: 한 줄에 하나', () => {
    expect(formatReports([r('你好', 'f', '/hsk?step=learn'), r('谢谢')])).toBe(
      '你好 · 여자 1 · /hsk?step=learn\n谢谢 · 남자 1 · /ep/1/1',
    );
  });

  it('저장소에 쓰고 읽고 비운다, 깨진 값은 빈 목록', () => {
    expect(reportVoice(r('你好'))).toBe(true);
    expect(reportVoice(r('你好'))).toBe(false);
    expect(getReports()).toEqual([r('你好')]);
    expect(JSON.parse(localStorage.getItem(REPORT_KEY) ?? '[]')).toHaveLength(1);
    clearReports();
    expect(getReports()).toEqual([]);
    expect(parseReports('{oops')).toEqual([]);
    expect(parseReports('[{"text":1}]')).toEqual([]);
  });
});
