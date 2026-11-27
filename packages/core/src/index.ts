export const BRAND = {
  nameKo: '카피바라 중국어 연구소',
  nameEn: 'CapyLang',
} as const;

export { Button } from './ui/Button';
export type { ButtonProps, ButtonVariant } from './ui/Button';
export { Card } from './ui/Card';
export { Tabs } from './ui/Tabs';
export type { TabItem, TabsProps } from './ui/Tabs';
export { Toggle } from './ui/Toggle';
export type { ToggleProps } from './ui/Toggle';
export { Badge, PremiumBadge } from './ui/Badge';
export type { BadgeProps, BadgeTone } from './ui/Badge';
export { ThemeToggle } from './ui/ThemeToggle';
export { BrandMark } from './ui/BrandMark';
export type { BrandMarkVariant } from './ui/BrandMark';
export { MARKS, markSvg } from './brand/marks';
export type { MarkName } from './brand/marks';
export { ScreenStub } from './ui/ScreenStub';
export type { ScreenStubProps } from './ui/ScreenStub';
export { applyTheme, readStoredTheme, useTheme, THEME_STORAGE_KEY } from './theme/theme';
export type { ThemeMode } from './theme/theme';

// 공통 엔진 (T2-02). SRS는 Card 등 이름이 UI와 겹쳐 네임스페이스로 내보낸다: import { srs } from '@capylang/core'
export * from './player';
export * from './speech';
export * as srs from './srs';

// 학습 화면 공용 조각(연구실·카피랑 함께 사용): 쪽집게 문장, 단축키, 음성 찾기·반복, 전체 듣기 버튼, 탭
export * from './learn/types';
export * from './learn/pick';
export { PickLine, PickSentence } from './learn/PickSentence';
export * from './learn/shortcuts';
export { Segmented } from './learn/Segmented';
export type { SegOption } from './learn/Segmented';
export { ListenAllButton, LineRepeatButton } from './learn/ListenAll';
export { PlayIcon, StopIcon, RepeatIcon } from './learn/icons';
export { blurOnPointer } from './learn/blurOnPointer';
export * from './audio/listen';
export * from './audio/lineAudio';
export * from './audio/voices';
export * from './audio/sentenceAudio';
export * from './audio/useSentenceVoice';
export type * from './meetup/types';
export { episodeLabel } from './meetup/types';
export type * from './meetup/hskTypes';
export * from './meetup/hsk5';
