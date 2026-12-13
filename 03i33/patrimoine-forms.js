(() => {
  const english = document.documentElement.lang.startsWith('en');
  const copy = english ? {
    sending: 'Sending your request…',
    guide: 'Your guide has been emailed. Check your inbox and junk folder.',
    evaluation: 'Your evaluation request has been sent. A confirmation email is on its way.',
    error: 'The request could not be sent. Try again or call Pierre at 514-216-4013.'
  } : {
    sending: 'Envoi de votre demande…',
    guide: 'Votre guide a été envoyé par courriel. Vérifiez votre boîte de réception et vos indésirables.',
    evaluation: 'Votre demande d’évaluation a été transmise. Vous allez recevoir un courriel de confirmation.',
    error: 'L’envoi a échoué. Réessayez ou appelez Pierre au 514-216-4013.'
  };

  const menu = document.querySelector('.rm-menu');
  const nav = document.querySelector('.rm-header nav');
  if (menu && nav) menu.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    menu.setAttribute('aria-expanded', String(open));
  });

  for (const form of document.querySelectorAll('[data-patrimoine-form]')) {
    const kind = form.dataset.patrimoineForm;
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('.form-status');
    const steps = [...form.querySelectorAll('[data-step]')];
    let index = 0;
    let sending = false;
    let sent = false;
    if (crypto.randomUUID) form.elements.submission_id.value = crypto.randomUUID();

    function move(next) {
      index = next;
      steps.forEach((section, position) => { section.hidden = position !== next; });
      steps[next].querySelector('select,input:not([type="hidden"])')?.focus();
    }

    function valid(section) {
      return [...section.querySelectorAll('input,select,textarea')].every(field => field.reportValidity());
    }

    if (steps.length) {
      form.noValidate = true;
      form.querySelectorAll('[data-next]').forEach(control => control.addEventListener('click', () => {
        if (valid(steps[index])) move(index + 1);
      }));
      form.querySelectorAll('[data-previous]').forEach(control => control.addEventListener('click', () => move(index - 1)));
      form.elements.contact_pref.addEventListener('change', () => {
        form.elements.telephone.required = ['phone', 'sms'].includes(form.elements.contact_pref.value);
      });
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (sending || sent) return;
      if (steps.length && !valid(steps[index])) return;
      if (steps.length && index < steps.length - 1) { move(index + 1); return; }
      if (!form.elements.submission_id.value) { status.textContent = copy.error; return; }
      sending = true;
      status.className = 'form-status';
      status.textContent = copy.sending;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      try {
        const payload = new FormData(form);
        if (kind === 'evaluation') {
          const query = new URLSearchParams(location.search);
          for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
            const value = query.get(name)?.trim();
            if (value && value.length <= 120) payload.set(name, value);
          }
        }
        const response = await fetch(form.action, {method: 'POST', body: payload, headers: {Accept: 'application/json'}});
        const result = await response.json();
        if (!response.ok || result.ok !== true || result.delivery !== 'email') throw new Error(result.message || copy.error);
        status.className = 'form-status success';
        status.textContent = copy[kind];
        sent = true;
      } catch (error) {
        status.className = 'form-status error';
        status.textContent = error instanceof SyntaxError || error instanceof TypeError ? copy.error : error.message;
      } finally {
        sending = false;
        button.disabled = sent;
        button.removeAttribute('aria-busy');
      }
    });
  }
})();
