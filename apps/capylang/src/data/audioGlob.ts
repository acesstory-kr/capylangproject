// 공개 음성 찾기: content/public/audio/<meetup|hsk>/<sha1>.<m|f>.mp3 + index.json (연구실과 같은 이름 규칙).
// 파일이 없으면 화면이 브라우저 음성으로 대신 읽는다.
import { buildSentenceAudio, setSentenceAudio } from '@capylang/core';

const index = import.meta.glob('@public/audio/{meetup,hsk}/index.json', {
  eager: true,
  import: 'default',
});
const mp3 = import.meta.glob('@public/audio/{meetup,hsk}/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});
// 두 폴더의 index.json 을 하나로 합친다(해시가 글 내용에서 나오므로 겹쳐도 같은 값)
const merged = Object.assign({}, ...Object.values(index));
setSentenceAudio(buildSentenceAudio(merged, mp3));
