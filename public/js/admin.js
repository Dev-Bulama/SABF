document.addEventListener('submit', (e) => {
  const q = e.target.dataset.confirm;
  if (q && !window.confirm(q)) e.preventDefault();
});
