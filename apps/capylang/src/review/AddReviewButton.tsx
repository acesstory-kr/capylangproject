import { blurOnPointer, srs } from '@capylang/core';
import { useHydrated } from '../lib/hydrated';
import {
  getMeetupSrs,
  isSaved,
  reviewItemId,
  toggleSaved,
  useReviewEpisode,
  type ReviewKind,
} from './meetupSrs';

/** [＋복습] 담기 버튼(G-1). 담으면 '✓ 복습', 다시 누르면 뺀다. 회차 화면(ReviewScope) 밖에서는 그리지 않는다 */
export function AddReviewButton({ kind, zh }: { kind: ReviewKind; zh: string }) {
  const ep = useReviewEpisode();
  const hydrated = useHydrated();
  const store = getMeetupSrs();
  const snap = srs.useSrsSnapshot(store);
  if (ep === null) return null;
  const id = reviewItemId(ep, kind, zh);
  const on = hydrated && isSaved(snap.cards.get(id));
  return (
    <button
      type="button"
      className="cap-chip cap-chip--review"
      aria-pressed={on}
      aria-label={on ? `${zh} 복습에서 빼기` : `${zh} 복습에 담기`}
      data-testid="add-review"
      onClick={(e) => {
        blurOnPointer(e);
        toggleSaved(store, id);
      }}
    >
      {on ? '✓ 복습' : '＋복습'}
    </button>
  );
}
