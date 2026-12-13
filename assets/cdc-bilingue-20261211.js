(() => {
  const menu = document.querySelector('.cdc-topbar .menu-toggle');
  const nav = document.querySelector('#cdc-main-nav');
  if (menu && nav) {
    const setMenu = open => {
      nav.classList.toggle('is-open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.textContent = open ? menu.dataset.close : menu.dataset.open;
      menu.setAttribute('aria-label', open ? (menu.dataset.closeLabel || menu.dataset.close) : menu.dataset.open);
    };
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') === 'false';
      setMenu(open);
      if (open) nav.querySelector('a[href]')?.focus();
    });
    document.addEventListener('click', event => {
      if (menu.getAttribute('aria-expanded') === 'true' && !menu.closest('.cdc-topbar').contains(event.target)) {
        setMenu(false);
      }
    });
    nav.addEventListener('click', () => setMenu(false));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menu.focus();
      }
    });
    matchMedia('(max-width: 1050px)').addEventListener('change', () => setMenu(false));
    menu.closest('.cdc-topbar').classList.add('cdc-menu-ready');
    menu.hidden = false;
  }
  document.querySelector('[data-year]')?.replaceChildren(String(new Date().getFullYear()));

  const form = document.querySelector('[data-home-form]');
  if (!form) return;
  const parameters = new URLSearchParams(location.search);
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.form-status');
  const setProject = value => {
    const entry = [...form.querySelectorAll('[name="projet"]')].find(radio => radio.value === value);
    if (entry) entry.checked = true;
  };
  setProject(parameters.get('projet'));
  document.querySelectorAll('[data-project]').forEach(link => link.addEventListener('click', () => {
    setProject(link.dataset.project);
    if (typeof window.gtag === 'function') window.gtag('event', 'select_project', { project_type: link.dataset.project });
  }));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = form.dataset.sending;
    status.className = 'form-status';
    const submission = new FormData(form);
    try {
      const response = await fetch(form.action, { method: 'POST', body: submission, headers: { Accept: 'application/json' } });
      const result = await response.json();
      if (!response.ok || result.ok !== true || typeof result.submission_id !== 'string' || !result.submission_id) {
        throw new Error('Submission rejected');
      }
      status.textContent = form.dataset.success;
      status.className = 'form-status success';
      form.reset();
      if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { project_type: submission.get('projet') });
      location.assign(form.dataset.confirm);
    } catch {
      status.textContent = form.dataset.error;
      status.className = 'form-status error';
      button.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
})();
