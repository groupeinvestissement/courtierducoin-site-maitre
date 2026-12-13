(() => {
  for (const form of document.querySelectorAll('form[data-resource-request]')) {
    if (form.dataset.resourceReady === 'true') continue;
    form.dataset.resourceReady = 'true';
    const en = form.elements.langue.value === 'English';
    const status = form.querySelector('.form-status');
    const button = form.querySelector('button[type="submit"]');
    const requestId = form.elements.submission_id;
    requestId.value = crypto.randomUUID();
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (button.disabled || !form.reportValidity()) return;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      status.className = 'form-status';
      status.textContent = en ? 'Sending…' : 'Envoi en cours…';
      try {
        const response = await fetch(form.action, {method:'POST', body:new FormData(form), headers:{Accept:'application/json'}, credentials:'same-origin'});
        const data = await response.json();
        if (!response.ok || data.ok !== true) throw new Error(data.message || '');
        status.textContent = data.delivery === 'email'
          ? (en ? 'Thank you. Your confidential plan has been sent by email. Please check your inbox and junk folder.' : 'Merci. Votre plan confidentiel a été envoyé par courriel. Vérifiez votre boîte de réception et vos indésirables.')
          : (en ? 'Thank you. You can download your seller guide below.' : 'Merci. Vous pouvez télécharger votre guide vendeur ci-dessous.');
        status.className = 'form-status success';
      } catch (error) {
        status.textContent = error.message || (en ? 'Your request could not be completed. Please try again or call Pierre at 514-216-4013.' : 'Votre demande n’a pas pu être complétée. Réessayez ou appelez Pierre au 514-216-4013.');
        status.className = 'form-status error';
        button.disabled = false;
      } finally {
        button.removeAttribute('aria-busy');
      }
    }, true);
  }
})();
