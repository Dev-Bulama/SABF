document.documentElement.classList.add('js');
const button = document.querySelector('.menu');
button.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  button.setAttribute('aria-expanded', open);
});
