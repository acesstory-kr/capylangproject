import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// HSK 데이터의 _meta(검수 메모·출처 점검 기록)는 화면이 읽지 않는다. 배포 번들에 싣지 않는다.
const stripHskMeta = (): Plugin => ({
  name: 'strip-hsk-meta',
  enforce: 'pre',
  transform(code, id) {
    if (!/hsk4_sample\.json$/.test(id.split('?')[0]!)) return null;
    const data = JSON.parse(code) as Record<string, unknown>;
    delete data._meta;
    return JSON.stringify(data);
  },
});

// HSK 5급 단어장 음성(D-075): 3천 개가 넘어 모듈로 묶지 않고 /audio/<sha1>.m.mp3 로 그대로 둔다.
// 단어장 자료(words.json)가 sha1 을 갖고 있어 화면이 주소를 만든다. 개발 서버는 폴더에서 바로 내준다.
const HSK5_AUDIO = fileURLToPath(new URL('../../content/public/audio/hsk5', import.meta.url));
const hsk5Audio = (): Plugin => {
  let ssr = false;
  const files = () =>
    fs.existsSync(HSK5_AUDIO)
      ? fs.readdirSync(HSK5_AUDIO).filter((f) => /^[0-9a-f]{40}\.m\.mp3$/.test(f))
      : [];
  return {
    name: 'hsk5-audio',
    configResolved(c) {
      ssr = !!c.build.ssr;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/audio\/([0-9a-f]{40}\.m\.mp3)$/.exec(req.url ?? '');
        const f = m && path.join(HSK5_AUDIO, m[1]!);
        if (!f || !fs.existsSync(f)) return next();
        res.setHeader('Content-Type', 'audio/mpeg');
        fs.createReadStream(f).pipe(res);
      });
    },
    generateBundle(_, bundle) {
      if (ssr) return;
      for (const f of files()) {
        const fileName = `audio/${f}`;
        // 모임 음성과 글이 같으면 이미 같은 파일이 있다
        if (bundle[fileName]) continue;
        this.emitFile({
          type: 'asset',
          fileName,
          source: fs.readFileSync(path.join(HSK5_AUDIO, f)),
        });
      }
    },
  };
};

// 공개 데이터(자체 제작 내용)만 읽는다: `@public` -> content/public (D-063). 비공개 폴더 별칭은 없다.
export default defineConfig({
  plugins: [react(), stripHskMeta(), hsk5Audio()],
  resolve: {
    alias: { '@public': fileURLToPath(new URL('../../content/public', import.meta.url)) },
  },
  server: { host: 'localhost', port: 5173, strictPort: true },
  build: {
    sourcemap: false,
    // 음성 파일은 base64로 끼워 넣지 않고, 이름(해시 sha1.m|f.mp3)을 그대로 둔다(유출 검사의 허용 목록과 대조)
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        assetFileNames: (info) =>
          (info.names[0] ?? '').endsWith('.mp3')
            ? 'audio/[name][extname]'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
});
