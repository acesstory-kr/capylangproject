// 모임용 공개 데이터 모양(D-063). 내보내기 스크립트(scripts/public/export-public.ts)가 쓰고 카피랑 화면이 읽는다.
// 자체 제작 내용만 담는다: 드라마 대사·장면·인물 이름·드라마 제목은 필드 자체가 없다.
import type { LineAnalysis } from '../learn/types';

export interface MeetupSentence {
  zh: string;
  pinyin: string;
  ko: string;
}

export interface MeetupVocab {
  zh: string;
  pinyin: string;
  pos: string;
  ko: string;
}

export interface MeetupCollocation extends MeetupSentence {
  pattern: string;
  level?: string;
  example: MeetupSentence;
}

/** 패턴 한 개(pattern_catalog에서 general만) */
export interface MeetupPattern {
  id: string;
  form: string;
  name: string;
  meaning: string;
  explain: string;
}

/** 오늘의 패턴 카드 한 장: 패턴 + 자체 예문 */
export interface MeetupKeyPattern {
  patterns: MeetupPattern[];
  examples: MeetupSentence[];
}

/**
 * 드라마 핵심 문장 한 줄(D-064·D-065). 원문 한 줄(zh)만 드라마에서 오고, 뜻·분석·패턴 설명·예문은 우리가 쓴 글이다.
 * 인물 이름·장면 ID·줄 ID·작품명은 필드 자체가 없다.
 */
export interface MeetupQuote {
  /** 이 회차 안의 번호(1부터). 드라마 줄 ID가 아님 */
  no: number;
  zh: string;
  pinyin: string;
  /** 우리가 새로 쓴 뜻 */
  ko: string;
  /** 우리 쪽집게 분석(끊어 읽기·패턴 형광펜) */
  analysis?: LineAnalysis;
  /** 이 문장의 패턴(설명 포함) */
  patterns: MeetupPattern[];
  /** 같은 패턴의 자체 예문 */
  examples: MeetupSentence[];
  /** 공식 YouTube 재생 구간(초). 수동 확정 > 줄별 실측 > 직선식 */
  clip: { startSec: number; endSec: number };
}

export interface MeetupRole {
  id: string;
  name: string;
  desc: string;
}

export interface MeetupRoleplayLine extends MeetupSentence {
  role: string;
  analysis?: LineAnalysis;
  /** 이 줄이 연습하는 패턴 이름 */
  patterns?: string[];
}

export interface MeetupRoleplay {
  id: string;
  title: string;
  situation: string;
  roles: MeetupRole[];
  /** 대본 전체의 목표 패턴 이름 */
  patterns: string[];
  lines: MeetupRoleplayLine[];
}

export interface MeetupTalkTopic {
  id: string;
  q: MeetupSentence;
  answers: MeetupSentence[];
}

export interface MeetupTip extends MeetupSentence {
  when: string;
  reply?: MeetupSentence;
}

export interface MeetupCorner extends MeetupTip {
  kind: string;
  label: string;
}

export interface MeetupSession {
  /** 1~3 */
  no: number;
  /** 중립 제목: "1화 · 1회차" */
  title: string;
  /** YouTube 시청 범위(첫 대사 1초 전 ~ 회차 끝) */
  watch: { startSec: number; endSec: number };
  /** 넷플릭스로 볼 때 안내할 구간(시각만). 하이라이트 영상(여러 화를 줄인 것)은 없음 */
  netflix?: { startSec: number; endSec: number };
  vocab: MeetupVocab[];
  collocations: MeetupCollocation[];
  keyPatterns: MeetupKeyPattern[];
  /** A: 드라마 패턴 롤플레잉 */
  roleplaysA: MeetupRoleplay[];
  /** B: 응용 롤플레잉 */
  roleplayB: MeetupRoleplay;
  smalltalk: MeetupTalkTopic[];
  /** 드라마 핵심 문장(최대 10). SHOW_DRAMA_QUOTES 가 꺼져 있으면 필드 자체가 없다 */
  quotes?: MeetupQuote[];
  tips: MeetupTip[];
  corners: MeetupCorner[];
}

export interface MeetupEpisode {
  version: 1;
  /** 주소(/ep/N/…)와 파일 이름에 쓰는 번호. 하이라이트는 첫 화 번호(3·4화 = 3) */
  episode: number;
  /** 화면 표시 이름. 없으면 "N화". 예: "3·4화 하이라이트"(D-072) */
  label?: string;
  /** 공식 하이라이트 영상(여러 화를 줄인 편집본)이면 true */
  highlight?: true;
  /** 공식 YouTube 영상 ID */
  videoId: string;
  sessions: MeetupSession[];
}

/** 음성 색인: sha1(정규화한 글) -> { text, m?, f? } (연구실과 같은 이름 규칙) */
export type MeetupAudioIndex = Record<
  string,
  { text: string; m?: true; f?: true; m2?: true; f2?: true }
>;

/** 화 표시 이름: label 이 있으면 그것, 없으면 "N화" */
export const episodeLabel = (e: Pick<MeetupEpisode, 'episode' | 'label'>): string =>
  e.label ?? `${e.episode}화`;
