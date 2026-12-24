/* 今週の掘り出し物：Instagram・X の公式の埋め込みを、画面に入る直前まで読み込まない。
   埋め込みHTML（公式が生成したコード）は <template> に入れてあり、ここで取り出して挿入するだけ（中身は改変しない）。
   外部スクリプトは、同じものを1回だけ読み込む。 */
(function () {
  var loaded = {};
  function process(type, el) {
    try {
      if (type === 'instagram' && window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
      if (type === 'x' && window.twttr && window.twttr.widgets) window.twttr.widgets.load(el);
    } catch (e) { /* 埋め込みの描画に失敗しても、下の「投稿を開く」リンクで見られる */ }
  }
  function mount(el) {
    var tpl = el.querySelector('template.pick-tpl');
    if (!tpl || el.getAttribute('data-mounted')) return;
    el.setAttribute('data-mounted', '1');
    var type = el.getAttribute('data-pick-type');
    var frag = tpl.content.cloneNode(true);
    var scripts = Array.prototype.slice.call(frag.querySelectorAll('script'));
    scripts.forEach(function (s) { s.parentNode.removeChild(s); });
    el.appendChild(frag);
    scripts.forEach(function (s) {
      var src = s.getAttribute('src');
      if (!src) return;
      if (src.indexOf('//') === 0) src = 'https:' + src;
      if (loaded[src]) { process(type, el); return; }
      var n = document.createElement('script');
      n.async = true; n.src = src;
      if (s.getAttribute('charset')) n.charset = s.getAttribute('charset');
      n.onload = function () { process(type, el); };
      loaded[src] = n;
      document.body.appendChild(n);
    });
    process(type, el);
  }
  var els = Array.prototype.slice.call(document.querySelectorAll('.pick-embed'));
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { window.addEventListener('load', function () { els.forEach(mount); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); mount(e.target); } });
  }, { rootMargin: '300px 0px' });
  els.forEach(function (el) { io.observe(el); });
})();
