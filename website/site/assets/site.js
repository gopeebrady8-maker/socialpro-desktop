// Reveal sections as they scroll in, tilt the hero cards with the mouse, and point download buttons at the right file.
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.reveal, .mock').forEach((el) => io.observe(el));

const stage = document.querySelector('.stage');
if (stage && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  addEventListener('mousemove', (e) => {
    const x = (e.clientX / innerWidth - 0.5) * 18, y = (e.clientY / innerHeight - 0.5) * 18;
    stage.style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
  }, { passive: true });
}

// Highlight the download for the visitor's computer.
const isWin = /Windows/i.test(navigator.userAgent);
document.querySelectorAll('[data-os]').forEach((a) => {
  if ((a.dataset.os === 'win') === isWin) a.classList.add('btn-cherry'), a.classList.remove('btn-line');
});
