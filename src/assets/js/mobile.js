(() => {
  'use strict';

  const root = document.documentElement;
  const panel = document.getElementById('angel-chat-panel');
  const viewport = window.visualViewport;
  const touchScreen = matchMedia('(any-pointer: coarse)');
  let scheduled = false;
  let keyboardOpen = false;

  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) {
    // WebKit uses the viewport's maximum scale for automatic input-focus zoom.
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta) meta.content += ',maximum-scale=1';
  }

  function update() {
    scheduled = false;
    const layoutHeight = root.clientHeight;
    const height = viewport?.height ?? layoutHeight;
    const active = document.activeElement;
    const typing = active?.matches('textarea, input:is(:not([type]), [type=text], [type=search], [type=email], [type=tel], [type=url], [type=password], [type=number]), [contenteditable=true]');
    // A pinch reduces the visual viewport too. Only resize for a keyboard at normal scale.
    keyboardOpen = !!(touchScreen.matches && viewport && Math.abs(viewport.scale - 1) < .01 &&
      layoutHeight - height > 80 && (typing || keyboardOpen));
    const top = keyboardOpen ? Math.max(0, viewport.offsetTop) : 0;
    const bottom = keyboardOpen ? Math.max(0, layoutHeight - top - height) : 0;

    root.style.setProperty('--sunny-keyboard', `${Math.round(bottom)}px`);
    root.style.setProperty('--sunny-visible-top', `${Math.round(top)}px`);
    root.style.setProperty('--sunny-visible-height', `${Math.floor(keyboardOpen ? height : layoutHeight)}px`);
    root.style.setProperty('--sunny-chat-height', `${Math.round(panel.getBoundingClientRect().height)}px`);
    document.body.classList.toggle('sunny-keyboard-open', keyboardOpen);
  }

  function queue() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  if (typeof ResizeObserver === 'function') new ResizeObserver(queue).observe(panel);
  else new MutationObserver(queue).observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  window.addEventListener('resize', queue, { passive: true });
  viewport?.addEventListener('resize', queue, { passive: true });
  viewport?.addEventListener('scroll', queue, { passive: true });
  document.addEventListener('focusin', queue);
  document.addEventListener('focusout', queue);
  queue();
})();
