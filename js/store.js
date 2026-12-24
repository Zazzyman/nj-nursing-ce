// Everything is kept in this browser's own database on this device.
// Nothing here talks to the internet.

const NAME = 'nj-nursing-ce';
let opening = null;

function open() {
  return opening ||= new Promise((res, rej) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files', { keyPath: 'id' }); };
    r.onsuccess = () => {
      const db = r.result;
      db.onclose = () => { opening = null; };
      db.onversionchange = () => { db.close(); opening = null; };
      res(db);
    };
    r.onerror = () => { opening = null; rej(r.error); };
  });
}

// iPhones sometimes drop the database while an app sleeps, so a failed step
// reconnects and tries once more.
async function tx(mode, work, again = true) {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const t = db.transaction(['docs', 'files'], mode);
      const out = work(t.objectStore('docs'), t.objectStore('files'));
      t.oncomplete = () => res(Array.isArray(out) ? out.map(q => q.result) : out && out.result);
      t.onabort = () => rej(t.error || new Error('Saving was interrupted'));
    });
  } catch (e) {
    if (!again || (e && e.name === 'QuotaExceededError')) throw e;
    opening = null;
    return tx(mode, work, false);
  }
}

const channel = 'BroadcastChannel' in window ? new BroadcastChannel(NAME) : null;
export const onOtherWindow = fn => { if (channel) channel.onmessage = fn; };

export async function load() {
  const [keys, values] = await tx('readonly', docs => [docs.getAllKeys(), docs.getAll()]);
  return new Map(keys.map((k, i) => [k, values[i]]));
}

// One step: either all of it is saved or none of it is.
export async function save({ docs = [], files = [], gone = [], goneFiles = [] }) {
  await tx('readwrite', (d, f) => {
    for (const [id, data] of docs) d.put(data, id);
    for (const id of gone) d.delete(id);
    for (const file of files) f.put(file);
    for (const id of goneFiles) f.delete(id);
  });
  if (channel) channel.postMessage('changed');
}
export const getFile = id => tx('readonly', (d, f) => f.get(id));
export const allFiles = () => tx('readonly', (d, f) => f.getAll());

// Asks the browser not to clear this app's data when space runs low.
export const keep = () => navigator.storage && navigator.storage.persist ? navigator.storage.persist().catch(() => false) : Promise.resolve(false);
