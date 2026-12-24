// 「今週の掘り出し物」（/picks/・/ja/picks/ と、週ごとの /picks/YYYY-MM-DD/。日付はその週末の土曜日）。
// 実際の来場者の Instagram／X の投稿を、公式の埋め込みだけで紹介する週次コーナー。
// データは週ごとの JSON（data/picks/YYYY-MM-DD.json）。1週3〜5件。形：
//   { "weekend": "2026-12-26", "dummy": true?, "items": [{ "series": "<シリーズid>", "comment": { "ja": "…", "en": "…" },
//       "type": "instagram" | "x", "url": "<投稿のURL>", "embed": "<公式が生成した埋め込みHTML>" }] }
// 守ること：投稿の写真は保存・表示しない（表示は公式の埋め込みだけ）。埋め込みHTMLは改変せずそのまま出す。
//   外部スクリプトは、埋め込みが画面に入るまで読み込まない（<template> に入れ、static/picks.js が遅延して挿入する）。
// dummy:true の週は、表示確認用。環境変数 PICKS_DUMMY=1 のときだけ読み込む（本番のビルドには入らない）。
import { weekday } from './dates.mjs';
import { isActive } from './events.mjs';
import { breadcrumb, esc } from './html.mjs';
import { dlabel } from './l10n.mjs';
import { nameL } from './tr-en.mjs';

export const PICKS = { min: 3, max: 5 };

const HOSTS = { instagram: ['instagram.com', 'www.instagram.com'], x: ['x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'] };
const MARK = { instagram: 'instagram-media', x: 'twitter-tweet' };
const SCRIPT_HOSTS = ['www.instagram.com', 'instagram.com', 'platform.twitter.com', 'platform.x.com'];
const WEEK_RE = /^\d{4}-\d\d-\d\d$/;

const C = {
  ja: {
    h1: '今週の掘り出し物',
    title: '今週の掘り出し物｜今週末のフリマ・骨董市で見つかるかもしれないもの',
    description: '実際の来場者の Instagram・X の投稿（公式の埋め込み）で、フリマ・蚤の市・骨董市で見つかる掘り出し物を紹介する週次コーナー。行ってみたくなったら、開催ページで次回の日程を確認できます。',
    lead: '実際に来場した人の Instagram・X の投稿から、フリマ・蚤の市・骨董市で見つかるかもしれないものを、毎週数件ずつ紹介します。気になったら、開催ページで次回の日程と公式の出典を確認してください。',
    crumb: '今週の掘り出し物',
    weekOf: (d) => `${d}の週末`,
    latest: '最新の週',
    past: '過去の週',
    pastOne: (label, n) => `${label}（${n}件）`,
    empty: 'まだ掲載がありません。',
    market: '開催ページを見る',
    next: (d) => `次回開催：${d}`,
    noNext: '次回開催：要確認（今後120日の掲載なし）',
    open: { instagram: 'Instagram で投稿を開く', x: 'X で投稿を開く' },
    note: '投稿は Instagram・X の公式の埋め込みで表示します。このサイトは投稿の写真を保存・転載しません。埋め込みは、画面に表示される直前に Instagram・X のサーバーへ接続して読み込みます（その時点で各社に閲覧の情報が送られます）。投稿の内容は投稿者のもので、このサイトの公式情報ではありません。',
    dummy: 'これは表示確認用のダミーです（実在の投稿ではありません）。',
    back: '← 今週の掘り出し物（最新）へ',
    bandSub: '来場者の投稿で見る、今週末の見つけもの',
    listLink: '来場者の投稿で、今週末の掘り出し物を見る',
    pageTitle: (d) => `今週の掘り出し物（${d}の週末）｜フリマ・骨董市で見つかるかもしれないもの`,
  },
  en: {
    h1: 'This Week’s Finds',
    title: 'This Week’s Finds: What You Might Discover at Japan’s Flea Markets This Weekend',
    description: 'A weekly column of treasures found at Japan’s flea markets, antique markets and nomi-no-ichi, shown through visitors’ own Instagram and X posts (official embeds). Open the market page to check the next date.',
    lead: 'Each week we share a few posts from real visitors showing what can turn up at flea markets and antique markets in Japan. If one catches your eye, open the market page for the next date and the official source.',
    crumb: 'This week’s finds',
    weekOf: (d) => `Weekend of ${d}`,
    latest: 'Latest week',
    past: 'Past weeks',
    pastOne: (label, n) => `${label} (${n} posts)`,
    empty: 'Nothing posted yet.',
    market: 'See the market page',
    next: (d) => `Next date: ${d}`,
    noNext: 'Next date: to be confirmed (none listed in the next 120 days)',
    open: { instagram: 'Open the post on Instagram', x: 'Open the post on X' },
    note: 'Posts are shown with the official Instagram and X embeds. This site does not save or republish the photos. An embed connects to Instagram’s or X’s servers just before it scrolls into view (they receive your visit information at that point). The posts belong to their authors and are not official information from this site.',
    dummy: 'This is a placeholder for checking the layout (not a real post).',
    back: '← This week’s finds (latest)',
    bandSub: 'Visitors’ posts: what turned up this weekend',
    listLink: 'See what visitors found this weekend',
    pageTitle: (d) => `This Week’s Finds (weekend of ${d}) | Flea Market Treasures in Japan`,
  },
};

// ---- 検証（npm run validate と、ビルドの両方で使う） ----
export function validatePicks(weeks, seriesIds) {
  const errs = [];
  const seen = new Set();
  for (const w of weeks) {
    const id = `picks/${w.weekend}`;
    if (!WEEK_RE.test(w.weekend || '')) { errs.push(`${id}: weekend は YYYY-MM-DD`); continue; }
    if (weekday(w.weekend) !== 6) errs.push(`${id}: weekend は、その週末の土曜日の日付にしてください`);
    if (seen.has(w.weekend)) errs.push(`${id}: 同じ週が重複しています`);
    seen.add(w.weekend);
    const items = w.items || [];
    if (items.length < PICKS.min || items.length > PICKS.max) errs.push(`${id}: 1週は${PICKS.min}〜${PICKS.max}件（いま${items.length}件）`);
    items.forEach((it, i) => {
      const at = `${id} #${i + 1}`;
      if (!seriesIds.has(it.series)) errs.push(`${at}: 掲載データにないシリーズ id「${it.series}」`);
      if (!it.comment?.ja || !it.comment?.en) errs.push(`${at}: 編集コメント（comment.ja・comment.en）が必要`);
      if (!MARK[it.type]) { errs.push(`${at}: type は instagram か x`); return; }
      let host = '';
      try { const u = new URL(it.url); host = u.hostname; if (u.protocol !== 'https:') errs.push(`${at}: 投稿の URL は https`); } catch { errs.push(`${at}: 投稿の URL が不正`); }
      if (host && !HOSTS[it.type].includes(host)) errs.push(`${at}: 投稿の URL のホストが ${it.type} ではありません（${host}）`);
      const e = String(it.embed || '');
      if (!e.includes(MARK[it.type])) errs.push(`${at}: 埋め込みHTMLに公式のクラス「${MARK[it.type]}」がありません`);
      if (/<iframe|<img\b|<video|<style|javascript:|\son\w+\s*=/i.test(e)) errs.push(`${at}: 埋め込みHTMLに、公式の生成コードにないはずのタグ・属性があります`);
      for (const m of e.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)) {
        let h = ''; try { h = new URL(m[1].startsWith('//') ? `https:${m[1]}` : m[1]).hostname; } catch { /* 下で不正 */ }
        if (!SCRIPT_HOSTS.includes(h)) errs.push(`${at}: 埋め込みのスクリプトの読み込み先が想定外（${m[1]}）`);
      }
    });
  }
  return errs;
}

// 新しい週が先頭
export const sortWeeks = (weeks) => [...weeks].sort((a, b) => b.weekend.localeCompare(a.weekend));

// ---- 表示 ----
const weekLabel = (w, lang) => C[lang].weekOf(dlabel(w.weekend, lang));
function nextOcc(ctx, id) {
  return ctx.occ.find((o) => o.series.id === id && o.date >= ctx.today && isActive(o));
}

function itemHtml(it, n, ctx, lang) {
  const c = C[lang];
  const s = ctx.series.find((x) => x.id === it.series);
  const o = nextOcc(ctx, it.series);
  const name = nameL(s, lang);
  // 埋め込みHTMLは、公式の生成コードをそのまま <template> に入れる（改変しない）。<template> の中は、読み込まれず・実行もされない。
  // static/picks.js が、画面に入る直前に取り出して挿入する。JavaScript が使えないときは、下の「投稿を開く」リンクで見られる。
  return `<article class="pick" id="pick-${n}">
<p class="pick-n" aria-hidden="true">${n}</p>
<div class="pick-body">
<p class="pick-comment">${esc(it.comment[lang])}</p>
<div class="pick-embed" data-pick-type="${esc(it.type)}"><template class="pick-tpl">${it.embed}</template></div>
<p class="pick-open"><a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(c.open[it.type])} ↗</a></p>
<a class="pick-market" href="/e/${esc(it.series)}/"><span class="pick-market-name">${esc(name)}</span><span class="pick-market-next">${o ? esc(c.next(dlabel(o.date, lang))) : esc(c.noNext)}</span><span class="pick-market-go">${esc(c.market)} →</span></a>
</div>
</article>`;
}

function weekHtml(w, ctx, lang) {
  return `${w.dummy ? `<p class="pick-dummy" role="note">${esc(C[lang].dummy)}</p>` : ''}<div class="picks">${w.items.map((it, i) => itemHtml(it, i + 1, ctx, lang)).join('\n')}</div>`;
}

const noteHtml = (lang) => `<p class="note pick-note"><small>${esc(C[lang].note)}</small></p>`;
const baseCss = ['/picks.css'];
const scripts = ['/picks.js'];

// 一覧：最新週を先頭に、過去週へのリンク
export function picksIndexPage(ctx, lang, pg, NOINDEX) {
  const c = C[lang];
  const weeks = ctx.picks;
  const latest = weeks[0];
  const crumbs = [{ label: c.crumb }];
  const past = weeks.slice(1);
  const body = `<div class="in page">${breadcrumb(crumbs, lang)}<h1>${esc(c.h1)}</h1><p class="lead">${esc(c.lead)}</p>
<section class="picks-sec"><h2 class="sec-h">${esc(c.latest)}：${esc(weekLabel(latest, lang))}</h2>${weekHtml(latest, ctx, lang)}</section>
${past.length ? `<section class="picks-sec"><h2 class="sec-h">${esc(c.past)}</h2><ul class="picks-past">${past.map((w) => `<li><a href="/picks/${w.weekend}/">${esc(c.pastOne(weekLabel(w, lang), w.items.length))}</a></li>`).join('')}</ul></section>` : ''}
${noteHtml(lang)}</div>`;
  return pg(lang, '/picks/', { title: c.title, description: c.description, body, css: baseCss, scripts, head: latest.dummy ? NOINDEX : '', keywords: lang === 'ja' ? ['掘り出し物', 'フリマ', '骨董市', '蚤の市'] : ['flea market finds Japan', 'Japan antique market treasures'] });
}

// 週ごとのページ（アーカイブ）。最新週は、一覧と同じ内容なので noindex（重複を避ける。新しい週が出たら、次のビルドで索引に載る）
export function picksWeekPage(w, ctx, lang, pg, NOINDEX) {
  const c = C[lang];
  const latest = ctx.picks[0].weekend === w.weekend;
  const crumbs = [{ href: '/picks/', label: c.crumb }, { label: weekLabel(w, lang) }];
  const body = `<div class="in page">${breadcrumb(crumbs, lang)}<h1>${esc(c.h1)}：${esc(weekLabel(w, lang))}</h1><p class="lead">${esc(c.lead)}</p>
${weekHtml(w, ctx, lang)}
<p class="pov-links"><a href="/picks/">${esc(c.back)}</a></p>
${noteHtml(lang)}</div>`;
  const title = c.pageTitle(dlabel(w.weekend, lang));
  return pg(lang, `/picks/${w.weekend}/`, { title, description: c.description, body, css: baseCss, scripts, head: latest || w.dummy ? NOINDEX : '' });
}

export const picksPages = (ctx, lang, pg, NOINDEX) => (ctx.picks?.length ? [picksIndexPage(ctx, lang, pg, NOINDEX), ...ctx.picks.map((w) => picksWeekPage(w, ctx, lang, pg, NOINDEX))] : []);

// トップ・今週末ページからの導線（季節特集・滞在日程プランナーと同じ形の帯）
export function picksBand(ctx, lang) {
  if (!ctx.picks?.length) return '';
  const c = C[lang];
  const w = ctx.picks[0];
  const cards = w.items.slice(0, 3).map((it, n) => {
    const s = ctx.series.find((x) => x.id === it.series);
    const o = nextOcc(ctx, it.series);
    return `<a class="pkb-card" href="/picks/#pick-${n + 1}"><span class="pkb-top pkb-c${n + 1}"><span class="pkb-tag">${it.type === 'x' ? 'X' : 'Instagram'}</span><span class="pkb-n" aria-hidden="true">0${n + 1}</span></span><span class="pkb-bd"><b>${esc(nameL(s, lang))}</b><span class="pkb-next">${o ? esc(c.next(dlabel(o.date, lang))) : esc(c.noNext)}</span><span class="pkb-cm">${esc(it.comment[lang])}</span></span></a>`;
  }).join('');
  const more = lang === 'ja' ? `${w.items.length}件すべて見る →` : `See all ${w.items.length} →`;
  const sub = lang === 'ja' ? `${dlabel(w.weekend, 'ja')}の週末｜実際の投稿で見る、今週末の見つけもの（毎週更新）` : `Weekend of ${dlabel(w.weekend, 'en')} | Finds from real visitors’ posts (updated weekly)`;
  return `<section class="in pkb"><div class="pkb-hd"><div><h2>${esc(c.h1)}</h2><p class="pkb-sub">${esc(sub)}</p></div><a class="pkb-all" href="/picks/">${esc(more)}</a></div><div class="pkb-row">${cards}</div></section>`;
}
export function picksLink(ctx, lang) {
  if (!ctx.picks?.length) return '';
  const c = C[lang];
  return `<p class="pov-links picks-link"><a href="/picks/">${esc(c.listLink)} →</a></p>`;
}
