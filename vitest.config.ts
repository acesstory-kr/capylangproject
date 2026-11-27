import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 단순 공용 설정. 컴포넌트 테스트는 파일 맨 위 `// @vitest-environment jsdom` 으로 jsdom을 켠다.
export default defineConfig({
  // 카피랑 화면이 공개 자료를 읽는 별칭(apps/capylang/vite.config.ts 와 같다). 비공개 폴더 별칭은 두지 않는다
  resolve: {
    alias: { '@public': fileURLToPath(new URL('./content/public', import.meta.url)) },
  },
  test: {
    include: [
      'packages/*/src/**/*.test.{ts,tsx}',
      'apps/*/src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
    ],
    environment: 'node',
    testTimeout: 30000,
  },
});
