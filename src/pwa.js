// Installing the app on a phone: registers the service worker and shows an
// "Install" button when the browser allows it. iPhones have no install prompt,
// so there the button explains Share → Add to Home Screen instead.

export function setupPwa({ button, labels }) {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* still works as a normal page */ });
  }
  if (!button) return { refresh() {} };

  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  let prompt = null;

  const refresh = () => {
    const l = labels();
    button.textContent = l.install;
    button.title = ios ? l.installIos : l.install;
    button.hidden = standalone || !(prompt || ios);
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
    refresh();
  });
  window.addEventListener('appinstalled', () => { prompt = null; button.hidden = true; });

  button.addEventListener('click', async () => {
    if (prompt) {
      prompt.prompt();
      await prompt.userChoice.catch(() => null);
      prompt = null;
      return refresh();
    }
    if (ios) alert(labels().installIos);
  });

  refresh();
  return { refresh };
}
