document.addEventListener('submit', (e) => {
  const q = e.target.dataset.confirm;
  if (q && !window.confirm(q)) e.preventDefault();
});

// On phones the links stay closed until Menu is pressed. Without JavaScript they stay visible.
const menu = document.querySelector('.menu');
if (menu) {
  const nav = menu.closest('.side');
  const toggle = (open) => {
    nav.classList.toggle('closed', !open);
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
  };
  menu.hidden = false;
  toggle(false);
  menu.addEventListener('click', () => toggle(nav.classList.contains('closed')));
  nav.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !nav.classList.contains('closed')) { toggle(false); menu.focus(); }
  });
}
