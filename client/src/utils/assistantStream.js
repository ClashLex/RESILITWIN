const MAX_EVENT_LENGTH = 128_000;

export async function readAssistantStream(response, onText) {
  if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    throw new Error('Assistant streaming is unavailable.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';

  function readEvent(line) {
    if (!line.startsWith('data:')) return false;
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') return true;
    let entry;
    try { entry = JSON.parse(payload); } catch { return false; }
    if (entry?.error) throw new Error(typeof entry.error === 'string' ? entry.error : 'The assistant returned an error.');
    if (typeof entry?.text === 'string' && entry.text) onText(entry.text);
    return entry?.done === true;
  }

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        pending += decoder.decode();
        if (!readEvent(pending)) throw new Error('The assistant response ended before completion.');
        return;
      }
      const lines = (pending + decoder.decode(value, { stream: true })).split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (line.length > MAX_EVENT_LENGTH) throw new Error('The assistant response contained an oversized event.');
        if (readEvent(line)) return;
      }
      if (pending.length > MAX_EVENT_LENGTH) throw new Error('The assistant response contained an oversized event.');
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
