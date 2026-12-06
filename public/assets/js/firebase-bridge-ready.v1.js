// Register before the Firebase module executes. A longer fallback keeps a broken CDN from blocking the rest of the app,
// while giving slow mobile connections enough time to load the SDK before an online join is attempted.
window.__JW_CLOUD_BRIDGE_READY__ = new Promise(resolve => {
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    window.removeEventListener('jw-cloud-bridge-ready', finish);
    resolve();
  };
  if (window.__JW_CLOUD_BRIDGE__) {
    finish();
    return;
  }
  window.addEventListener('jw-cloud-bridge-ready', finish, { once: true });
  window.setTimeout(finish, 10000);
});
