// 各ゲームの左上に「RYO LAB に戻る」を出す。普段は隠し、マウスを画面上端に近づけたときだけ現れる（ゲームの操作を邪魔しない）
(() => {
  const home = location.pathname.replace(/games\/.*$/, '') + '#arcade';
  const a = document.createElement('a');
  a.href = home; a.textContent = '← RYO LAB'; a.setAttribute('aria-label', 'RYO LAB のトップに戻る');
  Object.assign(a.style, {
    position: 'fixed', left: '50%', top: '10px', zIndex: 2147483647, transform: 'translate(-50%, -150%)', opacity: '0',
    padding: '8px 16px', borderRadius: '999px', background: 'rgba(10,10,10,.82)', color: '#f2ede4', border: '1px solid rgba(242,237,228,.25)',
    font: "500 12px/1 'JetBrains Mono', ui-monospace, monospace", letterSpacing: '.08em', textDecoration: 'none',
    backdropFilter: 'blur(8px)', transition: 'transform .25s cubic-bezier(.22,1,.36,1), opacity .25s', pointerEvents: 'none',
  });
  const show = (on) => { a.style.transform = on ? 'translate(-50%, 0)' : 'translate(-50%, -150%)'; a.style.opacity = on ? '1' : '0'; a.style.pointerEvents = on ? 'auto' : 'none'; };
  let t = 0;
  addEventListener('mousemove', (e) => { const near = e.clientY < 56; if (near) { clearTimeout(t); show(true); } else if (!a.matches(':hover')) { clearTimeout(t); t = setTimeout(() => show(false), 600); } }, { passive: true });
  a.addEventListener('focus', () => show(true)); a.addEventListener('blur', () => show(false));
  const add = () => document.body.appendChild(a);
  if (document.body) add(); else addEventListener('DOMContentLoaded', add);
})();
