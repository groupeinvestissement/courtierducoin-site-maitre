(() => {
  const hero = document.querySelector('[data-patrimoine-carousel]');
  if (!hero) return;

  const photos = JSON.parse(hero.querySelector('[data-patrimoine-photos]').textContent);
  const frames = [...hero.querySelectorAll('.patrimoine-photos picture')].map((picture) => ({
    picture, source: picture.querySelector('source'), image: picture.querySelector('img'),
  }));
  const button = hero.querySelector('.patrimoine-pause');
  const label = button.querySelector('[data-carousel-label]');
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const assetDirectory = new URL('.', document.currentScript.src);
  let paused = false;
  let frame = 0;
  let photo = 0;
  let timer;
  let loading = false;

  const canPlay = () => !paused && !document.hidden;

  function schedule(delay = media.matches ? 6500 : 4600) {
    window.clearTimeout(timer);
    if (canPlay() && !loading) timer = window.setTimeout(advance, delay);
  }

  async function advance() {
    if (!canPlay()) return;
    loading = true;
    const nextPhoto = (photo + 1) % photos.length;
    const nextFrame = 1 - frame;
    const { picture, source, image } = frames[nextFrame];
    const stem = photos[nextPhoto];
    let delay;

    try {
      source.srcset = new URL(`${stem}-portrait.webp`, assetDirectory).href;
      image.src = new URL(`${stem}.webp`, assetDirectory).href;
      await image.decode();
      if (!canPlay()) return;
      picture.classList.add('is-current');
      frames[frame].picture.classList.remove('is-current');
      frame = nextFrame;
      photo = nextPhoto;
      hero.dataset.currentSlide = String(photo);
    } catch {
      photo = nextPhoto;
      delay = 1800;
    } finally {
      loading = false;
      schedule(delay);
    }
  }

  function setPaused(value) {
    paused = value;
    button.dataset.paused = String(paused);
    button.setAttribute('aria-label', paused ? button.dataset.resumeLabel : button.dataset.pauseLabel);
    label.textContent = paused ? button.dataset.resumeText : button.dataset.pauseText;
    schedule();
  }

  button.addEventListener('click', () => setPaused(!paused));
  document.addEventListener('visibilitychange', () => schedule());
  media.addEventListener('change', () => schedule());
  button.hidden = false;
  setPaused(paused);
})();
