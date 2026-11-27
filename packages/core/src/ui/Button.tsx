import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

/** 한 화면에 primary는 1개만 쓴다(DESIGN_SYSTEM 8절). 기본 type은 "button"(폼 오제출 방지). */
export function Button({ variant = 'primary', className, type = 'button', ...rest }: ButtonProps) {
  const cls = ['cl-button', `cl-button--${variant}`, className].filter(Boolean).join(' ');
  return <button type={type} className={cls} {...rest} />;
}
