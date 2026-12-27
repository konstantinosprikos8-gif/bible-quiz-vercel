/* Lightweight privacy-conscious automatic error reporting. Does not collect form values, names or question text. */
(function () {
  'use strict';
  if (window.__BQ_TELEMETRY__) return;

  const queue = [];
  const recent = new Map();
  let flushing = false;
  let enabled = true;
  try { enabled = window.localStorage.getItem('bqAutoTelemetryEnabled') !== 'false'; } catch (_) { enabled = true; }
  const VERSION = '2.0.1';
  const clean = (value, max = 800) => String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

  function fingerprint(parts) {
    const input = parts.join('|').slice(0, 700);
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function capture(errorType, message, source = '', line = 0, column = 0) {
    if (!enabled) return;
    const safeMessage = clean(message || 'Άγνωστο τεχνικό σφάλμα', 500)
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[απόκρυψη-email]')
      .replace(/((?:api[_-]?key|token|password|secret)\s*[:=]\s*)[^\s,;]+/gi, '$1[απόκρυψη]');
    const safeSource = clean(source, 180).replace(/^https?:\/\/[^/]+/i, '');
    const key = fingerprint([errorType, safeMessage, safeSource, line, column]);
    const now = Date.now();
    if (recent.has(key) && now - recent.get(key) < 10 * 60 * 1000) return;
    recent.set(key, now);
    if (recent.size > 80) {
      for (const [oldKey, oldAt] of recent) if (now - oldAt > 10 * 60 * 1000) recent.delete(oldKey);
    }
    queue.push({
      fingerprint: key,
      title: errorType === 'unhandledrejection' ? 'Μη διαχειρισμένη υπόσχεση' : 'Σφάλμα JavaScript',
      details: `${errorType}: ${safeMessage}`,
      context: {
        appVersion: VERSION,
        errorType,
        file: safeSource,
        line: Number(line) || 0,
        column: Number(column) || 0,
        mode: clean(window.app?.mode || 'unknown', 30),
        view: clean(window.app?.currentView || 'unknown', 40)
      },
      userAgent: clean(navigator.userAgent || '', 220)
    });
    if (queue.length > 10) queue.shift();
    scheduleFlush();
  }

  async function flush() {
    if (flushing || !queue.length || !navigator.onLine) return;
    const bridge = window.__JW_CLOUD_BRIDGE__;
    if (!bridge) return;
    flushing = true;
    try {
      if (!bridge.enabled && !(await bridge.init())) return;
      while (queue.length) {
        const report = queue[0];
        try {
          await bridge.submitAutoBugReport(report);
          queue.shift();
        } catch (error) {
          // Do not loop or report telemetry transport errors as application bugs.
          if (error?.message?.includes('401')) queue.shift();
          break;
        }
      }
    } catch (_) {
      // Automatic telemetry must never disrupt gameplay.
    } finally {
      flushing = false;
    }
  }

  let flushTimer = null;
  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      flush();
    }, 3500);
  }

  window.addEventListener('error', event => {
    // Ignore asset/resource load errors; the script and stylesheet network may be transient.
    if (event?.target && event.target !== window) return;
    const error = event.error;
    capture('error', error?.message || event.message, event.filename, event.lineno, event.colno);
  });
  window.addEventListener('unhandledrejection', event => {
    const reason = event.reason;
    capture('unhandledrejection', reason?.message || (typeof reason === 'string' ? reason : 'Μη αναμενόμενη απόρριψη υπόσχεσης'));
  });
  window.addEventListener('jw-cloud-bridge-ready', scheduleFlush);
  window.addEventListener('online', scheduleFlush);
  function setEnabled(value) {
    enabled = !!value;
    try { window.localStorage.setItem('bqAutoTelemetryEnabled', enabled ? 'true' : 'false'); } catch (_) {}
    if (!enabled) queue.length = 0;
    else scheduleFlush();
  }
  window.__BQ_TELEMETRY__ = {
    capture,
    flush,
    setEnabled,
    disable() { setEnabled(false); },
    getPendingCount() { return queue.length; }
  };
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('auto-bug-telemetry');
    if (!toggle) return;
    toggle.checked = enabled;
    toggle.addEventListener('change', () => setEnabled(toggle.checked));
  });
})();
