const views = [...document.querySelectorAll('[data-view]')];
const navigation = [...document.querySelectorAll('[data-nav]')];
const defaultTarget = document.getElementById('first-trial');
const skip = document.getElementById('skip-to-view');

function showView(shouldFocus = false) {
  const target = document.getElementById(location.hash.slice(1)) || defaultTarget;
  const active = target.closest('[data-view]') || views[0];
  const initialTarget = active.querySelector('[tabindex="-1"]') || defaultTarget;
  for (const view of views) view.hidden = view !== active;
  window.dispatchEvent(new CustomEvent('activity-view-change', { detail: active.dataset.view }));

  const name = ['recorded', 'library'].includes(active.dataset.view) ? 'cases' : active.dataset.view;
  for (const link of navigation) {
    if (link.dataset.nav === name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  skip.href = '#' + initialTarget.id;

  if (target.id === 'method') target.querySelector('details').open = true;
  if (target.id === 'summary') window.dispatchEvent(new Event('show-recorded-summary'));

  if (!shouldFocus) return;
  const focusTarget = target.getClientRects().length ? target : initialTarget;
  if (!focusTarget.hasAttribute('tabindex')) focusTarget.tabIndex = -1;
  focusTarget.focus({ preventScroll: true });
  if (target === initialTarget) window.scrollTo(0, 0);
  else focusTarget.scrollIntoView({ block: 'start' });
}

showView(Boolean(location.hash));
window.addEventListener('hashchange', () => showView(true));
