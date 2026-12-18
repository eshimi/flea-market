// 季節特集（/seasonal/・/ja/seasonal/）の設定と抽出。
// 次の季節（桜・夏祭り・ハロウィンなど）に転用するときは、SEASON の中身（terms・見出し・文言）を差し替えるだけでよい。
// 抽出は、掲載データ（公式の情報から書いた項目）に季節の語が含まれる開催だけ。推測で季節イベントとは書かない。
export const SEASON = {
  id: 'winter-holidays',
  // 公式の記載（名前・説明・開催のきまり・開催回の注記）にこの語があるものを載せる（大文字小文字は区別しない）
  terms: ['クリスマス', 'Xmas', '年末', '年越し', '初市', '新春', 'お正月'],
  days: 30, // 今日から何日先まで
  ja: {
    h1: 'クリスマス・年末年始のフリーマーケット／蚤の市',
    title: 'クリスマス・年末年始のフリーマーケット／蚤の市｜今後30日の開催一覧',
    description: (n) => `名前・説明にクリスマス・年末・年越し・初市・新春・お正月の語がある、今後30日のフリーマーケット・蚤の市・マルシェ（${n}件）。公式ページで確認した情報だけを掲載します。`,
    lead: (n) => `開催の名前・説明に「クリスマス」「年末」「年越し」「初市」「新春」「お正月」などの語がある催しを、今後30日分まとめました（${n}件）。掲載データにその語がある開催だけを自動で抽出しています。日時・会場は、各開催ページの公式の出典で確認してください。`,
    thisWeekend: '今週末の開催',
    later: '今後30日の開催（日付順）',
    empty: '現在、掲載データに季節の語がある開催はありません。',
    crumb: '季節特集',
    termsNote: (t) => `抽出する語：${t.join('・')}`,
    link: 'クリスマス・年末年始のフリマ／蚤の市',
    linkSub: (n) => `${n}件`,
    keywords: ['クリスマス', '年末', '年越し', '初市', '新春', 'お正月'],
  },
  en: {
    h1: 'Christmas & New Year Flea Markets in Japan',
    title: 'Christmas & New Year Flea Markets in Japan: Next 30 Days',
    description: (n) => `${n} flea markets, antique fairs and marches in the next 30 days whose official listing mentions Christmas, year-end, New Year or hatsuichi. Only facts from official pages.`,
    lead: (n) => `${n} events in the next 30 days whose name or description mentions Christmas, year-end, New Year’s Eve, hatsuichi (first market of the year) or New Year. They are picked automatically from our listings; check each event page for the official source and the time and place.`,
    thisWeekend: 'This weekend',
    later: 'Next 30 days (by date)',
    empty: 'No listing currently mentions a seasonal term.',
    crumb: 'Seasonal',
    termsNote: (t) => `Matched terms (Japanese): ${t.join(', ')}`,
    link: 'Christmas & New Year flea markets',
    linkSub: (n) => `${n} events`,
    keywords: ['Christmas flea market Japan', 'New Year market Japan', 'hatsuichi'],
  },
};

const norm = (s) => String(s || '').normalize('NFKC').toLowerCase();
export function seasonalText(o) {
  const s = o.series;
  return norm([s.name, s.summary, s.recurrence?.text, o.note].join('\n'));
}
export function matchesSeason(o, season = SEASON) {
  const t = seasonalText(o);
  return season.terms.some((w) => t.includes(norm(w)));
}
// 今日から days 日以内の、有効な（中止・延期でない）季節の開催。今週末のものを先頭、残りは日付順
export function seasonalLists(occ, today, weekend, addDays, isActive, season = SEASON) {
  const end = addDays(today, season.days);
  const all = occ.filter((o) => o.date >= today && o.date <= end && isActive(o) && matchesSeason(o, season));
  const wk = all.filter((o) => weekend.includes(o.date));
  const rest = all.filter((o) => !weekend.includes(o.date));
  return { all, wk, rest };
}
