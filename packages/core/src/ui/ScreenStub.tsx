import type { ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import type { BrandMarkVariant } from './BrandMark';

export interface ScreenStubProps {
  variant: BrandMarkVariant;
  title: string;
  /** SCREEN_MAP 경로 표기(예: /learn/:seriesId/:segmentId?) */
  route: string;
  /** 경로 파라미터 등 현재 URL 상태 표시 */
  params?: Record<string, string | null | undefined>;
  note?: ReactNode;
  children?: ReactNode;
}

/** T1-04 빈 화면 골격: 머리글(로고 자리 + 제목) + 경로/상태 표시. 실제 내용은 이후 작업이 채운다. */
export function ScreenStub({ variant, title, route, params, note, children }: ScreenStubProps) {
  const entries = Object.entries(params ?? {});
  return (
    <section className="cl-screen" data-screen={route}>
      <header className="cl-screen__header">
        <BrandMark variant={variant} />
        <h1>{title}</h1>
      </header>
      <p className="cl-screen__note">{note ?? '준비 중인 화면입니다.'}</p>
      <dl className="cl-screen__params">
        <dt>경로</dt>
        <dd>
          <code>{route}</code>
        </dd>
        {entries.map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt>{k}</dt>
            <dd>{v ?? '(없음)'}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}
