// Shared by every page: header state, mobile menu, scroll reveals.
(() => {
  // Never run inside somebody else's frame (the camera page must not be click-jacked).
  if (window.top !== window.self) {
    document.documentElement.classList.add('framed');
    throw new Error('This page cannot be shown inside a frame.');
  }
  const doc = document.documentElement;
  doc.classList.add('js');
  const header = document.querySelector('.nav');
  const bar = document.querySelector('.scrollbar');
  const onScroll = () => {
    header?.classList.toggle('solid', scrollY > 20);
    if (bar) bar.style.transform = `scaleX(${scrollY / Math.max(1, doc.scrollHeight - innerHeight)})`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  toggle?.addEventListener('click', () => {
    const open = !links.classList.contains('open');
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  links?.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
      links.classList.remove('open');
      toggle?.setAttribute('aria-expanded', 'false');
    }
  });

  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      seen.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((node, i) => {
    node.style.setProperty('--d', `${(i % 4) * 70}ms`);
    seen.observe(node);
  });
})();
