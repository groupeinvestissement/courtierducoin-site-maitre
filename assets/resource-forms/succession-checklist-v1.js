(() => {
  for (const form of document.querySelectorAll('form[data-succession-checklist]')) {
    if (form.dataset.successionReady === 'true') continue;
    const language = form.elements.langue;
    const requestId = form.elements.submission_id;
    const status = form.querySelector('.form-status');
    const button = form.querySelector('button[type="submit"]');
    if (!language || !requestId || !status || !button) continue;
    form.dataset.successionReady = 'true';
    const en = language.value === 'English';
    requestId.value = crypto.randomUUID();
    const failed = en
      ? 'Your request could not be completed. Please try again or call Pierre at 514-216-4013.'
      : 'Votre demande n’a pas pu être complétée. Réessayez ou appelez Pierre au 514-216-4013.';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (button.disabled || !form.reportValidity()) return;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      status.className = 'form-status';
      status.textContent = en ? 'Sending…' : 'Envoi en cours…';
      try {
        const response = await fetch(form.action, {
          method: 'POST', body: new FormData(form),
          headers: {Accept: 'application/json'}, credentials: 'same-origin'
        });
        const data = await response.json();
        if (!response.ok || data.ok !== true || data.delivery !== 'email') {
          throw new Error(data.message || failed);
        }
        status.textContent = en
          ? 'Thank you. Your estate checklist has been sent by email. Please check your inbox and junk folder.'
          : 'Merci. Votre checklist Succession a été envoyée par courriel. Vérifiez votre boîte de réception et vos indésirables.';
        status.className = 'form-status success';
      } catch (error) {
        status.textContent = error.message || failed;
        status.className = 'form-status error';
        button.disabled = false;
      } finally {
        button.removeAttribute('aria-busy');
      }
    }, true);
  }
})();
