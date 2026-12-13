(() => {
  const menu = document.querySelector('.rm-menu');
  menu?.addEventListener('click', () => {
    const nav = document.querySelector('.rm-header nav');
    const open = nav.classList.toggle('is-open');
    menu.setAttribute('aria-expanded', String(open));
  });

  const form = document.querySelector('form[data-condo-universel]');
  if (!form) return;
  const english = document.documentElement.lang.startsWith('en');
  const message = english ? {
    missing: 'Add at least a phone number or an email address.',
    sending: 'Sending…',
    success: 'Thank you. Your request has been sent.',
    error: 'Please try again, or call or text Pierre at 514 216-4013.',
  } : {
    missing: 'Ajoutez un téléphone ou un courriel.',
    sending: 'Envoi en cours…',
    success: 'Merci. Votre demande a bien été transmise.',
    error: 'Vous pouvez réessayer, ou appeler ou texter Pierre au 514 216-4013.',
  };

  const steps = [...form.querySelectorAll('[data-step]')];
  for (const [index, step] of steps.entries()) {
    step.querySelector('[data-next]')?.addEventListener('click', () => {
      if (![...step.querySelectorAll('[required]')].every(field => field.reportValidity())) return;
      const next = steps[index + 1];
      step.hidden = true;
      next.hidden = false;
      next.querySelector('input, select')?.focus();
    });
  }

  const status = form.querySelector('.form-status');
  const button = form.querySelector('button[type="submit"]');
  const url = new URL(location.href);
  url.hash = '';
  const campaign = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
  const canonical = document.querySelector('link[rel="canonical"]').href;

  let submissionId;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    if (!data.get('telephone')?.trim() && !data.get('courriel')?.trim()) {
      status.textContent = message.missing;
      status.className = 'form-status error';
      form.elements.telephone.focus();
      return;
    }
    for (const key of campaign) {
      if (url.searchParams.has(key)) data.set(key, url.searchParams.get(key));
    }
    submissionId ??= crypto.randomUUID();
    data.set('submission_id', submissionId);
    data.set('landing_url', url.href);
    data.set('canonical_url', canonical);
    data.set('entry_host', url.host);
    data.set('entry_path', url.pathname);
    data.set('first_touch_url', url.href);
    data.set('last_touch_url', url.href);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    status.textContent = message.sending;
    status.className = 'form-status';
    try {
      const response = await fetch(form.action, {method: 'POST', body: data, headers: {Accept: 'application/json'}});
      const result = await response.json();
      if (!response.ok || (result.ok !== true && result.success !== true)) throw new Error('Form response');
      status.textContent = message.success;
      status.classList.add('success');
    } catch {
      status.textContent = message.error;
      status.classList.add('error');
      button.disabled = false;
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
})();
