(() => {
  "use strict";
  for (const player of document.querySelectorAll("[data-accueil-player]")) {
    const video = player.querySelector("[data-accueil-video]");
    const button = player.querySelector("[data-accueil-play]");
    if (!video || !button || typeof video.play !== "function") continue;
    function showControls() {
      video.controls = true;
      button.hidden = true;
    }
    button.addEventListener("click", () => {
      showControls();
      video.focus({ preventScroll: true });
      video.play().catch(() => { /* Native controls allow another playback attempt. */ });
    });
    video.addEventListener("play", showControls, { once: true });
    video.controls = false;
    button.hidden = false;
  }
})();
