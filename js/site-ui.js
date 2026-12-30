/* Lightweight site-wide polish; product and Supabase logic remains in app.js. */
(() => {
  'use strict';
  const header = document.querySelector('header');
  const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 12);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  const candidates = document.querySelectorAll('main section, .product-card, footer .footer-grid > div');
  candidates.forEach((node, index) => {
    if (node.matches('.home-hero')) return;
    node.classList.add('js-reveal');
    node.style.transitionDelay = `${Math.min(index % 4, 3) * 55}ms`;
  });
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -35px 0px' });
    document.querySelectorAll('.js-reveal').forEach(node => observer.observe(node));
  } else {
    document.querySelectorAll('.js-reveal').forEach(node => node.classList.add('is-visible'));
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.mobile-menu-toggle');
  const nav = document.querySelector('.atelier-header .nav-links');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '×' : '☰';
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = '☰';
  }));
});
