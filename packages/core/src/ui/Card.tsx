import type { HTMLAttributes } from 'react';

/** 테두리 1px + radius-lg. 면 색만으로 구분하지 않는다. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={['cl-card', className].filter(Boolean).join(' ')} {...rest} />;
}
