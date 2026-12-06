// PWA installation and service-worker registration.
(() => {
  const installButton = document.getElementById('btn-install-app');
  let deferredInstallPrompt = null;

  const isStandalone = () =>
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  const showMessage = (message) => {
    if (window.app && typeof window.app.showToast === 'function') {
      window.app.showToast(message, 'info');
    } else {
      window.alert(message);
    }
  };

  if (isStandalone() && installButton) installButton.hidden = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installButton && !isStandalone()) installButton.hidden = false;
  });

  installButton?.addEventListener('click', async () => {
    if (isStandalone()) {
      installButton.hidden = true;
      return;
    }

    if (!deferredInstallPrompt) {
      const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      const instructions = isAppleMobile
        ? 'Για εγκατάσταση σε iPhone/iPad: πάτησε Κοινή χρήση στο Safari και μετά «Προσθήκη στην οθόνη Αφετηρίας».'
        : 'Για εγκατάσταση: άνοιξε το μενού του browser και επίλεξε «Εγκατάσταση εφαρμογής» ή «Προσθήκη στην αρχική οθόνη», αν εμφανίζεται.';
      showMessage(instructions);
      return;
    }

    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } finally {
      deferredInstallPrompt = null;
    }
  });

  window.addEventListener('appinstalled', () => {
    if (installButton) installButton.hidden = true;
    showMessage('Το Βιβλικό Κουίζ εγκαταστάθηκε στη συσκευή σου.');
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .catch((error) => console.warn('Η offline λειτουργία δεν ενεργοποιήθηκε:', error));
    }, { once: true });
  }
})();
