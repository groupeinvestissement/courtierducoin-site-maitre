(() => {
  const english = document.documentElement.lang.startsWith("en");
  const menu = document.querySelector(".rm-menu");
  const nav = document.querySelector(".rm-header nav");
  const hero = document.querySelector("[data-sector-hero]");
  const video = hero.querySelector("[data-sector-hero-video]");
  const mobile = matchMedia("(max-width: 900px), (orientation: portrait)");
  const motion = document.createElement("button");
  motion.type = "button";
  motion.className = "sector-hero__motion-control";
  motion.hidden = true;
  hero.append(motion);
  let manualPause = false;

  menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(nav.classList.toggle("is-open")));
  });
  nav.addEventListener("click", event => {
    if (!event.target.closest("a")) return;
    nav.classList.remove("is-open");
    menu.setAttribute("aria-expanded", "false");
  });

  function updateMotionButton() {
    motion.hidden = false;
    motion.textContent = video.paused
      ? (english ? "Play background video" : "Lire la vidéo d’arrière-plan")
      : (english ? "Pause background video" : "Mettre la vidéo en pause");
  }

  function selectSource() {
    const source = mobile.matches ? hero.dataset.mobileVideo : hero.dataset.desktopVideo;
    const expected = new URL(source, document.baseURI).href;
    if (video.currentSrc && video.currentSrc !== expected) video.src = source;
  }

  function playBackground() {
    if (manualPause || !video.paused) return;
    video.muted = true;
    const playback = video.play();
    if (playback) playback.catch(updateMotionButton);
  }

  function showVideo() {
    video.classList.add("is-ready");
    updateMotionButton();
  }

  video.addEventListener("loadedmetadata", selectSource);
  video.addEventListener("playing", showVideo);
  video.addEventListener("pause", updateMotionButton);
  video.addEventListener("error", updateMotionButton);
  motion.addEventListener("click", () => {
    manualPause = !video.paused;
    video.autoplay = !manualPause;
    if (manualPause) video.pause();
    else playBackground();
    updateMotionButton();
  });
  mobile.addEventListener("change", () => {
    selectSource();
    playBackground();
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) playBackground();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") playBackground();
  });

  selectSource();
  if (video.paused) playBackground();
  else showVideo();


  const analysis = document.querySelector("[data-succession-analysis]");
  const status = analysis.querySelector(".form-status");
  const button = analysis.querySelector('button[type="submit"]');
  analysis.elements.submission_id.value = crypto.randomUUID();
  const labels = english ? {
    sending: "Sending…", success: "Thank you. Your request has been sent.",
    failure: "Your request could not be sent. Please try again or call Pierre at 514 216-4013.",
  } : {
    sending: "Envoi en cours…", success: "Merci. Votre demande a été transmise.",
    failure: "Votre demande n’a pas pu être envoyée. Réessayez ou appelez Pierre au 514 216-4013.",
  };
  for (const next of analysis.querySelectorAll("[data-next]")) {
    next.addEventListener("click", () => {
      const step = next.closest("[data-step]");
      if (![...step.querySelectorAll("input, select")].every(input => input.reportValidity())) return;
      step.hidden = true;
      const following = step.nextElementSibling;
      following.hidden = false;
      following.querySelector("input, select").focus();
    });
  }
  analysis.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled || !analysis.reportValidity()) return;
    button.disabled = true;
    status.textContent = labels.sending;
    try {
      const response = await fetch(analysis.action, {
        method: "POST", body: new FormData(analysis), headers: {Accept: "application/json"},
        credentials: "same-origin",
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error("Submission failed");
      status.textContent = labels.success;
    } catch {
      status.textContent = labels.failure;
      button.disabled = false;
    }
  });
})();
