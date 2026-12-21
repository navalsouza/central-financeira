(() => {
  'use strict';
  const button = document.getElementById('centralInstall');
  let offer = null;
  const hide = () => { offer = null; button.hidden = true; };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    offer = event;
    button.hidden = false;
  });
  window.addEventListener('appinstalled', hide);
  button.addEventListener('click', async () => {
    if (!offer) return;
    const prompt = offer;
    hide();
    try { await prompt.prompt(); } catch { /* browser menu remains available */ }
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/pilot/sw.js', {scope:'/pilot/'}).catch(() => {});
  }
})();
