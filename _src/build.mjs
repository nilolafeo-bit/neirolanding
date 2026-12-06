// Сборка сайта: node build.mjs
// Читает data/site.json и data/offers.json, проверяет маркировку рекламы и собирает dist/.
// Тестовые предложения ("test": true) попадают на сайт только при SHOW_TEST=1 (для локального просмотра).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const SHOW_TEST = process.env.SHOW_TEST === '1';

const readJson = f => {
  const p = path.join(ROOT, 'data', f);
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { fail([`Файл data/${f} не читается как JSON: ${e.message}`, 'Частая причина: лишняя или пропущенная запятая, кавычки «ёлочки» вместо "прямых".']); }
};
function fail(lines){
  console.error('\n\x1b[31mСБОРКА ОСТАНОВЛЕНА\x1b[0m');
  for (const l of lines) console.error('  • ' + l);
  console.error('');
  process.exit(1);
}

const site = readJson('site.json');
const data = readJson('offers.json');
// Бесплатные материалы (страницы лежат в public/materials/<id>/): необязательный файл
const materials = fs.existsSync(path.join(ROOT, 'data', 'materials.json')) ? readJson('materials.json') : null;

/* ---------- проверка данных ---------- */
const errors = [];
const sectionIds = new Set((data.sections || []).map(s => s.id));
const BANNED_HOSTS = /(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|whatsapp\.com|wa\.me)$/i;
const ids = new Set();
(data.offers || []).forEach((o, i) => {
  const where = `Предложение №${i + 1}${o.title ? ` («${o.title}»)` : ''}`;
  const need = (k, label) => { if (!o[k] || !String(o[k]).trim()) errors.push(`${where}: не заполнено поле "${k}" (${label}).`); };
  need('id', 'короткий уникальный код'); need('title', 'название'); need('url', 'ссылка');
  need('advertiser', 'рекламодатель'); need('inn', 'ИНН рекламодателя'); need('erid', 'токен erid');
  if (o.id && ids.has(o.id)) errors.push(`${where}: id "${o.id}" уже используется другим предложением.`);
  ids.add(o.id);
  if (o.section && !sectionIds.has(o.section)) errors.push(`${where}: раздела "${o.section}" нет. Есть: ${[...sectionIds].join(', ')}.`);
  if (!o.section) errors.push(`${where}: не указан раздел "section".`);
  if (o.inn && !/^(\d{10}|\d{12})$/.test(String(o.inn).trim())) errors.push(`${where}: ИНН "${o.inn}" должен состоять из 10 или 12 цифр.`);
  if (o.erid && /\s/.test(String(o.erid).trim())) errors.push(`${where}: в erid не должно быть пробелов.`);
  if (o.url) {
    let u; try { u = new URL(o.url); } catch { errors.push(`${where}: ссылка "${o.url}" некорректна (нужно https://...).`); }
    if (u && u.protocol !== 'https:') errors.push(`${where}: ссылка должна начинаться с https://.`);
    if (u && BANNED_HOSTS.test(u.hostname)) errors.push(`${where}: ссылки на Instagram, Facebook и WhatsApp запрещены.`);
  }
  if (/\bvpn\b|впн/i.test(`${o.title} ${o.text} ${o.advertiser}`)) errors.push(`${where}: реклама VPN запрещена.`);
});
if (errors.length) fail(errors);

/* ---------- помощники ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const withErid = (url, erid) => { const u = new URL(url); u.searchParams.set('erid', String(erid).trim()); return u.toString(); };
const year = new Date().getFullYear();
const base = site.domain ? `https://${site.domain}` : '';

const MID = Number(site.metrikaId);
const metrika = site.metrikaId ? `
<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=${MID}','ym');ym(${MID},'init',{webvisor:true,clickmap:true,accurateTrackBounce:true,trackLinks:true});</script>
<noscript><div><img src="https://mc.yandex.ru/watch/${MID}" style="position:absolute;left:-9999px" alt=""></div></noscript>` : '';

const BULB_SMALL = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="16" r="12" fill="#f7d65a"/><rect x="15" y="27" width="10" height="9" rx="2" fill="#bdbab2"/><circle cx="16" cy="14" r="2.4" fill="#111"/><circle cx="24" cy="14" r="2.4" fill="#111"/><path d="M15 19q5 5 10 0" stroke="#111" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;

function layout({ title, description, pathName, body }){
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${base ? `<link rel="canonical" href="${base}${pathName}">` : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
${base ? `<meta property="og:image" content="${base}/assets/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#09090b">
${Object.entries(site.verification || {}).map(([k, v]) => `<meta name="${esc(k)}" content="${esc(v)}">`).join(' ')}
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=Commissioner:wght@400;500;600&family=PT+Mono&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css">${metrika}
</head>
<body>
<a class="skip" href="#content">К содержимому</a>
<canvas id="threads" aria-hidden="true"></canvas>
<div class="hud" aria-hidden="true"></div>
<div class="wrap">
  <header>
    <a class="brand" href="/">${BULB_SMALL}${esc(site.name)}</a>
    <a class="nav-link" href="/reklama/">О рекламе</a>
  </header>
${body}
  <footer>
    <span>© ${year} ${esc(site.name)}</span>
    <nav aria-label="Служебные страницы"><a href="/reklama/">О рекламе</a><a href="/privacy/">Политика конфиденциальности</a><a href="/contacts/">Контакты</a></nav>
  </footer>
</div>
<script src="/assets/site.js" defer></script>
</body>
</html>
`;
}

/* ---------- иллюстрации к карточкам (поле "art" в offers.json) ----------
   Рисуются нитями, как фон сайта. Линии с классом d «прорисовываются», когда карточка появляется на экране
   (site.js ставит .in), остальное — тихая циклическая анимация. При prefers-reduced-motion всё статично. */
const f1 = x => +x.toFixed(1);
const ART = {
  // огибающая отрезков — парабола (нитяная графика)
  parabola: () => { let l = ''; for (let k = 0; k <= 11; k++) l += `<line class="d" style="--i:${k}" pathLength="1" x1="10" y1="${10 + 4 * k}" x2="${10 + 4 * k}" y2="54" stroke="${k % 3 ? '#f7d65a' : '#3fe0c5'}"/>`;
    return `<g stroke-width="1" stroke-linecap="round" fill="none"><path d="M10 6V56H58" stroke="#3a3940"/>${l}</g>`; },
  // маятник: нить, груз и дуга размаха
  pendulum: () => `<g fill="none" stroke-linecap="round"><path class="d" pathLength="1" d="M17.8 43.2A38 38 0 0 0 46.2 43.2" stroke="#3a3940" stroke-dasharray="2 2.5"/><path d="M20 8H44" stroke="#bdb9ae" stroke-width="1.4"/>
    <g class="swing"><path d="M32 8V44" stroke="#3fe0c5" stroke-width="1.2"/><circle cx="32" cy="48" r="5" fill="#f7d65a"/></g></g>`,
  // двоичный счётчик: ячейки зажигаются по очереди
  bits: () => { let r = ''; for (let i = 0; i < 16; i++) { const x = 10 + (i % 4) * 11.5, y = 10 + Math.floor(i / 4) * 11.5;
      r += `<rect class="bit" style="--d:${((i * 7) % 16) * 0.25}s" x="${x}" y="${y}" width="9" height="9" rx="2"/>`; }
    return `<g stroke="#3a3940" stroke-width="1" fill="transparent">${r}</g>`; },
  // звезда {7/3} внутри окружности, медленно вращается
  star: () => { const pt = k => { const a = 2 * Math.PI * k / 7 - Math.PI / 2; return `${f1(32 + 24 * Math.cos(a))} ${f1(32 + 24 * Math.sin(a))}`; };
    let d = `M${pt(0)}`; for (let k = 1; k <= 7; k++) d += `L${pt((k * 3) % 7)}`;
    return `<g class="spin" fill="none" stroke-linejoin="round"><circle cx="32" cy="32" r="24" stroke="#3a3940"/><path class="d" pathLength="1" d="${d}" stroke="#ff4fa3" stroke-width="1.2"/></g>`; },
  // фигура Лиссажу (частоты 3 и 2) и точка, которая по ней бежит
  lissajous: () => { let d = ''; for (let i = 0; i <= 120; i++) { const t = 2 * Math.PI * i / 120; d += `${i ? 'L' : 'M'}${f1(32 + 22 * Math.sin(3 * t))} ${f1(32 + 22 * Math.sin(2 * t))}`; }
    return `<g fill="none"><path id="lj" class="d" pathLength="1" d="${d}" stroke="#3fe0c5" stroke-width="1.1"/><circle r="3" fill="#f7d65a"><animateMotion dur="7s" repeatCount="indefinite"><mpath href="#lj"/></animateMotion></circle></g>`; },
};
const artSvg = key => ART[key] ? `<svg viewBox="0 0 64 64" aria-hidden="true">${ART[key]()}</svg>` : '';

/* подписи к фигурам фона (порядок как в site.js) */
const FIGS = [
  'кардиоида. Соедините на окружности каждую точку k с точкой 2k, и нити сами сложатся в сердце.',
  'нефроида. То же правило, но умножаем на 3. Такую кривую видно на дне чашки, когда на неё светит солнце.',
  'звезда из парабол. Отрезки, у которых сумма отрезков на осях постоянна, огибают параболу, как в нитяной графике.',
  'эпициклоида с тремя остриями: умножаем на 4. Её рисует точка колеса, катящегося снаружи по другому колесу.',
  'фигура Лиссажу: путь точки, которая колеблется по двум осям с частотами 3 и 2.',
];

/* размер PDF материала (файлы делает make-pdf.mjs); нет файла — нет кнопки «Скачать» */
const pdfSize = rel => { if (!rel) return ''; const f = path.join(ROOT, 'public', rel); if (!fs.existsSync(f)) { console.warn(`[33mВнимание:[0m нет файла ${rel} — запустите node _src/make-pdf.mjs`); return ''; }
  const mb = fs.statSync(f).size / 1048576; return mb < 1 ? `${Math.max(1, Math.round(mb * 1024))} КБ` : `${mb.toFixed(1).replace('.', ',')} МБ`; };

/* ---------- главная ---------- */
const offers = (data.offers || []).filter(o => SHOW_TEST || !o.test);
// разделы без предложений на сайте не показываем (с SHOW_TEST=1 показываем все, чтобы видеть заготовки)
const sections = data.sections.filter(s => SHOW_TEST || offers.some(o => o.section === s.id));
let n = 0;
const sectionsHtml = sections.map((s, i) => {
  const items = offers.filter(o => o.section === s.id);
  const list = items.length ? `<ul class="offers">${items.map(o => { n++; return `
      <li class="offer">
        <div class="logo${o.art ? ' art' : ''}" aria-hidden="true">${o.art ? artSvg(o.art) : o.logo ? `<img src="${esc(o.logo)}" alt="" width="64" height="64" loading="lazy">` : 'лого'}</div>
        <h3>${esc(o.title)}${o.test ? ' <span class="test">ТЕСТ</span>' : ''}</h3>
        ${o.text ? `<p>${esc(o.text)}</p>` : ''}
        ${o.tags?.length ? `<ul class="tags">${o.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
        <a class="go" href="${esc(withErid(o.url, o.erid))}" target="_blank" rel="sponsored noopener noreferrer">На сайт <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <div class="ad"><b>Реклама</b> · ${esc(o.advertiser)} · ИНН ${esc(o.inn)} · erid: ${esc(o.erid)}</div>
      </li>`; }).join('')}
    </ul>` : `<p class="soon">Подбираем предложения для этого раздела. Пока можно прочитать заметку ниже.</p>`;
  const note = s.note ? `<aside class="note"><span class="label">Замечание.</span><h3>${esc(s.note.title)}</h3><ol>${s.note.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol></aside>` : '';
  return `
  <section class="sec" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-h" data-for="${esc((s.for||[]).join(' '))}" data-fig="${Number(s.figure ?? 0)}">
    <div class="sec-head"><span class="para" aria-hidden="true">§${i + 1}</span><h2 id="${esc(s.id)}-h">${esc(s.title)}</h2><p>${esc(s.lede)}</p>${FIGS[s.figure] ? `<p class="figcap"><i>На фоне:</i> ${FIGS[s.figure]}</p>` : ''}</div>
    ${list}
    ${note}
  </section>`;
}).join('');

const toc = sections.map((s, i) => `<a href="#${esc(s.id)}" data-for="${esc((s.for||[]).join(' '))}"><i>§${i + 1}</i>${esc(s.title)}</a>`).join('');
const first = sections[0]?.id || 'catalog';

const home = layout({
  title: `${site.name} — задачи, материалы и подготовка по математике, физике и информатике`,
  description: 'Бесплатные материалы для печати, онлайн-занятия и подготовка к ЕГЭ, олимпиады и тренажёры для мышления. С короткими подсказками, как выбирать.',
  pathName: '/',
  body: `
  <section class="hero">
    <div class="stage" id="stage">
      <div class="hint" aria-hidden="true">коснись нитей · листай вниз</div>
    </div>
    <div class="hero-text">
      <h1>Всё <em>полезное</em> для тех, кто учит математику, физику и&nbsp;информатику</h1>
      <p class="lede">Бесплатные материалы для печати, онлайн-занятия и подготовка к ЕГЭ, олимпиады и тренажёры для мышления. С короткими подсказками, как выбирать.</p>
      <a class="cta" href="#${esc(first)}">Смотреть подборку <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></a>
    </div>
  </section>

  <section class="intro" aria-labelledby="what">
    <h2 id="what">Что это за страница</h2>
    <p>Мы собрали в одном месте то, что пригодится, если вы занимаетесь математикой, физикой или программированием: в школе, в вузе или просто для себя. В каждом разделе есть короткая заметка о том, на что смотреть при выборе. Часть ссылок партнёрские: это реклама, и она подписана у каждого предложения.</p>
    <ul class="who">
      <li><svg viewBox="0 0 44 44" aria-hidden="true"><g fill="none" stroke="#f7d65a" stroke-width="1"><path d="M4 40 L40 40 M4 40 L4 4"/><path d="M4 31 L13 40 M4 22 L22 40 M4 13 L31 40 M4 4 L40 40" opacity=".7"/></g></svg><div><b>Школьникам и студентам</b><span>Задачи с разбором, подготовка к экзаменам и олимпиадам.</span></div></li>
      <li><svg viewBox="0 0 44 44" aria-hidden="true"><g fill="none" stroke="#3fe0c5" stroke-width="1"><circle cx="22" cy="22" r="18"/><path d="M22 4 L22 40 M4 22 L40 22 M9 9 L35 35 M35 9 L9 35" opacity=".6"/></g></svg><div><b>Родителям</b><span>Понятные описания без обещаний «сто баллов за месяц» и подсказки, на что смотреть перед оплатой.</span></div></li>
      <li><svg viewBox="0 0 44 44" aria-hidden="true"><g fill="none" stroke="#ff4fa3" stroke-width="1"><path d="M4 22 Q13 2 22 22 T40 22"/><path d="M4 22 Q13 42 22 22 T40 22" opacity=".6"/></g></svg><div><b>Всем, кто любит науку</b><span>Задачи на вечер и проверенные факты из научных подкастов в бесплатных PDF.</span></div></li>
    </ul>
  </section>

  ${data.problem ? `<section class="problem" aria-labelledby="problem-h">
    <h2 id="problem-h"><i>Задача недели.</i> ${esc(data.problem.title)}</h2>
    <p>${esc(data.problem.text)}</p>
    <details><summary>Показать ответ</summary><p>${esc(data.problem.answer)}</p></details>
    ${data.problem.video ? `<a class="more" href="${esc(data.problem.video)}" target="_blank" rel="noopener">Разбор в видео</a>` : (site.youtube ? `<a class="more" href="${esc(site.youtube)}" target="_blank" rel="noopener">Больше задач на канале</a>` : '')}
  </section>` : ''}

  ${materials?.items?.length ? `<section class="materials" id="materials" aria-labelledby="materials-h">
    <h2 id="materials-h"><i>PDF.</i> ${esc(materials.title || 'Бесплатные материалы')}</h2>
    ${materials.text ? `<p>${esc(materials.text)}</p>` : ''}
    <ul>${materials.items.map(m => { const size = pdfSize(m.pdf); return `<li>
      <b>${esc(m.title)}</b><span>${esc(m.text || '')}</span>
      <em>${[m.meta, size, 'бесплатно'].filter(Boolean).map(esc).join(' · ')}</em>
      <div class="m-acts">${m.pdf && size ? `<a class="m-dl" href="${esc(m.pdf)}" download="${esc(m.pdfName || '')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12M6 11l6 6 6-6M5 20h14"/></svg>Скачать PDF</a>` : ''}<a class="m-open" href="${esc(m.url)}">Открыть на сайте</a></div>
    </li>`; }).join('')}</ul>
  </section>` : ''}

  ${data.audiences?.length ? `<div class="who-pick" id="who-pick" hidden>
    <span>Кто вы?</span>
    ${data.audiences.map(a => `<button type="button" data-aud="${esc(a.id)}" aria-pressed="false">${esc(a.label)}</button>`).join('')}
  </div>` : ''}
  <nav class="toc" id="toc" aria-label="Разделы">${toc}</nav>
  <main id="content">${sectionsHtml}

  <section class="sec" aria-labelledby="faq-h">
    <div class="sec-head"><span class="para" aria-hidden="true">?</span><h2 id="faq-h">Частые вопросы</h2></div>
    <div class="faq">
      <details><summary>Это реклама?</summary><p>Да, часть ссылок партнёрские. У каждого такого предложения прямо в списке написано «Реклама», указаны рекламодатель, его ИНН и идентификатор рекламы (erid). Если вы покупаете по ссылке, мы можем получить вознаграждение. Цена для вас от этого не меняется. Подробнее — на странице <a href="/reklama/">о рекламе</a>.</p></details>
      <details><summary>Как предложения попадают в список?</summary><p>Мы добавляем только то, что относится к учёбе и точным наукам. Место в списке не гарантирует качество: перед оплатой прочитайте условия, отзывы и правила возврата на сайте продавца.</p></details>
      <details><summary>Почему здесь нет цен и скидок?</summary><p>Цены и акции меняются, а показывать устаревшие цифры нечестно. Актуальные условия всегда на сайте продавца.</p></details>
      <details><summary>Мне меньше 18. Можно покупать?</summary><p>Покупки и подписки лучше оформлять вместе с родителями: многие курсы списывают деньги регулярно, это стоит обсудить заранее.</p></details>
    </div>
  </section>

  <section class="about" aria-labelledby="about-h">
    <h2 id="about-h">Кто ведёт страницу</h2>
    <p>Страницу делает автор YouTube-канала «${esc(site.youtubeTitle)}», где мы разбираем красивые задачи, парадоксы и олимпиадную математику. Сюда приходят не только зрители канала, поэтому подборка написана так, чтобы она была понятна без видео.</p>
    <div class="links">${site.youtube ? `<a href="${esc(site.youtube)}" target="_blank" rel="noopener">YouTube</a>` : ''}${site.telegram ? `<a href="${esc(site.telegram)}" target="_blank" rel="noopener">Telegram</a>` : ''}<a href="/contacts/">Написать нам</a></div>
  </section>
  </main>`
});

/* ---------- служебные страницы ---------- */
const contactLine = site.email ? `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : (site.telegram ? `<a href="${esc(site.telegram)}">Telegram</a>` : 'через страницу <a href="/contacts/">контактов</a>');
const docPage = (pathName, title, description, inner) => layout({ title: `${title} — ${site.name}`, description, pathName,
  body: `<main id="content"><article class="doc">${inner}</article><a class="back" href="/">На главную</a></main>` });

const reklama = docPage('/reklama/', 'О рекламе', 'Кто размещает рекламу на сайте, как она маркируется и куда писать с вопросами.', `
  <h1>О рекламе</h1>
  <p class="meta">Обновлено: ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
  <h2>Кто размещает рекламу</h2>
  <p>Сайт ведёт автор YouTube-канала «${esc(site.youtubeTitle)}». Часть ссылок на сайте — партнёрские: если вы переходите по ним и что-то покупаете, мы можем получить вознаграждение от рекламодателя. Цена для вас от этого не меняется.</p>
  <h2>Как маркируется реклама</h2>
  <p>Каждое рекламное предложение подписано прямо в списке, без наведения мыши и всплывающих окон:</p>
  <ul>
    <li>пометка «Реклама»;</li>
    <li>название рекламодателя;</li>
    <li>ИНН рекламодателя;</li>
    <li>идентификатор рекламы <code>erid</code>, который присваивается при регистрации рекламы в Едином реестре интернет-рекламы. Он также передаётся в ссылке.</li>
  </ul>
  <p>Рекламные ссылки размечены атрибутом <code>rel="sponsored"</code>.</p>
  <h2>Что мы не размещаем</h2>
  <ul>
    <li>выдуманные скидки, цены, рейтинги, таймеры и «осталось два места»;</li>
    <li>рекламу VPN-сервисов;</li>
    <li>ссылки на Instagram, Facebook и WhatsApp.</li>
  </ul>
  <p>Цены и условия мы не показываем: они меняются, актуальные всегда на сайте продавца. Место в списке не гарантирует качество товара или курса, перед оплатой читайте условия продавца. Если вам меньше 18 лет, оформляйте покупки и подписки вместе с родителями.</p>
  <h2>Вопросы и жалобы</h2>
  <p>Если вы нашли ошибку в маркировке или считаете рекламу некорректной, напишите нам: ${contactLine}.</p>`);

const privacy = docPage('/privacy/', 'Политика конфиденциальности', 'Какие данные собирает сайт и как они используются.', `
  <h1>Политика конфиденциальности</h1>
  <p class="meta">Обновлено: ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
  <h2>Что это за сайт</h2>
  <p>Это информационная страница с подборкой книг, курсов и товаров для учёбы. На сайте нет регистрации, личного кабинета, форм и приёма платежей. Мы не просим и не храним ваши имя, телефон, адрес или платёжные данные.</p>
  <h2>Какие данные собираются автоматически</h2>
  ${site.metrikaId ? `<p>Мы используем сервис веб-аналитики Яндекс Метрика (ООО «Яндекс»). Он с помощью файлов cookie собирает обезличенные сведения: какие страницы открывались, с какого устройства и браузера, из какого региона, по каким ссылкам были переходы. Также включён Вебвизор: он записывает обезличенные действия на странице (прокрутку, клики, движения мыши), чтобы мы видели, удобно ли пользоваться сайтом. Эти данные нужны, чтобы понимать, какие разделы полезны, и улучшать сайт. Подробнее о том, как Яндекс обрабатывает данные: <a href="https://yandex.ru/legal/confidential/" target="_blank" rel="noopener">политика конфиденциальности Яндекса</a>.</p>` : `<p>Сайт может использовать сервисы веб-аналитики, которые с помощью файлов cookie собирают обезличенные сведения о посещениях: страницы, устройство, браузер, регион. Эти данные нужны, чтобы улучшать сайт.</p>`}
  <p>Хостинг сайта (GitHub Pages) может записывать технические журналы запросов, в том числе IP-адрес, для обеспечения работы и безопасности.</p>
  <h2>Переходы на сайты партнёров</h2>
  <p>Когда вы нажимаете «На сайт», вы переходите на сайт продавца. В ссылке передаётся идентификатор рекламы (erid) и, при необходимости, партнёрская метка. Дальше действуют правила и политика конфиденциальности этого продавца, мы не получаем от него ваши персональные данные.</p>
  <h2>Как отказаться от cookie</h2>
  <p>Вы можете запретить или удалить cookie в настройках браузера. Сайт продолжит работать.</p>
  <h2>Контакты</h2>
  <p>По вопросам, связанным с данными, пишите: ${contactLine}.</p>`);

const contacts = docPage('/contacts/', 'Контакты', 'Как связаться с автором сайта и канала.', `
  <h1>Контакты</h1>
  <p>Сайт ведёт автор YouTube-канала «${esc(site.youtubeTitle)}». Пишите по вопросам рекламы, сотрудничества и с замечаниями о сайте.</p>
  <ul>
    ${site.email ? `<li>Почта: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : ''}
    ${site.telegram ? `<li>Telegram: <a href="${esc(site.telegram)}" target="_blank" rel="noopener">${esc(site.telegram.replace(/^https?:\/\//, ''))}</a></li>` : ''}
    ${site.youtube ? `<li>YouTube: <a href="${esc(site.youtube)}" target="_blank" rel="noopener">${esc(site.youtubeTitle)}</a></li>` : ''}
  </ul>`);

const notFound = docPage('/404.html', 'Страница не найдена', 'Такой страницы нет.', `
  <h1>Такой страницы нет</h1><p>Возможно, ссылка устарела. Вся подборка — на <a href="/">главной</a>.</p>`);

/* ---------- запись ---------- */
fs.rmSync(DIST, { recursive: true, force: true });
const out = (rel, content) => { const p = path.join(DIST, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); };
out('index.html', home);
out('reklama/index.html', reklama);
out('privacy/index.html', privacy);
out('contacts/index.html', contacts);
out('404.html', notFound);
fs.cpSync(path.join(ROOT, 'src', 'assets'), path.join(DIST, 'assets'), { recursive: true });
if (fs.existsSync(path.join(ROOT, 'public'))) fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
if (site.domain) {
  out('CNAME', site.domain + '\n');
  out('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
  out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/reklama/', '/privacy/', '/contacts/', ...(materials?.items || []).map(m => m.url)].map(p => `  <url><loc>${base}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
}
out('.nojekyll', '');

/* ---------- публикация в корень репозитория ---------- */
// GitHub Pages отдаёт корень ветки main, поэтому готовый сайт копируется туда.
// С SHOW_TEST=1 сборка остаётся только в _src/dist, чтобы тестовые карточки не попали на сайт.
const SITE_ROOT = path.resolve(ROOT, '..');
const GENERATED = ['index.html', '404.html', 'reklama', 'privacy', 'contacts', 'assets', 'robots.txt', 'sitemap.xml', 'CNAME', '.nojekyll'];
if (!SHOW_TEST && process.env.NO_PUBLISH !== '1' && fs.existsSync(path.join(SITE_ROOT, '.git'))) {
  for (const f of fs.readdirSync(DIST)) if (!GENERATED.includes(f)) GENERATED.push(f);
  for (const f of GENERATED) fs.rmSync(path.join(SITE_ROOT, f), { recursive: true, force: true });
  fs.cpSync(DIST, SITE_ROOT, { recursive: true });
  console.log('Сайт скопирован в корень репозитория — осталось сделать commit и push.');
}

const hidden = (data.offers || []).length - offers.length;
console.log(`Готово: dist/ · разделов ${sections.length} из ${data.sections.length} · предложений на сайте ${offers.length}${hidden ? ` (тестовых скрыто: ${hidden}, показать: SHOW_TEST=1)` : ''}`);
if (!site.email) console.warn('\x1b[33mВнимание:\x1b[0m в data/site.json не указан email — на странице контактов его не будет.');
