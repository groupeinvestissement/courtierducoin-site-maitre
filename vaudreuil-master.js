(() => {
  const forms = [...document.querySelectorAll('form[action="/api/contact.php"]')];
  const params = new URLSearchParams(location.search);
  const campaignKeys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','fbclid'];
  const canonicalUrl = document.querySelector('link[rel="canonical"]')?.href || `${location.origin}${location.pathname}`;
  const now = () => new Date().toISOString();
  const store = sessionStorage;
  const setOnce = (key, value) => { if (value && !store.getItem(key)) store.setItem(key, value); };
  const pageEntry = params.get('entry');
  setOnce('cdc_first_touch_url', location.href);
  setOnce('cdc_first_touch_timestamp', now());
  setOnce('cdc_entry_host', pageEntry?.startsWith('vs-') ? 'vaudreuil-soulanges.courtierducoin.ca' : location.host);
  setOnce('cdc_entry_path', pageEntry?.startsWith('vs-') ? `/${pageEntry.slice(3).replace('universal','')}` : location.pathname);
  campaignKeys.forEach((key) => setOnce(`cdc_first_${key}`, params.get(key) || ''));
  campaignKeys.forEach((key) => { if (params.get(key)) store.setItem(`cdc_last_${key}`, params.get(key)); });

  window.dataLayer = window.dataLayer || [];
  const track = (event, form) => window.dataLayer.push({
    event,
    region: 'Vaudreuil-Soulanges',
    page: document.body.dataset.publicPage || '',
    campaign_code: document.body.dataset.campaignCode || '',
    form_id: form?.dataset.sourceKey || ''
  });

  const hidden = (form, name, value) => {
    let input = form.elements[name];
    if (!input) {
      input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      form.append(input);
    }
    input.value = value || '';
  };

  const enrich = (form) => {
    const sourceKey = form.dataset.sourceKey;
    if (!sourceKey) return false;
    hidden(form, 'source_key', sourceKey);
    hidden(form, 'form_id', sourceKey);
    hidden(form, 'submission_id', crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
    hidden(form, 'landing_url', location.href.split('#')[0]);
    hidden(form, 'canonical_url', canonicalUrl);
    hidden(form, 'entry_host', store.getItem('cdc_entry_host') || location.host);
    hidden(form, 'entry_path', store.getItem('cdc_entry_path') || location.pathname);
    hidden(form, 'first_touch_url', store.getItem('cdc_first_touch_url') || location.href);
    hidden(form, 'first_touch_timestamp', store.getItem('cdc_first_touch_timestamp') || now());
    hidden(form, 'last_touch_url', location.href);
    hidden(form, 'last_touch_timestamp', now());
    hidden(form, 'referrer', document.referrer);
    campaignKeys.forEach((key) => {
      hidden(form, key, params.get(key) || store.getItem(`cdc_last_${key}`) || '');
      hidden(form, `first_${key}`, store.getItem(`cdc_first_${key}`) || '');
    });
    return true;
  };

  const splitCombinedContact = (form) => {
    const combined = form.elements.contact?.value?.trim();
    if (!combined) return;
    const isEmail = combined.includes('@');
    if (form.elements.courriel) form.elements.courriel.value = isEmail ? combined : '';
    if (form.elements.telephone) form.elements.telephone.value = isEmail ? '' : combined;
  };

  forms.forEach((form) => {
    if (!enrich(form)) {
      form.addEventListener('submit', (event) => event.preventDefault());
      return;
    }
    let started = false;
    form.addEventListener('input', () => {
      if (!started) { started = true; track('form_start', form); }
    });
    form.querySelectorAll('[data-next]').forEach((button, index) => button.addEventListener('click', () => {
      const section = button.closest('section');
      if (![...section.querySelectorAll('[required]')].every((field) => field.reportValidity())) return;
      section.hidden = true;
      const next = form.querySelector(`[data-step="${index + 2}"]`);
      if (next) next.hidden = false;
      track('form_step_complete', form);
    }));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      splitCombinedContact(form);
      enrich(form);
      const status = form.querySelector('.form-status');
      const phone = form.elements.telephone?.value?.trim();
      const email = form.elements.courriel?.value?.trim();
      if (!phone && !email) {
        status.textContent = 'Ajoutez au moins un téléphone ou un courriel.';
        status.className = 'form-status error';
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      status.textContent = 'Envoi en cours…';
      try {
        const response = await fetch(form.action, {method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'}});
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Erreur');
        status.textContent = 'Merci. Votre demande a bien été transmise.';
        status.className = 'form-status success';
        track(form.classList.contains('rm-mini-form') ? 'guide_request_success' : 'form_submit_success', form);
      } catch {
        status.textContent = 'Votre demande n’a pas pu être envoyée. Vous pouvez réessayer ou appeler/texter Pierre au 514 216-4013.';
        status.className = 'form-status error';
        button.disabled = false;
        button.removeAttribute('aria-busy');
        track('form_submit_error', form);
      }
    });
  });

  document.querySelectorAll('a[href^="tel:"]').forEach((link) => link.addEventListener('click', () => track('phone_click')));
  document.querySelectorAll('a[href^="sms:"]').forEach((link) => link.addEventListener('click', () => track('sms_click')));
  document.querySelectorAll('[data-home-video],[data-investor-video],[data-video]').forEach((video) => video.addEventListener('click', () => track('video_start')));

  const getPath = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
  const renderStat = (element, value) => {
    if (value === null || value === undefined) { element.textContent = document.documentElement.lang.toLowerCase().startsWith('en') ? 'Q3 data not published' : 'Donnée T3 non publiée'; return; }
    const formatted = new Intl.NumberFormat('fr-CA').format(value).replace(/\u00a0/g, ' ');
    element.textContent = element.dataset.format === 'currency' ? `${formatted} $` : element.dataset.format === 'days' ? `${formatted} jours` : formatted;
  };
  if (document.querySelector('[data-market-stat]')) {
    fetch('/data/vaudreuil-soulanges-market.json', {credentials: 'same-origin'})
      .then((response) => { if (!response.ok) throw new Error('market'); return response.json(); })
      .then((market) => document.querySelectorAll('[data-market-stat]').forEach((element) => renderStat(element, getPath(market, element.dataset.marketStat))))
      .catch(() => document.querySelectorAll('[data-market-stat]').forEach((element) => { element.textContent = 'Donnée temporairement indisponible'; }));
  }
})();
