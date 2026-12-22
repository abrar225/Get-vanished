// Isolated-world half of the Meet integration: runs the trackers and talks to the
// page half over a private MessageChannel.
(() => {
  const tracker = new globalThis.__MCM.LocalTracker((path) => chrome.runtime.getURL(path));

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.mcm !== 'connect' || !event.ports[0]) return;
    const port = event.ports[0];
    port.onmessage = async ({ data }) => {
      try {
        if (data.type === 'init') {
          port.postMessage({ type: 'ready', delegate: await tracker.ready() });
        } else if (data.type === 'detect') {
          const result = await tracker.detect(data.bitmap, data.timestamp, data.wants);
          const pixels = result.mask ? [result.mask.data.buffer] : [];
          port.postMessage({ type: 'result', id: data.id, result }, pixels);
        } else if (data.type === 'open-practice') {
          chrome.runtime.sendMessage({ type: 'mcm-open-practice' });
        }
      } catch (error) {
        const message = String(error?.message || error);
        console.warn('[Main Character Mode]', message);
        port.postMessage(data.type === 'detect' ? { type: 'result', id: data.id, error: message } : { type: 'error', message });
      }
    };
    port.postMessage({ type: 'hello' });
  });
})();
