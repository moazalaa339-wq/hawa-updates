/* سكرول الأقسام: يفضل مكانه بعد إعادة الرسم، والعجلة ما تتخطفش */
(function () {
  const pos = new Map();
  const scrollable = el => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);
  let user = 0;
  ['wheel', 'touchstart', 'pointerdown'].forEach(n => addEventListener(n, () => { user = Date.now(); }, { capture: true, passive: true }));
  addEventListener('scroll', e => { const t = e.target; if (t && t.nodeType === 1 && Date.now() - user < 1500) pos.set(t, t.scrollTop); }, true);
  addEventListener('wheel', e => {
    for (let n = e.target; n && n.nodeType === 1 && n !== document.body; n = n.parentElement)
      if (scrollable(n)) { e.stopImmediatePropagation(); return; }
  }, { capture: true, passive: true });
  let queued = false;
  new MutationObserver(() => {
    if (queued || !pos.size) return; queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (Date.now() - user < 250) return;
      pos.forEach((v, el) => {
        if (!el.isConnected) pos.delete(el);
        else if (v && el.scrollTop === 0 && el.scrollHeight > el.clientHeight + 1) el.scrollTop = v;
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  const st = document.createElement('style'); st.textContent = 'textarea{overscroll-behavior:contain;scroll-behavior:auto}'; document.head.appendChild(st);
})();
