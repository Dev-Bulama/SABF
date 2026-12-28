document.documentElement.classList.add('js');
const button = document.querySelector('.menu');
button.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  button.setAttribute('aria-expanded', open);
});

// Home slider: moves by itself, and stops for people who prefer less motion,
// while the pointer or keyboard is on it, and when paused.
const slider = document.querySelector('.slider');
const controls = slider && slider.querySelector('.controls');
if (controls) {
  const track = slider.querySelector('.track');
  const slides = [...track.children];
  const dots = [...controls.querySelectorAll('.dot')];
  const pause = controls.querySelector('.pause');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = calm;
  let resting = false;
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  const mark = () => {
    dots.forEach((d, i) => (i === current() ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    slides.forEach((s, i) => { s.inert = i !== current(); });
  };
  const label = () => { pause.textContent = paused ? 'Play' : 'Pause'; };
  controls.hidden = false;
  dots.forEach((d, i) => d.addEventListener('click', () => { paused = true; label(); go(i); }));
  pause.addEventListener('click', () => { paused = !paused; label(); });
  track.addEventListener('scroll', mark, { passive: true });
  window.addEventListener('resize', () => track.scrollTo({ left: current() * track.clientWidth, behavior: 'auto' }));
  for (const [on, off] of [['pointerenter', 'pointerleave'], ['focusin', 'focusout']]) {
    track.addEventListener(on, () => { resting = true; });
    track.addEventListener(off, () => { resting = false; });
  }
  setInterval(() => { if (!paused && !resting && !document.hidden) go((current() + 1) % slides.length); }, 6000);
  mark();
  label();
}

// Gallery: videos load only when asked for, photos open larger.
document.addEventListener('click', (e) => {
  const video = e.target.closest('[data-embed]');
  if (video) {
    e.preventDefault();
    const frame = document.createElement('iframe');
    Object.assign(frame, { src: video.dataset.embed, title: video.dataset.title, allowFullscreen: true, allow: 'autoplay; encrypted-media; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin' });
    video.replaceWith(frame);
    return;
  }
  const photo = e.target.closest('.zoom');
  if (!photo || e.ctrlKey || e.metaKey || !window.HTMLDialogElement) return;
  e.preventDefault();
  const box = document.createElement('dialog');
  const img = document.createElement('img');
  const close = document.createElement('button');
  img.src = photo.href;
  img.alt = photo.querySelector('img').alt;
  close.className = 'btn';
  close.textContent = 'Close';
  box.append(img, close);
  document.body.append(box);
  box.addEventListener('click', (ev) => { if (ev.target !== img) box.close(); });
  box.addEventListener('close', () => { box.remove(); photo.focus(); });
  box.showModal();
});

// Donation form: only show ways to pay that work in the chosen currency.
const give = document.getElementById('give');
if (give) {
  const update = () => {
    const choices = [...give.querySelectorAll('.choice')];
    for (const c of choices) {
      const ok = c.dataset.currencies.split(' ').includes(give.currency.value);
      c.hidden = !ok;
      c.querySelector('input').disabled = !ok;
    }
    if (!choices.some((c) => !c.hidden && c.querySelector('input').checked)) {
      const first = choices.find((c) => !c.hidden);
      if (first) first.querySelector('input').checked = true;
    }
  };
  give.currency.addEventListener('change', update);
  update();
}
