// 產生情境入口頁（靜態 HTML，搜尋引擎讀得到）到 dist/scenes/<slug>/index.html，以及總覽頁 dist/scenes/index.html。
// 在 vite build 之後執行：npm run build。
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, GAME_ICONS, GAME_MINUTES, GAME_GROUPS, GAME_PURPOSE, MODE_NAMES, MODE_ICONS, HOW_TO, SCENES, SCENE_GROUPS, SCENE_AUDIENCES, SCENE_GOALS, SCENE_TIMES, type Scene } from '../packages/game-rules/src/index.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'dist', 'scenes');

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const CSS = `
:root{--coral:#ff6b5a;--sun:#ffc94d;--ink:#2b2230;--muted:#6d6474;--bg:#fff7f0;--card:#fff;--line:#f1e4d8}
*{box-sizing:border-box}body{margin:0;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;color:var(--ink);background:var(--bg);line-height:1.7}
a{color:inherit}.wrap{max-width:860px;margin:0 auto;padding:20px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;text-decoration:none}
.hero{background:linear-gradient(135deg,#3b2346,#1d1530);color:#fff;border-radius:28px;padding:36px 28px;margin:18px 0}
.hero h1{font-size:clamp(28px,5vw,44px);line-height:1.25;margin:0 0 12px}.hero p{opacity:.92;font-size:18px;margin:0 0 22px}
.cta{display:inline-block;background:var(--coral);color:#fff;text-decoration:none;font-weight:800;font-size:20px;padding:14px 28px;border-radius:16px;box-shadow:0 6px 0 #d94f40}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0}.step{background:var(--card);border-radius:18px;padding:16px;text-align:center}
.step b{display:block;font-size:32px}h2{font-size:26px;margin:34px 0 12px}
.games{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.game{background:var(--card);border-radius:18px;padding:16px;border:2px solid var(--line)}.game h3{margin:0 0 6px;font-size:20px}.game .i{font-size:28px;margin-right:6px}
.game p{margin:0 0 8px;color:var(--muted);font-size:15px}.meta{font-size:13px;color:var(--muted)}
ul.tips li{margin:6px 0}details{background:var(--card);border-radius:14px;padding:12px 16px;margin:8px 0}summary{font-weight:700;cursor:pointer}
.how{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 8px;padding:0;list-style:none;font-size:14px}.how li{background:var(--bg);border-radius:10px;padding:3px 8px}
.allbtn{display:inline-block;margin:14px 0;font-weight:800;color:#1f9e8f}
.more{display:flex;flex-wrap:wrap;gap:8px}.more a{background:var(--card);border:2px solid var(--line);border-radius:999px;padding:6px 14px;text-decoration:none;font-size:15px}
footer{margin:40px 0 20px;color:var(--muted);font-size:14px;text-align:center}
@media(max-width:600px){.steps{grid-template-columns:1fr}}
`;

const LOGO = `<svg viewBox="0 0 64 40" width="44" height="28" aria-hidden="true"><circle cx="22" cy="20" r="18" fill="#ff6b5a"/><circle cx="42" cy="20" r="18" fill="#ffc94d" fill-opacity=".85"/></svg>`;

function page(s: Scene): string {
  const zh = s.lang === 'zh';
  const t = (a: string, b: string) => (zh ? a : b);
  const others = SCENES.filter((x) => x.slug !== s.slug && x.lang === s.lang);
  const games = s.games.map((id) => {
    const g = GAMES[id];
    return `<article class="game"><h3><span class="i">${GAME_ICONS[id]}</span>${esc(g.name[s.lang])}</h3><p>${esc(g.desc[s.lang])}</p><div class="meta">${t(`約 ${GAME_MINUTES[id]} 分鐘・${g.minPlayers}–${g.maxPlayers} 人`, `About ${GAME_MINUTES[id]} min · ${g.minPlayers}–${g.maxPlayers} players`)}</div></article>`;
  }).join('\n');
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: s.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return `<!doctype html>
<html lang="${zh ? 'zh-Hant-TW' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(s.title)}</title>
<meta name="description" content="${esc(s.description)}">
<meta property="og:title" content="${esc(s.title)}">
<meta property="og:description" content="${esc(s.description)}">
<meta property="og:type" content="website">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, '\\u003c')}</script>
</head>
<body>
<div class="wrap">
<header><a class="brand" href="/">${LOGO}JoyTogether</a><a href="/scenes/">${t('更多情境', 'More ideas')}</a></header>
<section class="hero">
<h1>${esc(s.h1)}</h1>
<p>${esc(s.intro)}</p>
<a class="cta" href="/">${t('免費開一場 →', 'Start a free room →')}</a>
</section>
<div class="steps">
<div class="step"><b>1</b>${t('主持人按「開一場」', 'Host taps “Start”')}</div>
<div class="step"><b>2</b>${t('大家用手機掃 QR 碼加入', 'Everyone scans the QR code')}</div>
<div class="step"><b>3</b>${t('選遊戲，開玩！', 'Pick a game and play!')}</div>
</div>
<h2>${t('推薦遊戲', 'Recommended games')}</h2>
<div class="games">
${games}
</div>
<a class="allbtn" href="/games/">${t(`看全部 ${Object.keys(GAMES).length} 個遊戲 →`, `See all ${Object.keys(GAMES).length} games →`)}</a>
<h2>${t('帶活動小技巧', 'Hosting tips')}</h2>
<ul class="tips">${s.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<h2>${t('常見問題', 'FAQ')}</h2>
${s.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}
<p style="text-align:center;margin:30px 0"><a class="cta" href="/">${t('下次聚會換你當主揪 →', 'Host the next party →')}</a></p>
${others.length ? `<h2>${t('其他情境', 'Other ideas')}</h2><div class="more">${others.map((o) => `<a href="/scenes/${o.slug}/">${esc(o.label)}</a>`).join('')}</div>` : ''}
<footer>© JoyTogether・${t('免下載，打開就能玩', 'No download, just play')}</footer>
</div>
</body>
</html>
`;
}

function tagLine(s: Scene): string {
  const pick = <T extends { id: string; icon: string; name: { zh: string; en: string } }>(list: T[], ids: string[]) =>
    list.filter((x) => ids.includes(x.id)).map((x) => `${x.icon} ${x.name[s.lang]}`);
  return [...pick(SCENE_AUDIENCES, s.who), ...pick(SCENE_GOALS, s.goals), ...pick(SCENE_TIMES, s.time)].map(esc).join('・');
}

function index(): string {
  const zh = SCENES.filter((s) => s.lang === 'zh');
  const sections = SCENE_GROUPS.map((g) => {
    const list = zh.filter((s) => s.group === g.id);
    if (!list.length) return '';
    return `<h2>${g.icon} ${esc(g.name.zh)}</h2><div class="games">${list.map((s) => `<a class="game" href="/scenes/${s.slug}/" style="text-decoration:none"><h3>${esc(s.label)}</h3><p>${esc(s.h1.split('：')[1] ?? '')}</p><div class="meta">${tagLine(s)}</div></a>`).join('')}</div>`;
  }).join('\n');
  const en = SCENES.filter((s) => s.lang === 'en').map((s) => `<a href="/scenes/${s.slug}/">${esc(s.label)}</a>`).join('');
  return `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>聚會遊戲情境推薦：依人數、對象、效果、時間挑 - JoyTogether</title><meta name="description" content="2 人約會到 200 人尾牙，依人數、對象、想要的效果和時間挑免下載手機遊戲。">
<style>${CSS}</style></head><body><div class="wrap"><header><a class="brand" href="/">${LOGO}JoyTogether</a></header>
<section class="hero"><h1>找適合你場合的聚會遊戲</h1><p>依人數分類，每個場合都標了適合的對象、效果和時間。在首頁也可以直接用條件篩選。</p><a class="cta" href="/">免費開一場 →</a></section>
<p><a class="allbtn" href="/games/">看全部 ${Object.keys(GAMES).length} 個遊戲 →</a></p>
${sections}
${en ? `<h2>🌐 English</h2><div class="more">${en}</div>` : ''}
<footer>© JoyTogether</footer></div></body></html>`;
}

/** 全部遊戲一覽：依分類列出每個遊戲的介紹、人數、時間和三步驟玩法。 */
function allGames(): string {
  const total = Object.keys(GAMES).length;
  const sections = GAME_GROUPS.map((g) => `<h2>${esc(g.name.zh)}</h2><div class="games">${g.ids.map((id) => {
    const m = GAMES[id];
    const pp = GAME_PURPOSE[id];
    return `<article class="game" id="${id}"><h3><span class="i">${GAME_ICONS[id]}</span>${esc(m.name.zh)}</h3><p>${esc(m.desc.zh)}</p><ol class="how">${HOW_TO[id].map((st, k) => `<li>${k + 1}. ${st.icon} ${esc(st.text.zh)}</li>`).join('')}</ol><div class="meta">${MODE_ICONS[pp.mode]} ${esc(MODE_NAMES[pp.mode].zh)}・約 ${GAME_MINUTES[id]} 分鐘・${m.minPlayers}–${m.maxPlayers} 人${m.humansOnly ? '・只限真人' : ''}</div></article>`;
  }).join('')}</div>`).join('\n');
  return `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>全部 ${total} 個聚會遊戲一覽：免下載手機就能玩 - JoyTogether</title><meta name="description" content="JoyTogether 全部 ${total} 個免下載聚會遊戲：破冰、派對、知識問答、情侶、陪伴練習，每個都有三步驟玩法說明。">
<style>${CSS}</style></head><body><div class="wrap"><header><a class="brand" href="/">${LOGO}JoyTogether</a><a href="/scenes/">依場合挑</a></header>
<section class="hero"><h1>全部 ${total} 個遊戲</h1><p>依分類列出，每個都有三步驟玩法。進房間後也能用人數、時間、玩法篩選，或加到「遊戲清單」一次排好。</p><a class="cta" href="/">免費開一場 →</a></section>
<div class="more">${GAME_GROUPS.map((g) => `<a href="#${g.ids[0]}">${esc(g.name.zh)}（${g.ids.length}）</a>`).join('')}</div>
${sections}
<footer>© JoyTogether</footer></div></body></html>`;
}

for (const s of SCENES) {
  const dir = path.join(OUT, s.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.html'), page(s));
}
mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, 'index.html'), index());
const GAMES_OUT = path.join(ROOT, 'dist', 'games');
mkdirSync(GAMES_OUT, { recursive: true });
writeFileSync(path.join(GAMES_OUT, 'index.html'), allGames());
console.log(`scenes: ${SCENES.length} pages`);
