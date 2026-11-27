// 카피랑 사전 렌더링(빌드 후처리): dist/index.html(클라이언트 빌드 껍데기)을 틀로 삼아
// 공개 경로마다 진짜 내용이 든 HTML 을 dist/<경로>/index.html 로 쓴다. sitemap.xml·robots.txt·404.html 도 만든다.
//   순서: vite build -> vite build --ssr (서버 번들) -> 이 스크립트  (apps/capylang 의 npm run build)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from './lib/cli.ts';

// Node 25+ 는 실험적 localStorage 전역을 달고 있어 접근만 해도 경고가 난다. 서버에는 저장소가 없는 것이 맞으므로 치워 둔다
// (정의만 바꾸고 읽지 않는다). 화면 코드는 typeof localStorage 로 없음을 판단한다.
Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true });

const APP = path.join(REPO_ROOT, 'apps/capylang');
const DIST = path.join(APP, 'dist');
const SSR_ENTRY = path.join(APP, 'node_modules/.capylang-ssr/entry-server.js');

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Page {
  path: string;
  title: string;
  description: string;
  canonical: string;
  html: string;
  noindex?: boolean;
}

function fill(template: string, p: { title: string; description: string; canonical?: string; noindex?: boolean; html: string }) {
  const head = [
    p.canonical ? `<link rel="canonical" href="${esc(p.canonical)}" />` : '',
    p.noindex ? '<meta name="robots" content="noindex" />' : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    p.canonical ? `<meta property="og:url" content="${esc(p.canonical)}" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');
  const out = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(p.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(p.description)}" />`)
    .replace('</head>', () => `  ${head}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${p.html}</div>`);
  if (p.html && out === template) throw new Error('index.html 틀에서 <div id="root"> 를 찾지 못했어요');
  return out;
}

async function main(): Promise<void> {
  const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  if (!template.includes('<div id="root"></div>'))
    throw new Error('dist/index.html 이 이미 미리 그려진 상태예요. 클라이언트 빌드부터 다시 하세요.');
  const mod = (await import(pathToFileURL(SSR_ENTRY).href)) as {
    prerender(): Promise<Page[]>;
  };
  const siteUrl = (await import(pathToFileURL(path.join(APP, 'src/config.ts')).href)) as { SITE_URL: string };
  const pages = await mod.prerender();

  for (const p of pages) {
    const file = p.path === '/' ? path.join(DIST, 'index.html') : path.join(DIST, p.path, 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, fill(template, p));
  }
  // 없는 주소: 빈 껍데기(브라우저가 NotFound 를 그린다). 검색에서 제외
  fs.writeFileSync(
    path.join(DIST, '404.html'),
    fill(template, {
      title: '찾을 수 없는 화면 | 카피랑',
      description: '주소를 확인하거나 홈으로 돌아가 주세요.',
      noindex: true,
      html: '',
    }),
  );

  const base = siteUrl.SITE_URL;
  const urls = pages.filter((p) => !p.noindex).map((p) => p.canonical);
  fs.writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${esc(u)}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
  );
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
  console.log(`prerender: ${pages.length}개 경로 + 404.html, sitemap.xml(${urls.length}개 주소), robots.txt`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
