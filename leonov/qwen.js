// New questions are sent only by submitting the form. No persistent query history.
const endpoint = 'https://motorpg-qwen-lookup.prius-842.workers.dev/leonov';
const contacts = /[\x00-\x1f\x7f@]|https?:|www\.|(?:[a-z0-9-]+\.)+[a-z]{2,}\b|(?:\d[ ()+.-]*){7,}/i;

export function canSend(text) {
  return text.length >= 3 && text.length <= 200 && /[а-яёa-z]/i.test(text) && !contacts.test(text);
}

export function createLookup(allowed, transport = fetch, timeout = 15000) {
  const cache = new Map();
  const day = () => new Date().toISOString().slice(0,10);
  let exhausted = '';
  async function request(query) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await transport(endpoint, {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({query}), credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-store', signal: controller.signal
      });
      if (response.status === 429) {
        exhausted = day();
        throw Error('limit');
      }
      if (!response.ok) throw Error('unavailable');
      const data = await response.json();
      if (data?.mode !== 'leonov' || !Array.isArray(data.ids)) throw Error('invalid_response');
      const ids = [...new Set(data.ids.filter(id => allowed.has(id)))].slice(0,3);
      if (data.ids.length && !ids.length) throw Error('invalid_response');
      return ids;
    } finally {
      clearTimeout(timer);
    }
  }
  return async text => {
    const query = text.trim();
    if (!canSend(query)) throw Error('invalid_query');
    const key = query.toLowerCase().replace(/\s+/g,' ').replace(/[?.!]+$/,'').trim();
    if (cache.has(key)) return cache.get(key);
    if (exhausted === day()) throw Error('limit');
    const task = request(query);
    cache.set(key,task);
    try { return await task; }
    catch (error) { cache.delete(key); throw error; }
  };
}
