// 공개 회차 데이터 진입점: content/public/meetup/epNN.json (내보내기 스크립트가 만든다). 화면에 들어올 때 불러온다.
import type { MeetupEpisode } from '@capylang/core';

const files = import.meta.glob<MeetupEpisode>('@public/meetup/ep[0-9][0-9].json', {
  import: 'default',
});

/** 화 번호 순으로 모두 불러온다 */
export async function loadMeetupEpisodes(): Promise<MeetupEpisode[]> {
  const loaded = await Promise.all(Object.values(files).map((f) => f()));
  return loaded.filter((e) => e.version === 1).sort((a, b) => a.episode - b.episode);
}
