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

// Direct download: start the file from our own /download/... address and show the install steps.
(() => {
  const banner = document.getElementById('dl-started');
  if (!banner) return;
  const start = (os) => {
    const url = '/download/' + (os === 'windows' ? 'windows' : 'mac');
    banner.hidden = false;
    document.getElementById('dl-again').href = url;
    const card = document.getElementById(os === 'windows' ? 'windows' : 'mac');
    if (card) { card.classList.add('in', 'picked'); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return url;
  };
  const get = new URLSearchParams(location.search).get('get');
  if (get === 'mac' || get === 'windows') setTimeout(() => { location.href = start(get); }, 350);
  document.querySelectorAll('[data-get]').forEach((a) => a.addEventListener('click', () => start(a.dataset.get)));
})();
