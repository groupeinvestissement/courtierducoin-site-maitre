(() => {
  'use strict';

  const page = document.body;
  const local = page.dataset.preview === 'true';
  const english = document.documentElement.lang.startsWith('en');
  const query = new URLSearchParams(location.search);
  const analysis = document.querySelector('.progress-form');
  const nav = document.querySelector('.rm-header nav');
  const menu = document.querySelector('.rm-menu');
  const campaignKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];

  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', String(nav.classList.toggle('is-open')));
  });
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      nav.classList.remove('is-open');
      menu.setAttribute('aria-expanded', 'false');
    }
  });
  document.querySelectorAll('a[data-language-switch]').forEach((link) => {
    link.search = location.search;
    const alternateAnalysis = english ? '#analyse' : '#analysis';
    if (['#analyse', '#analysis'].includes(location.hash)) link.hash = alternateAnalysis;
    if (location.hash === '#guide') link.hash = '#guide';
  });
  window.addEventListener('hashchange', () => {
    document.querySelectorAll('a[data-language-switch]').forEach((link) => {
      if (location.hash === '#guide') link.hash = '#guide';
      else if (['#analyse', '#analysis'].includes(location.hash)) link.hash = english ? '#analyse' : '#analysis';
      else link.hash = '';
    });
  });

  const status = (form, message, kind = '') => {
    const element = form.querySelector('.form-status');
    element.textContent = message;
    element.className = kind ? `form-status ${kind}` : 'form-status';
  };
  const track = (event, form) => {
    window.cdcEventLog = window.cdcEventLog || [];
    window.cdcEventLog.push({event, region: page.dataset.regionName, page: page.dataset.publicPage,
      campaign_code: page.dataset.campaignCode, form_id: form?.elements.form_id.value || ''});
  };

  analysis.addEventListener('input', () => track('form_start', analysis), {once: true});
  analysis.querySelectorAll('[data-next]').forEach((button) => {
    button.addEventListener('click', () => {
      const current = button.closest('[data-step]');
      const fields = [...current.querySelectorAll('input, select, textarea')];
      if (!fields.every((field) => field.reportValidity())) return;
      current.hidden = true;
      const next = current.nextElementSibling;
      next.hidden = false;
      next.querySelector('input, select, textarea')?.focus();
      track('form_step_complete', analysis);
    });
  });
  analysis.addEventListener('keydown', (event) => {
    const next = event.target.closest('[data-step]')?.querySelector('[data-next]');
    if (event.key === 'Enter' && event.target.matches('input') && next) {
      event.preventDefault();
      next.click();
    }
  });
  document.querySelector('video[data-options-player]').addEventListener('play', () => track('video_start'), {once: true});
  document.querySelectorAll('a[href^="tel:"], a[href^="sms:"]').forEach((link) => {
    link.addEventListener('click', () => track(link.protocol === 'tel:' ? 'phone_click' : 'sms_click'));
  });

  if (local) {
    document.querySelectorAll('main form').forEach((form) => {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        status(form, english ? 'Preview only. Your information has not been sent.' : 'Mode aperçu. Vos renseignements n’ont pas été transmis.');
      });
    });
    return;
  }

  const firstTouch = {
    cdc_first_touch_url: location.href,
    cdc_first_touch_timestamp: new Date().toISOString(),
    cdc_entry_host: location.host,
    cdc_entry_path: location.pathname,
  };
  const fromSession = (key) => {
    try { return sessionStorage.getItem(key) || ''; } catch { return ''; }
  };
  const toSession = (key, value) => {
    try { sessionStorage.setItem(key, value); } catch { /* Attribution storage is optional. */ }
  };
  const setFirstTouch = (key, value) => {
    if (value && !fromSession(key)) toSession(key, value);
  };
  Object.entries(firstTouch).forEach(([key, value]) => setFirstTouch(key, value));
  campaignKeys.forEach((key) => {
    const value = query.get(key);
    setFirstTouch(`cdc_first_${key}`, value);
    if (value) toSession(`cdc_last_${key}`, value);
  });
  const requestId = globalThis.crypto?.randomUUID?.();

  analysis.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    if (button.disabled || !form.reportValidity()) return;
    const payload = new FormData(form);
    if (!payload.get('telephone').trim() && !payload.get('courriel').trim()) {
      status(form, english ? 'Add at least a phone number or an email address.' : 'Ajoutez au moins un téléphone ou un courriel.', 'error');
      form.elements.telephone.focus();
      return;
    }
    if (requestId) payload.set('submission_id', requestId);
    Object.entries(firstTouch).forEach(([key, fallback]) => payload.set(key.slice(4), fromSession(key) || fallback));
    payload.set('landing_url', location.href.split('#')[0]);
    payload.set('canonical_url', payload.get('page_url'));
    payload.set('last_touch_url', location.href);
    payload.set('last_touch_timestamp', new Date().toISOString());
    payload.set('referrer', document.referrer);
    campaignKeys.forEach((key) => {
      payload.set(key, query.get(key) || fromSession(`cdc_last_${key}`));
      payload.set(`first_${key}`, fromSession(`cdc_first_${key}`));
    });
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    status(form, english ? 'Sending…' : 'Envoi en cours…');
    try {
      const response = await fetch(form.action, {method: 'POST', body: payload,
        headers: {Accept: 'application/json'}, credentials: 'same-origin'});
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error('Request failed');
      status(form, english ? 'Thank you. Your request has been sent.' : 'Merci. Votre demande a bien été transmise.', 'success');
      track('form_submit_success', form);
    } catch {
      status(form, english ? 'Your request could not be sent. Please try again or call Pierre at 514 216-4013.' : 'Votre demande n’a pas pu être envoyée. Réessayez ou appelez Pierre au 514 216-4013.', 'error');
      button.disabled = false;
      track('form_submit_error', form);
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
})();
