// 滞在日程プランナー（/planner/・/ja/planner/）。都道府県と日付範囲を、URL のパラメータ（?pref=13&from=2026-12-20&to=2026-12-27）に持つ。
// 開催のカードは、週末ページと同じ eventCard を、言語ごとの JSON（/planner-data.json）に入れ、static/planner.js が日別に並べる。
import { addDays, parseYmd } from './dates.mjs';
import { isActive } from './events.mjs';
import { esc, eventCard, breadcrumb } from './html.mjs';
import { dlabel, localize, prefLabel } from './l10n.mjs';

export const PLANNER = {
  maxDays: 31, // 一度に見られる日数
  ja: {
    h1: '滞在日程プランナー',
    title: '滞在日程プランナー｜都市と日付で探すフリーマーケット・蚤の市',
    description: '都道府県と滞在期間を選ぶと、その期間に開催されるフリーマーケット・蚤の市・骨董市を日別に表示します。条件はURLに入るので、そのまま共有できます。',
    lead: '都道府県と日付の範囲（開始日〜終了日）を選ぶと、その期間の開催を日別に表示します。選んだ条件はURLに入るので、そのまま共有できます。',
    pref: '都道府県', all: '全国', from: '開始日', to: '終了日', go: '日別に表示', crumb: '滞在日程プランナー',
    none: 'この日の開催はありません', count: (n) => `${n}件`, summary: (n, days) => `${days}日間で${n}件の開催があります。`,
    range: (a, b) => `掲載の範囲は ${a} 〜 ${b} です（今日から約120日分）。`, over: (n) => `一度に表示できるのは${n}日までです。終了日を短くしてください。`,
    bad: '開始日・終了日を確認してください（終了日は開始日以降）。', loading: '読み込み中…', failed: '開催データを読み込めませんでした。時間をおいて再度お試しください。',
    nojs: 'この機能には JavaScript が必要です。週末ページ・地域ページから探すこともできます。', note: '日付はすべて日本時間です。最終確認日は各カードの札で確認できます。',
  },
  en: {
    h1: 'Stay Planner',
    title: 'Stay Planner: Flea Markets in Japan by City and Dates',
    description: 'Choose a prefecture and your travel dates to see the flea markets, antique fairs and handmade markets held on each day. Your choices go into the URL so you can share it.',
    lead: 'Choose a prefecture and a date range (start to end) to see the markets held on each day. Your choices are kept in the URL, so you can share it.',
    pref: 'Prefecture', all: 'All Japan', from: 'From', to: 'To', go: 'Show by day', crumb: 'Stay planner',
    none: 'No markets on this day', count: (n) => `${n} event${n === 1 ? '' : 's'}`, summary: (n, days) => `${n} event${n === 1 ? '' : 's'} over ${days} day${days === 1 ? '' : 's'}.`,
    range: (a, b) => `Listings cover ${a} – ${b} (about 120 days from today).`, over: (n) => `Up to ${n} days at a time. Please shorten the end date.`,
    bad: 'Please check the dates (the end date must be on or after the start date).', loading: 'Loading…', failed: 'Could not load the listings. Please try again later.',
    nojs: 'This tool needs JavaScript. You can also browse from the weekend or area pages.', note: 'All dates are Japan time. Each card shows its last-checked date.',
  },
};

const ymd = (iso) => iso;
// 今日から掲載の範囲にある、有効な開催（中止・延期も、週末ページと同じように、カードで表示する）
export function plannerOcc(ctx) {
  return ctx.occ.filter((o) => o.date >= ctx.today);
}
export function plannerData(ctx, lang) {
  const occ = plannerOcc(ctx);
  const dates = [...new Set(occ.map((o) => o.date))].sort();
  const last = ctx.occ.length ? ctx.occ.map((o) => o.date).sort().at(-1) : ctx.today;
  const days = {};
  for (let d = ctx.today; d <= last; d = addDays(d, 1)) days[d] = dlabel(d, lang);
  return { today: ctx.today, last, days, items: occ.map((o) => [o.date, o.series.venue.pref, localize(eventCard(o, lang), lang)]) };
}
export function plannerPage(ctx, lang, pg) {
  const c = PLANNER[lang];
  const act = plannerOcc(ctx).filter(isActive);
  const counts = new Map();
  for (const o of act) counts.set(o.series.venue.pref, (counts.get(o.series.venue.pref) || 0) + 1);
  const opts = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([p, n]) => `<option value="${esc(p)}">${esc(prefLabel(p, lang))}（${n}）</option>`).join('');
  const last = ctx.occ.length ? ctx.occ.map((o) => o.date).sort().at(-1) : ctx.today;
  const form = `<form class="pl-form" id="pl-form" action="/planner/" method="get">
<label>${esc(c.pref)}<select name="pref" id="pl-pref"><option value="all">${esc(c.all)}</option>${opts}</select></label>
<label>${esc(c.from)}<input type="date" name="from" id="pl-from" min="${ctx.today}" max="${last}" value="${ctx.today}" required></label>
<label>${esc(c.to)}<input type="date" name="to" id="pl-to" min="${ctx.today}" max="${last}" value="${addDays(ctx.today, 6)}" required></label>
<button type="submit">${esc(c.go)}</button></form>`;
  const cfg = { data: `${lang === 'ja' ? '/ja' : ''}/planner-data.json`, max: PLANNER.maxDays, t: { none: c.none, summary: c.summary(0, 0), bad: c.bad, over: c.over(PLANNER.maxDays), loading: c.loading, failed: c.failed, range: c.range('{a}', '{b}') }, lang };
  const body = `<div class="in page">${breadcrumb([{ label: c.crumb }], lang)}<h1>${esc(c.h1)}</h1><p class="lead">${esc(c.lead)}</p>${form}<p class="note"><small>${esc(c.note)}</small></p>
<div id="pl-out" aria-live="polite"><noscript><p class="empty">${esc(c.nojs)}</p></noscript></div>
<script type="application/json" id="pl-cfg">${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script></div>`;
  return pg(lang, '/planner/', { title: c.title, description: c.description, body, scripts: ['/planner.js'], css: ['/planner.css'], keywords: lang === 'ja' ? ['滞在', '日程', 'フリマ', '蚤の市'] : ['flea market Japan trip planner', 'Japan flea market by dates'] });
}
