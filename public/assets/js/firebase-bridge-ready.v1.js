// Register before Firebase module execution. Timeout lets the solo quiz remain usable
// when a third-party Firebase module cannot load (for example, while offline).
window.__JW_CLOUD_BRIDGE_READY__ = new Promise(resolve => {
  let settled = false;
  const finish = () => { if (!settled) { settled = true; resolve(); } };
  window.addEventListener('jw-cloud-bridge-ready', finish, { once: true });
  window.setTimeout(finish, 2500);
});
