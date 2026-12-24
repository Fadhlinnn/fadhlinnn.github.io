// SYNC: only used when the app is opened as a page inside Claude. On your own website and in the
// Android app there is no account to save to, so this file stops at its first check.
//
// The data is cut into parts: the plan, the exercises, the body weights and one part per workout.
// Each part has the time it last changed. When two copies differ, the newer one wins.

(async () => {
  if (DEMO || !window.claude?.use) return;
  const KEY = STORAGE_KEY + '-sync', sending = {};
  let remembered = {}, places = null, connected = false;
  try { remembered = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}

  const cut = () => {
    const parts = { plan: { plan: data.plan, restSeconds: data.restSeconds, weightStep: data.weightStep }, exercises: data.exercises, weights: data.weights };
    data.workouts.forEach(w => { parts['workout-' + w.id] = w; });
    return parts;
  };
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(remembered)); } catch {} };

  // Compares the data with what was last remembered, and stamps every part that changed.
  function stamp(time) {
    const parts = cut();
    for (const id in parts) {
      const text = JSON.stringify(parts[id]);
      if (remembered[id]?.text !== text) remembered[id] = { text, updated: Math.max(time, remembered[id]?.updated ?? 0) };
    }
    // A deleted workout leaves a mark behind, so another device does not bring it back.
    for (const id in remembered) if (id.startsWith('workout-') && !parts[id] && remembered[id].text !== null) remembered[id] = { text: null, updated: time };
    remember();
  }

  async function send(id) {
    if (sending[id]) return; // already being sent
    sending[id] = true;
    const part = remembered[id];
    try {
      await places.doc(id).set({ text: part.text, updated: part.updated });
      part.sent = part.updated;
      remember();
    } catch { setTimeout(sendAll, 15000); }
    sending[id] = false;
    if (remembered[id].sent !== remembered[id].updated && part !== remembered[id]) send(id);
    else setSaveStatus(Object.values(remembered).every(p => p.sent === p.updated) ? 'Saved to your account.' : 'Saved on this device. Sending to your account.');
  }
  const sendAll = () => { if (connected) for (const id in remembered) if (remembered[id].sent !== remembered[id].updated) send(id); };

  function receive(documents) {
    let changed = false;
    const there = new Set();
    for (const { id, data: read } of documents) {
      const far = read(), here = remembered[id];
      if (far.text === undefined) continue; // saved by version 1, so leave it alone
      there.add(id);
      if (here && here.updated >= far.updated) continue;
      remembered[id] = { text: far.text, updated: far.updated, sent: far.updated };
      changed = changed || here?.text !== far.text;
    }
    // Something the account does not have is sent again, never removed here.
    for (const id in remembered) if (!there.has(id)) delete remembered[id].sent;
    if (changed) {
      const parts = {};
      for (const id in remembered) if (remembered[id].text !== null) parts[id] = JSON.parse(remembered[id].text);
      replaceData({ ...data, ...parts.plan, exercises: { ...data.exercises, ...parts.exercises }, weights: parts.weights, workouts: Object.keys(parts).filter(id => id.startsWith('workout-')).map(id => parts[id]) });
      saveData();
      if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) draw();
    }
    remember();
  }

  stamp(0); // what is here at the start is "old", so a fresh device never overwrites the account
  whenSaved.push(() => { stamp(Date.now()); sendAll(); });
  const [user, db] = await Promise.all([window.claude.use('user'), window.claude.use('db')]).catch(() => []);
  if (!user || !db) return;
  places = db.collection('data/users/' + await user.id());
  places.onSnapshot(snapshot => {
    if (snapshot.metadata?.fromCache) return;
    receive(snapshot.docs.map(d => ({ id: d.id, data: () => d.data() })));
    connected = true;
    setSaveStatus('Saved to your account.');
    sendAll();
  }, () => setSaveStatus('Saved on this device. Your account could not be reached.'));
})();
