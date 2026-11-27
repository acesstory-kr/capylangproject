import {
  YT_STATE,
  type YTEvents,
  type YTNamespace,
  type YTPlayerLike,
  type YTPlayerOptions,
} from './types';

/** 테스트용 가짜 YT.Player. 시간은 advance()로만 흐른다. */
export class FakePlayer implements YTPlayerLike {
  time = 0;
  state: number = YT_STATE.CUED;
  rate = 1;
  rates = [0.5, 0.75, 1, 1.25, 1.5, 2];
  videoId: string;
  currentVideoId: string;
  /** true이면 playVideo()가 무시된다(브라우저가 자동 재생을 막는 상황) */
  blockPlay = false;
  /** seekTo가 실제로 착지하는 위치에 더하는 오차(초) */
  seekJitter = 0;
  /** seekTo 뒤 이 횟수만큼의 getCurrentTime은 seek 이전 위치를 돌려준다(실제 YouTube의 옛 위치 반환 재현) */
  staleAfterSeek = 0;
  private staleLeft = 0;
  private staleTime = 0;
  calls: string[] = [];
  events: YTEvents;
  destroyed = false;

  constructor(opts: YTPlayerOptions) {
    this.videoId = opts.videoId;
    this.currentVideoId = opts.videoId;
    this.events = opts.events ?? {};
  }

  ready(): void {
    this.state = YT_STATE.CUED;
    this.events.onReady?.({ target: this, data: null });
  }
  private setState(s: number): void {
    this.state = s;
    this.events.onStateChange?.({ target: this, data: s });
  }
  playVideo(): void {
    this.calls.push('play');
    if (this.blockPlay) {
      this.events.onAutoplayBlocked?.({ target: this, data: null });
      return;
    }
    this.setState(YT_STATE.PLAYING);
  }
  pauseVideo(): void {
    this.calls.push('pause');
    this.setState(YT_STATE.PAUSED);
  }
  seekTo(seconds: number): void {
    this.calls.push(`seek:${seconds}`);
    this.staleTime = this.time;
    this.staleLeft = this.staleAfterSeek;
    this.time = seconds + this.seekJitter;
  }
  getCurrentTime(): number {
    if (this.staleLeft > 0) {
      this.staleLeft--;
      return this.staleTime;
    }
    return this.time;
  }
  getPlayerState(): number {
    return this.state;
  }
  getDuration(): number {
    return 3000;
  }
  setPlaybackRate(r: number): void {
    this.calls.push(`rate:${r}`);
    this.rate = r;
    this.events.onPlaybackRateChange?.({ target: this, data: r });
  }
  getPlaybackRate(): number {
    return this.rate;
  }
  getAvailablePlaybackRates(): number[] {
    return this.rates;
  }
  getVideoData(): { video_id?: string } {
    return { video_id: this.currentVideoId };
  }
  destroy(): void {
    this.destroyed = true;
  }
  /** 재생 중일 때만 시간이 흐른다 */
  advance(ms: number): void {
    if (this.state === YT_STATE.PLAYING) this.time += (ms / 1000) * this.rate;
  }
  /** 사용자가 YouTube 진행바로 이동 */
  userSeek(seconds: number): void {
    this.time = seconds;
  }
  count(prefix: string): number {
    return this.calls.filter((c) => c === prefix || c.startsWith(`${prefix}:`)).length;
  }
}

export function createFakeYouTube(): { yt: YTNamespace; players: FakePlayer[] } {
  const players: FakePlayer[] = [];
  const yt = {
    Player: class {
      constructor(_el: HTMLElement | string, opts: YTPlayerOptions) {
        const p = new FakePlayer(opts);
        players.push(p);
        return p as unknown as object;
      }
    },
  } as unknown as YTNamespace;
  return { yt, players };
}
