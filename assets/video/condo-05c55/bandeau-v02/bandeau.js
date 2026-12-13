(() => {
  'use strict';
  const hero = document.querySelector('[data-condo-hero]');
  if (!hero) return;
  const video = hero.querySelector('[data-sector-hero-video]');
  const button = hero.querySelector('[data-condo-motion]');
  let paused = false;

  function update() {
    hero.classList.toggle('is-condo-paused', paused);
    button.textContent = paused ? button.dataset.playText : button.dataset.pauseText;
    button.setAttribute('aria-label', paused ? button.dataset.playLabel : button.dataset.pauseLabel);
  }

  video.addEventListener('playing', () => video.classList.add('is-ready'));
  for (const event of ['error', 'stalled', 'emptied']) {
    video.addEventListener(event, () => video.classList.remove('is-ready'));
  }
  if (!video.paused && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) video.classList.add('is-ready');

  function play() {
    video.play().catch(() => video.classList.remove('is-ready'));
  }

  button.addEventListener('click', () => {
    paused = !paused;
    update();
    if (paused) video.pause();
    else play();
  });

  update();
  button.hidden = false;
  play();
})();
