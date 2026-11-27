import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RecorderError,
  TTS_RATE_MAX,
  TTS_RATE_MIN,
  TtsError,
  chineseVoices,
  clampRate,
  createIndexedDbRecordingStore,
  createMemoryRecordingStore,
  createTts,
  createVoiceRecorder,
  pickChineseVoice,
  pickMimeType,
  voiceQuality,
  saveRecording,
  type Recording,
  type RecorderLike,
  type SynthLike,
  type UtteranceLike,
  type VoiceInfo,
} from './index';

afterEach(() => vi.useRealTimers());

const v = (voiceURI: string, lang: string, localService = true): VoiceInfo => ({
  voiceURI,
  name: voiceURI,
  lang,
  localService,
});

// ---------- TTS ----------
function fakeSynth(voices: VoiceInfo[]) {
  const spoken: UtteranceLike[] = [];
  let cancels = 0;
  const listeners = new Set<() => void>();
  let current = voices;
  const synth: SynthLike & { setVoices(x: VoiceInfo[]): void } = {
    getVoices: () => current,
    speak: (u) => {
      spoken.push(u);
    },
    cancel: () => {
      cancels++;
    },
    addEventListener: (_t, cb) => void listeners.add(cb),
    removeEventListener: (_t, cb) => void listeners.delete(cb),
    setVoices(x) {
      current = x;
      listeners.forEach((l) => l());
    },
  };
  const env = {
    synth,
    createUtterance: (text: string): UtteranceLike => ({
      text,
      lang: '',
      rate: 1,
      voice: null,
      onend: null,
      onerror: null,
    }),
    voicesWaitMs: 1000,
  };
  return { env, synth, spoken, cancels: () => cancels };
}

describe('TTS 음성 선택', () => {
  it('zh-CN 우선, 광둥어(zh-HK, yue)는 제외, 안드로이드식 zh_CN 도 인식', () => {
    const list = chineseVoices([
      v('ko', 'ko-KR'),
      v('hk', 'zh-HK'),
      v('yue', 'yue-Hant-HK'),
      v('tw', 'zh-TW'),
      v('android', 'zh_CN', false),
      v('cn-local', 'zh-CN', true),
    ]);
    expect(list.map((x) => x.voiceURI)).toEqual(['cn-local', 'android', 'tw']);
  });
  it('이름에 Premium/Enhanced/Siri/Neural 이 든 음성을 같은 언어 안에서 먼저, 언어 순위는 그대로', () => {
    const named = (
      voiceURI: string,
      name: string,
      lang: string,
      localService = true,
    ): VoiceInfo => ({
      voiceURI,
      name,
      lang,
      localService,
    });
    const list = chineseVoices([
      named('std', 'Tingting', 'zh-CN'),
      named('prem', 'Lili (Premium)', 'zh-CN'),
      named('siri', 'Siri Voice 1', 'zh-CN'),
      named('neural', 'Microsoft Xiaoxiao Online (Natural)', 'zh-CN', false),
      named('tw-prem', 'Meijia (Enhanced)', 'zh-TW'),
    ]);
    expect(list.map((x) => x.voiceURI)).toEqual(['prem', 'siri', 'neural', 'std', 'tw-prem']);
    expect(voiceQuality(named('x', 'Tingting', 'zh-CN'))).toBe('standard');
    expect(voiceQuality(named('x', 'Lili (Premium)', 'zh-CN'))).toBe('high');
    expect(pickChineseVoice(list)?.voiceURI).toBe('prem');
    expect(pickChineseVoice(list, 'std')?.voiceURI).toBe('std'); // 사용자가 고른 것이 우선
  });
  it('선호 음성이 중국어 후보면 그것을, 아니면 1순위', () => {
    const all = [v('a', 'zh-CN'), v('b', 'zh-CN'), v('k', 'ko-KR')];
    expect(pickChineseVoice(all, 'b')?.voiceURI).toBe('b');
    expect(pickChineseVoice(all, 'k')?.voiceURI).toBe('a');
    expect(pickChineseVoice([v('k', 'ko-KR')])).toBeNull();
  });
  it('속도는 0.5~1.5로 제한', () => {
    expect([clampRate(0.1), clampRate(3), clampRate(1.2), clampRate(NaN)]).toEqual([
      TTS_RATE_MIN,
      TTS_RATE_MAX,
      1.2,
      1,
    ]);
  });
});

describe('TTS 동작', () => {
  it('지원 안 되면 안내문', async () => {
    const tts = createTts(null);
    const s = await tts.support();
    expect(s.status).toBe('unsupported');
    await expect(tts.speak('你好')).rejects.toMatchObject({ kind: 'unsupported' });
  });
  it('중국어 음성이 없으면 no-voice 안내', async () => {
    const { env } = fakeSynth([v('k', 'ko-KR')]);
    const s = await createTts(env).support();
    expect(s.status).toBe('no-voice');
    expect(s.status === 'no-voice' && s.message).toContain('중국어 음성이 없어요');
  });
  it('음성 목록이 늦게 채워져도(voiceschanged) 기다렸다 고른다', async () => {
    const { env, synth } = fakeSynth([]);
    const p = createTts(env).support();
    synth.setVoices([v('cn', 'zh-CN')]);
    const s = await p;
    expect(s.status === 'ready' && s.voice.voiceURI).toBe('cn');
  });
  it('음성 목록이 끝내 비어 있으면 시간 초과 후 no-voice', async () => {
    vi.useFakeTimers();
    const { env } = fakeSynth([]);
    const p = createTts(env).support();
    await vi.advanceTimersByTimeAsync(1100);
    expect((await p).status).toBe('no-voice');
  });
  it('speak: 이전 발화를 취소하고 zh-CN, 속도, 음성을 지정하며 끝나면 resolve', async () => {
    const { env, spoken, cancels } = fakeSynth([v('cn', 'zh-CN')]);
    const tts = createTts(env);
    const p = tts.speak('你好', { rate: 0.75 });
    await vi.waitFor(() => expect(spoken).toHaveLength(1));
    expect(cancels()).toBe(1);
    expect(spoken[0]).toMatchObject({ text: '你好', lang: 'zh-CN', rate: 0.75 });
    spoken[0]!.onend!({});
    await expect(p).resolves.toBe('done');
  });
  it('취소는 오류가 아니라 cancelled, 그 외 오류는 TtsError', async () => {
    const { env, spoken } = fakeSynth([v('cn', 'zh-CN')]);
    const tts = createTts(env);
    const p1 = tts.speak('a');
    await vi.waitFor(() => expect(spoken).toHaveLength(1));
    spoken[0]!.onerror!({ error: 'interrupted' });
    await expect(p1).resolves.toBe('cancelled');
    const p2 = tts.speak('b');
    await vi.waitFor(() => expect(spoken).toHaveLength(2));
    spoken[1]!.onerror!({ error: 'synthesis-failed' });
    await expect(p2).rejects.toBeInstanceOf(TtsError);
  });
});

// ---------- 녹음 ----------
function fakeRecorderEnv(opts: { denyWith?: string; supported?: string[] } = {}) {
  const stopped: boolean[] = [];
  const track = { stop: () => stopped.push(true) };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  let clock = 1000;
  const recs: (RecorderLike & { feed(b: Blob): void })[] = [];
  const env = {
    getUserMedia: vi.fn(async () => {
      if (opts.denyWith) throw Object.assign(new Error('x'), { name: opts.denyWith });
      return stream;
    }),
    createRecorder: (_s: MediaStream, mime: string | undefined) => {
      const r: RecorderLike & { feed(b: Blob): void } = {
        state: 'inactive',
        mimeType: mime ?? '',
        ondataavailable: null,
        onstop: null,
        onerror: null,
        start() {
          r.state = 'recording';
        },
        stop() {
          r.state = 'inactive';
          r.onstop?.();
        },
        feed(b) {
          r.ondataavailable?.({ data: b });
        },
      };
      recs.push(r);
      return r;
    },
    isTypeSupported: (m: string) => (opts.supported ?? ['audio/webm;codecs=opus']).includes(m),
    now: () => clock,
    maxMs: 5000,
  };
  return { env, stopped, recs, tick: (ms: number) => (clock += ms) };
}

describe('녹음', () => {
  it('지원 형식 선택: 크롬은 webm/opus, 사파리는 mp4', () => {
    expect(pickMimeType((m) => m === 'audio/mp4')).toBe('audio/mp4');
    expect(pickMimeType(() => false)).toBeUndefined();
  });
  it('시작 -> 데이터 -> 정지: Blob, 형식, 길이를 돌려주고 마이크를 끈다', async () => {
    const { env, stopped, recs, tick } = fakeRecorderEnv();
    const rec = createVoiceRecorder(env);
    await rec.start();
    expect(rec.isRecording()).toBe(true);
    recs[0]!.feed(new Blob(['abc'], { type: 'audio/webm' }));
    tick(2500);
    const out = await rec.stop();
    expect(out.mimeType).toBe('audio/webm;codecs=opus');
    expect(out.durationMs).toBe(2500);
    expect(out.blob.size).toBe(3);
    expect(stopped).toEqual([true]);
    expect(rec.isRecording()).toBe(false);
  });
  it('권한 거부/장치 없음은 구분된 오류', async () => {
    await expect(
      createVoiceRecorder(fakeRecorderEnv({ denyWith: 'NotAllowedError' }).env).start(),
    ).rejects.toMatchObject({
      kind: 'permission-denied',
    });
    await expect(
      createVoiceRecorder(fakeRecorderEnv({ denyWith: 'NotFoundError' }).env).start(),
    ).rejects.toMatchObject({
      kind: 'no-device',
    });
  });
  it('지원 안 되는 브라우저', async () => {
    const rec = createVoiceRecorder(null);
    expect(rec.isSupported()).toBe(false);
    await expect(rec.start()).rejects.toBeInstanceOf(RecorderError);
  });
  it('최대 길이에 도달하면 자동 종료', async () => {
    vi.useFakeTimers();
    const { env, recs } = fakeRecorderEnv();
    const rec = createVoiceRecorder(env);
    await rec.start();
    recs[0]!.feed(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(5001);
    expect(recs[0]!.state).toBe('inactive');
    vi.useRealTimers();
  });
  it('회귀: 자동 종료돼도 녹음 결과를 잃지 않고, 알림 후 stop() 이 그 결과를 돌려준다', async () => {
    vi.useFakeTimers();
    try {
      const { env, recs, stopped, tick } = fakeRecorderEnv();
      const rec = createVoiceRecorder(env);
      const onAuto = vi.fn();
      rec.onAutoStop(onAuto);
      await rec.start();
      recs[0]!.feed(new Blob(['abcd'], { type: 'audio/webm' }));
      tick(5000);
      await vi.advanceTimersByTimeAsync(5001);
      expect(onAuto).toHaveBeenCalledTimes(1);
      expect(stopped).toEqual([true]); // 마이크는 꺼졌다
      const out = await rec.stop();
      expect(out.autoStopped).toBe(true);
      expect(out.blob.size).toBe(4);
      expect(out.durationMs).toBe(5000);
      // 결과는 한 번만 받는다
      await expect(rec.stop()).rejects.toMatchObject({ kind: 'failed' });
    } finally {
      vi.useRealTimers();
    }
  });
  it('자동 종료 결과가 남아 있어도 새 녹음을 시작하면 이전 결과는 버려진다', async () => {
    vi.useFakeTimers();
    try {
      const { env, recs } = fakeRecorderEnv();
      const rec = createVoiceRecorder(env);
      await rec.start();
      recs[0]!.feed(new Blob(['old']));
      await vi.advanceTimersByTimeAsync(5001);
      await rec.start();
      recs[1]!.feed(new Blob(['n']));
      const out = await rec.stop();
      expect(out.blob.size).toBe(1);
      expect(out.autoStopped).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it('cancel 은 결과를 버리고 마이크를 끈다', async () => {
    const { env, stopped } = fakeRecorderEnv();
    const rec = createVoiceRecorder(env);
    await rec.start();
    rec.cancel();
    expect(stopped).toEqual([true]);
    expect(rec.isRecording()).toBe(false);
  });
  it('녹음 중이 아닐 때 stop 은 오류', async () => {
    await expect(createVoiceRecorder(fakeRecorderEnv().env).stop()).rejects.toMatchObject({
      kind: 'failed',
    });
  });
});

// ---------- 저장소 ----------
const sample = (id: string, itemId: string, createdAt: string): Recording => ({
  id,
  itemId,
  createdAt,
  mimeType: 'audio/webm',
  durationMs: 1000,
  blob: new Blob(['x']),
});

describe('녹음 저장소 (메모리)', () => {
  it('저장·조회·항목별 최신순·삭제·전체 삭제', async () => {
    const s = createMemoryRecordingStore();
    await s.put(sample('1', 'A', '2026-11-18T01:00:00Z'));
    await s.put(sample('2', 'A', '2026-11-18T02:00:00Z'));
    await s.put(sample('3', 'B', '2026-11-18T03:00:00Z'));
    expect((await s.listByItem('A')).map((r) => r.id)).toEqual(['2', '1']);
    expect((await s.list()).map((r) => r.id)).toEqual(['3', '2', '1']);
    await s.delete('2');
    expect(await s.get('2')).toBeUndefined();
    await s.clear();
    expect(await s.list()).toEqual([]);
  });
  it('saveRecording 은 녹음 결과를 항목과 묶어 저장', async () => {
    const s = createMemoryRecordingStore();
    const rec = await saveRecording(
      s,
      { blob: new Blob(['z']), mimeType: 'audio/mp4', durationMs: 900, autoStopped: false },
      'U1-L3',
      {
        now: () => new Date('2026-11-18T00:00:00Z'),
        newId: () => 'id1',
      },
    );
    expect(await s.get('id1')).toEqual(rec);
    expect(rec).toMatchObject({
      itemId: 'U1-L3',
      mimeType: 'audio/mp4',
      createdAt: '2026-11-18T00:00:00.000Z',
    });
  });
});

/**
 * 아주 작은 IndexedDB 흉내. 실제 IndexedDB 가 아니므로 "래퍼 코드의 호출 순서와 오류 처리"만 확인한다.
 * 실제 브라우저 동작(Blob 저장, Safari, 용량)은 실기기 확인이 필요하다.
 */
function fakeIdb(opts: { failPut?: string } = {}): IDBFactory {
  const rows = new Map<string, Recording>();
  const mkReq = <T>(run: () => T, fail?: string): IDBRequest<T> => {
    const r = {} as IDBRequest<T> & { error: unknown };
    queueMicrotask(() => {
      if (fail) {
        (r as { error: unknown }).error = { name: fail };
        r.onerror?.({} as never);
        return;
      }
      (r as { result: T }).result = run();
      r.onsuccess?.({} as never);
    });
    return r;
  };
  const store = {
    put: (x: Recording) => mkReq(() => (rows.set(x.id, x), x.id), opts.failPut),
    get: (id: string) => mkReq(() => rows.get(id)),
    getAll: () => mkReq(() => [...rows.values()]),
    delete: (id: string) => mkReq(() => (rows.delete(id), undefined)),
    clear: () => mkReq(() => (rows.clear(), undefined)),
    index: () => ({
      getAll: (itemId: string) =>
        mkReq(() => [...rows.values()].filter((r) => r.itemId === itemId)),
    }),
    createIndex: () => undefined,
  };
  const db = {
    createObjectStore: () => store,
    transaction: () => {
      const tx = {
        objectStore: () => store,
        oncomplete: null as null | (() => void),
        onabort: null as null | (() => void),
        onerror: null as null | (() => void),
        error: null as unknown,
      };
      // 요청이 끝난 뒤 트랜잭션 완료
      setTimeout(() => tx.oncomplete?.(), 5);
      return tx;
    },
  };
  return {
    open: () => {
      const r = { result: db } as unknown as IDBOpenDBRequest;
      queueMicrotask(() => {
        r.onupgradeneeded?.({} as never);
        r.onsuccess?.({} as never);
      });
      return r;
    },
  } as unknown as IDBFactory;
}

describe('녹음 저장소 (IndexedDB 래퍼, 가짜 IDB)', () => {
  it('저장·조회·항목별 목록·삭제', async () => {
    const s = createIndexedDbRecordingStore(fakeIdb());
    await s.put(sample('1', 'A', '2026-11-18T01:00:00Z'));
    await s.put(sample('2', 'A', '2026-11-18T02:00:00Z'));
    expect((await s.get('1'))?.itemId).toBe('A');
    expect((await s.listByItem('A')).map((r) => r.id)).toEqual(['2', '1']);
    await s.delete('1');
    expect((await s.list()).map((r) => r.id)).toEqual(['2']);
  });
  it('용량 초과는 quota 오류로 알린다', async () => {
    const s = createIndexedDbRecordingStore(fakeIdb({ failPut: 'QuotaExceededError' }));
    await expect(s.put(sample('1', 'A', '2026-11-18T01:00:00Z'))).rejects.toMatchObject({
      kind: 'quota',
    });
  });
  it('IndexedDB 가 없으면 unavailable', async () => {
    const s = createIndexedDbRecordingStore(undefined);
    await expect(s.list()).rejects.toMatchObject({ kind: 'unavailable' });
  });
});
