import { useMeetup } from '../data/context';
import { EpisodeList } from '../components/EpisodeList';

/** /drama: 드라마 회차 고르기(드라마 제목은 쓰지 않는다, D-063) */
export function DramaPage() {
  const data = useMeetup();
  return (
    <div className="cap-stack">
      <header>
        <h1 className="cap-h1">드라마로 배우기</h1>
        <p className="cap-msg">
          한 화를 2~3회차로 나눠 영상을 보고, 단어·짝꿍 단어·롤플레잉·말문 열기로 연습해요.
        </p>
      </header>
      {data.status === 'ready' ? (
        <EpisodeList episodes={data.episodes} />
      ) : data.status === 'error' ? (
        <p className="cap-msg cap-msg--error" role="alert">
          {data.message}
        </p>
      ) : (
        <p className="cap-msg" role="status">
          회차 자료를 불러오는 중이에요
        </p>
      )}
    </div>
  );
}
