(() => {
  for (const form of document.querySelectorAll('form[data-patrimoine-guide]')) {
    if (form.dataset.patrimoineReady === 'true') continue;
    const language = form.elements.langue;
    const requestId = form.elements.submission_id;
    const status = form.querySelector('.form-status');
    const button = form.querySelector('button[type="submit"]');
    if (!language || !requestId || !status || !button) continue;
    form.dataset.patrimoineReady = 'true';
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
      let failureMessage = failed;
      try {
        const response = await fetch(form.action, {
          method: 'POST', body: new FormData(form),
          headers: {Accept: 'application/json'}, credentials: 'same-origin'
        });
        const data = await response.json();
        if (!response.ok || !data || data.ok !== true || data.delivery !== 'email') {
          if (typeof data?.message === 'string' && data.message) failureMessage = data.message;
          throw new Error('REQUEST_FAILED');
        }
        status.textContent = en
          ? 'Thank you. Your plex and income property guide has been sent by email. Please check your inbox and junk folder.'
          : 'Merci. Votre guide Patrimoine a été envoyé par courriel. Vérifiez votre boîte de réception et vos indésirables.';
        status.className = 'form-status success';
      } catch {
        status.textContent = failureMessage;
        status.className = 'form-status error';
        button.disabled = false;
      } finally {
        button.removeAttribute('aria-busy');
      }
    }, true);
  }
})();
