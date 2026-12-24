// PLAN: change what each training day holds, set the rest time, and back up.

let openRow = -1; // which exercise is unfolded

function drawPlan() {
  const day = data.plan[chosenDay];
  byId('title').textContent = 'Plan';
  byId('subtitle').textContent = 'Saves as you go';
  byId('stage').innerHTML = `<label class="day-name">${DAYS[chosenDay]}<input id="day-name" value="${escapeHtml(day.name)}" autocomplete="off"></label>`;
  byId('screen').innerHTML = `<ul class="rows plan">${day.exercises.map(planRowHtml).join('')}</ul>${addHtml()}
    ${day.exercises.length ? `<button class="text-button" data-action="rest-day">Make ${DAYS[chosenDay]} a rest day</button>` : `<p class="quiet">${DAYS[chosenDay]} is a rest day. Add an exercise to train again.</p>`}
    <section><h2><label for="rest-seconds">Rest between sets</label></h2><select id="rest-seconds">${[30, 45, 60, 75, 90, 120, 150, 180].map(s => `<option value="${s}" ${s === data.restSeconds ? 'selected' : ''}>${s} seconds</option>`).join('')}</select></section>
    <section><h2><label for="weight-step">Weight step</label></h2><select id="weight-step">${[0.5, 1, 1.25, 2, 2.5, 4, 5].map(kg => `<option value="${kg}" ${kg === data.weightStep ? 'selected' : ''}>${kg} kg</option>`).join('')}</select>
      <p class="quiet">The gap between your dumbbell weights. The − and + buttons and the suggestions use it.</p></section>
    <section><h2>Backup</h2><p class="quiet" id="save-status">${escapeHtml(saveStatus)}</p>
      <textarea id="backup" rows="3" aria-label="Backup text" placeholder="Paste a backup here to restore it" spellcheck="false"></textarea>
      <div class="inline"><button class="button" data-action="copy">Copy backup</button><button class="text-button" data-action="restore">Restore</button></div></section>`;
}

const planSummary = item => `${item.sets} × ${item.target}${exerciseType(item.exercise) === 'time' ? ' sec' : ''}`;

function planRowHtml(item, i) {
  const name = exerciseName(item.exercise), type = exerciseType(item.exercise), last = data.plan[chosenDay].exercises.length - 1;
  const stepper = (field, label, value) => `<div class="count"><span>${label}</span><button data-plan-change="${field}" data-by="-1" aria-label="Fewer ${label}">−</button><b>${value}</b><button data-plan-change="${field}" data-by="1" aria-label="More ${label}">+</button></div>`;
  const open = i === openRow;
  return `<li data-place="${i}"><button class="row" data-open="${i}" aria-expanded="${open}"><span class="row-name">${escapeHtml(name)}</span><span>${planSummary(item)}</span></button>
    ${open ? `<div class="plan-edit">
      <label>Name<input id="plan-name" value="${escapeHtml(name)}" autocomplete="off"></label>
      <p class="quiet">A new name also shows on past workouts. For a different exercise, remove this one and add the other.</p>
      ${stepper('sets', 'sets', item.sets)}${stepper('target', type === 'time' ? 'seconds' : 'reps', item.target)}
      <label>Type<select id="plan-type">${typeOptions(type)}</select></label>
      <div class="inline"><button class="text-button" data-action="up" ${i === 0 ? 'disabled' : ''}>Move up</button><button class="text-button" data-action="down" ${i === last ? 'disabled' : ''}>Move down</button><button class="text-button" data-action="remove-item">Remove</button></div></div>` : ''}</li>`;
}

function planClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const { open, planChange, by, action } = button.dataset, items = data.plan[chosenDay].exercises, item = items[openRow];
  if (open) { openRow = openRow === Number(open) ? -1 : Number(open); draw(); }
  if (planChange) {
    const step = planChange === 'target' ? TYPES[exerciseType(item.exercise)].step : 1;
    item[planChange] = Math.max(1, Math.min(planChange === 'sets' ? 12 : 600, item[planChange] + step * Number(by)));
    save();
    draw();
    document.querySelector(`[data-plan-change="${planChange}"][data-by="${by}"]`).focus({ preventScroll: true });
  }
  if (action === 'up' || action === 'down') {
    const to = openRow + (action === 'up' ? -1 : 1);
    [items[openRow], items[to]] = [items[to], items[openRow]]; // swap the two
    openRow = to;
    save();
    draw();
  }
  if (action === 'remove-item') withUndo('Removed from the plan', () => { items.splice(openRow, 1); openRow = -1; });
  if (action === 'rest-day') withUndo(`${DAYS[chosenDay]} is now a rest day`, () => { data.plan[chosenDay].exercises = []; openRow = -1; });
  if (action === 'copy') copyBackup();
  if (action === 'restore') restoreBackup(byId('backup').value);
}

function planChange(event) {
  const { id, value } = event.target, item = data.plan[chosenDay].exercises[openRow];
  if (id === 'day-name') data.plan[chosenDay].name = capitalise(value.trim()) || data.plan[chosenDay].name;
  else if (id === 'plan-name') {
    const name = capitalise(value.trim());
    const taken = Object.keys(data.exercises).some(other => other !== item.exercise && exerciseName(other).toLowerCase() === name.toLowerCase());
    if (taken) showMessage(`${name} already exists. Remove this one and add it instead`);
    else if (name) data.exercises[item.exercise].name = name;
  }
  else if (id === 'plan-type') data.exercises[item.exercise].type = value;
  else if (id === 'rest-seconds') data.restSeconds = Number(value);
  else if (id === 'weight-step') data.weightStep = Number(value);
  else return;
  save();
  draw();
}

function planAdd(name, type) {
  const items = data.plan[chosenDay].exercises;
  items.push({ exercise: findOrAddExercise(name, type), sets: 3, target: type === 'time' ? 30 : 10 });
  openRow = items.length - 1;
  save();
  draw();
}

// ---------- Backup ----------

let saveStatus = DEMO ? 'Demo with sample workouts. Nothing is saved.' : 'Workouts are saved on this device only. Copy a backup now and then, and keep it in your notes.';
function setSaveStatus(text) {
  saveStatus = text;
  if (byId('save-status')) byId('save-status').textContent = text;
}

async function copyBackup() {
  const box = byId('backup');
  box.value = JSON.stringify({ app: 'workout-tracker', version: 2, data });
  box.focus();
  box.select();
  let copied = false;
  try { await navigator.clipboard.writeText(box.value); copied = true; }
  catch { try { copied = document.execCommand('copy'); } catch {} } // the older way, for the Android app
  showMessage(copied ? 'Copied. Paste it into your notes' : 'Copying was blocked. Copy the text yourself');
}

// A backup is text from outside the app, so every part is checked and rebuilt before it is used.
function readBackup(text) {
  const from = JSON.parse(text);
  if (from.app !== 'workout-tracker') throw new Error('not a backup');
  const count = (value, most) => Math.min(most, Math.max(1, Math.round(toNumber(value)) || 1));
  const isDate = value => /^\d{4}-\d\d-\d\d$/.test(value);
  const exercises = {};
  for (const [id, e] of Object.entries(from.data.exercises)) if (makeId(id) === id) exercises[id] = { name: capitalise(e.name), type: Object.hasOwn(TYPES, e.type) ? e.type : 'weight' };
  const known = item => Object.hasOwn(exercises, item.exercise);
  const plan = from.data.plan.slice(0, 5).map(day => ({ name: capitalise(day.name), exercises: day.exercises.filter(known).map(i => ({ exercise: i.exercise, sets: count(i.sets, 12), target: count(i.target, 600) })) }));
  if (plan.length !== 5) throw new Error('not a full plan');
  const workouts = from.data.workouts.filter(w => isDate(w.date) && DAYS[w.day]).map(w => ({
    id: String(w.id), date: w.date, day: w.day, name: capitalise(w.name),
    entries: w.entries.filter(e => known(e) && e.sets.length).map(e => ({ exercise: e.exercise, sets: e.sets.map(s => ({ weight: toNumber(s.weight), reps: toNumber(s.reps), done: s.done === true })) })),
  }));
  const weights = Object.fromEntries(Object.entries(from.data.weights).filter(([date, kg]) => isDate(date) && toNumber(kg)).map(([date, kg]) => [date, toNumber(kg)]));
  return { exercises, plan, workouts, weights, restSeconds: count(from.data.restSeconds, 600), weightStep: Math.min(20, toNumber(from.data.weightStep)) || data.weightStep };
}

// Adds what is missing. A workout that is already here is never replaced or removed.
function restoreBackup(text) {
  let backup;
  try { backup = readBackup(text); } catch { return showMessage('That is not a backup from this app. Paste the whole text'); }
  const here = new Set(data.workouts.map(w => w.id)), missing = backup.workouts.filter(w => !here.has(w.id));
  withUndo(`Restored the plan and ${missing.length} workout${missing.length === 1 ? '' : 's'}`, () => {
    data.exercises = { ...backup.exercises, ...data.exercises };
    data.weights = { ...backup.weights, ...data.weights };
    data.workouts.push(...missing);
    data.plan = backup.plan;
    data.restSeconds = backup.restSeconds;
    data.weightStep = backup.weightStep;
    openRow = -1;
  });
}
