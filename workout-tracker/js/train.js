// TRAIN: the screen where sets are logged. It is also used to edit a finished workout.

let chosenDay = Math.min(weekdayOf(new Date()), 4); // which plan day is on screen (weekends show Friday)
let workout = null;       // the workout on screen
let openEntry = 0;        // which of its exercises is on the dumbbell
let openSet = 0;          // which set of that exercise
let editingPast = false;  // true while an older workout is open
let removing = -1;        // the exercise being asked about: remove it just today, or every week?

const isSaved = () => data.workouts.includes(workout);

// Shows today's workout for a plan day: the saved one if there is one, or a new one.
// A new one is not saved until the first set is done, so just looking around leaves nothing behind.
function openToday(day) {
  editingPast = false;
  if (day !== chosenDay) removing = -1;
  chosenDay = day;
  const today = toDateKey();
  const saved = data.workouts.find(w => w.date === today && w.day === day);
  if (saved && workout === saved) return; // already on screen, so stay on the same set
  if (!saved && workout && !isSaved() && workout.date === today && workout.day === day && workout.planText === JSON.stringify(data.plan[day])) return;
  workout = saved ?? newWorkout(today, day);
  // Remember the plan this was made from, to notice later if the plan has changed. "enumerable: false" keeps it out of the saved text.
  if (!saved) Object.defineProperty(workout, 'planText', { value: JSON.stringify(data.plan[day]), enumerable: false });
  goToNextSet(0);
}
function openPast(saved) {
  editingPast = true;
  workout = saved;
  chosenDay = saved.day;
  openEntry = openSet = 0;
}

// Moves to the first set that is not done, starting the search at the given exercise.
function goToNextSet(from) {
  const count = workout.entries.length;
  for (let step = 0; step < count; step++) {
    const place = (from + step) % count, set = workout.entries[place].sets.findIndex(s => !s.done);
    if (set >= 0) { openEntry = place; openSet = set; return true; }
  }
  openEntry = Math.min(from, Math.max(0, count - 1));
  openSet = 0;
  return false;
}

// ---------- Drawing ----------

function drawTrain() {
  const allDone = workout.entries.length > 0 && workout.entries.every(e => e.sets.every(s => s.done));
  byId('title').textContent = workout.entries.length || editingPast ? workoutName(workout) : 'Rest day';
  byId('subtitle').textContent = editingPast ? 'Editing ' + niceDate(workout.date)
    : allDone ? 'All sets done' : weekdayOf(new Date()) > 4 && !isFinished(workout) ? 'Weekend, rest up' : niceDate(workout.date);
  byId('stage').innerHTML = workout.entries.length ? stageHtml() : '<p class="empty">Nothing to do. Add an exercise below if you want to train.</p>';
  byId('screen').innerHTML = (editingPast ? pastHtml() : '') + listHtml() + addHtml();
}

// The dumbbell, with the buttons that change it.
function stageHtml() {
  const entry = workout.entries[openEntry], set = entry.sets[openSet], id = entry.exercise;
  const type = exerciseType(id), last = lastTime(id, workout), number = openSet + 1;
  const best = set.done ? bestBefore(id, workout.id) : null, isBest = best && score(set) > score(best);
  const note = isBest ? 'New best' : last ? `Last time: ${last.sets.map(s => describeSet(id, s)).join(', ')}`
    : type === 'weight' ? 'First time. Pick a weight you control for every rep' : 'First time. Stop while your form is still good';

  const setButtons = entry.sets.map((s, i) =>
    `<button class="set ${s.done ? 'done' : ''}" data-set="${i}" ${i === openSet ? 'aria-current="true"' : ''} aria-label="Set ${i + 1}${s.done ? ', done' : ''}">${HEXAGON}<span>${s.done ? s.reps : i + 1}</span></button>`).join('');

  const head = (field, value, unit, label) =>
    `<label class="head">${HEXAGON}<input id="${field}" data-field="${field}" inputmode="${field === 'weight' ? 'decimal' : 'numeric'}" value="${value}" style="--digits:${String(value).length}" aria-label="${label}" autocomplete="off"><span>${unit}</span></label>`;
  const steppers = (field, label) =>
    `<div class="steppers"><button data-change="${field}" data-by="-1" aria-label="Less ${label}">−</button><button data-change="${field}" data-by="1" aria-label="More ${label}">+</button></div>`;
  const amount = TYPES[type].unit === 'sec' ? 'seconds' : 'reps';

  return `<h2 class="exercise-name">${escapeHtml(exerciseName(id))}</h2>
    <p class="note ${isBest ? 'best' : ''}">${note}</p>
    ${coachHtml(entry)}
    <div class="sets">${setButtons}
      <button class="small" data-action="add-set">Add set</button>
      ${entry.sets.length > 1 ? '<button class="small" data-action="remove-set">Remove</button>' : ''}</div>
    <div class="dumbbell ${set.done ? 'done' : ''}">
      ${head('weight', set.weight, type === 'body' ? 'extra kg' : 'kg', 'Weight in kg')}<div class="handle"></div>${head('reps', set.reps, TYPES[type].unit, amount)}
      ${steppers('weight', 'weight')}<div></div>${steppers('reps', amount)}
    </div>
    <button class="main-button ${set.done ? 'undo' : ''}" data-action="toggle-set">${set.done ? `Undo set ${number}` : `Set ${number} done`}</button>`;
}

const CROSS = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14"/></svg>';

// The suggestion shows until the first set is done or its numbers are already filled in.
function coachHtml(entry) {
  if (editingPast || doneSets(entry).length) return '';
  const advice = suggest(workout, entry);
  if (!advice) return '';
  const alreadyUsed = advice.sets?.every((set, i) => set.weight === entry.sets[i].weight && set.reps === entry.sets[i].reps);
  if (alreadyUsed) return '';
  return `<div class="coach"><p>${advice.text}</p>${advice.sets ? '<button data-action="use-advice">Use it</button>' : ''}</div>`;
}

function listHtml() {
  const rows = workout.entries.map((entry, i) => `<li>
    <button class="row" data-entry="${i}" ${i === openEntry ? 'aria-current="true"' : ''}>
      <span class="row-name">${escapeHtml(exerciseName(entry.exercise))}</span>
      <span class="dots" aria-label="${doneSets(entry).length} of ${entry.sets.length} sets done">${entry.sets.map(s => `<i class="${s.done ? 'done' : ''}">${HEXAGON}</i>`).join('')}</span>
    </button><button class="cross" data-action="ask-remove" data-place="${i}" aria-label="Remove ${escapeHtml(exerciseName(entry.exercise))}" ${i === removing ? 'aria-expanded="true"' : ''}>${CROSS}</button>
    ${i === removing ? `<div class="ask"><p>Skip it just today, or take it off every ${DAYS[workout.day]}?</p><button class="button" data-action="remove-today" data-place="${i}">Just today</button><button class="button" data-action="remove-weekly" data-place="${i}">Every ${DAYS[workout.day]}</button></div>` : ''}</li>`).join('');
  return `<ul class="rows">${rows}</ul>`;
}

function pastHtml() {
  return `<div class="edit-bar"><label>Workout<input id="past-name" value="${escapeHtml(workoutName(workout))}" autocomplete="off"></label>
    <label>Date<input id="past-date" type="date" value="${workout.date}" max="${toDateKey()}"></label>
    <button class="button" data-action="close-past">Done</button></div>`;
}

const typeOptions = chosen => Object.entries(TYPES).map(([key, type]) => `<option value="${key}" ${key === chosen ? 'selected' : ''}>${type.label}</option>`).join('');
// Used here and on the Plan screen.
function addHtml() {
  const names = Object.keys(data.exercises).map(exerciseName).sort();
  return `<form class="add" id="add-exercise"><label for="new-name">Add an exercise</label>
    <input id="new-name" list="known-names" placeholder="Name" autocomplete="off">
    <datalist id="known-names">${names.map(name => `<option value="${escapeHtml(name)}">`).join('')}</datalist>
    <select id="new-type" aria-label="Type">${typeOptions('weight')}</select><button class="button">Add</button></form>`;
}

// ---------- Changing the workout ----------

// Puts the workout into the saved data (the first time) and saves everything.
function keepWorkout() {
  if (!isSaved()) data.workouts.push(workout);
  save();
}

function toggleSet() {
  const entry = workout.entries[openEntry], set = entry.sets[openSet];
  if (!set.done && !set.reps) { byId('reps').focus(); return showMessage('Enter how many you did first'); }
  set.done = !set.done;
  keepWorkout();
  if (!set.done || editingPast) return draw();

  prepareSound();
  const best = bestBefore(entry.exercise, workout.id);
  if (best && score(set) > score(best)) showMessage(`New best: ${describeSet(entry.exercise, set)}`);
  if (goToNextSet(openEntry)) startRest();
  else { stopRest(); showMessage('Workout done. Nice work'); }
  draw();
}

function changeValue(field, value) {
  const sets = workout.entries[openEntry].sets, old = sets[openSet][field];
  sets[openSet][field] = field === 'reps' ? Math.round(value) : value;
  // A new weight also goes to the later sets that still had the old one.
  if (field === 'weight') sets.slice(openSet + 1).forEach(s => { if (!s.done && s.weight === old) s.weight = value; });
  if (isSaved()) save();
}

function trainClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const { set, entry, change, by, action, place } = button.dataset;
  if (set) { openSet = Number(set); draw(); }
  if (entry) {
    openEntry = Number(entry);
    openSet = Math.max(0, workout.entries[openEntry].sets.findIndex(s => !s.done));
    draw();
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (change) {
    const type = TYPES[exerciseType(workout.entries[openEntry].exercise)];
    const step = change === 'reps' ? type.step : data.weightStep, now = workout.entries[openEntry].sets[openSet][change];
    changeValue(change, Math.min(999, Math.max(0, now + step * Number(by))));
    draw();
    document.querySelector(`[data-change="${change}"][data-by="${by}"]`).focus({ preventScroll: true });
  }
  if (action === 'toggle-set') toggleSet();
  if (action === 'use-advice') {
    const entry = workout.entries[openEntry];
    suggest(workout, entry).sets.forEach((numbers, i) => Object.assign(entry.sets[i], numbers));
    if (isSaved()) save();
    draw();
  }
  if (action === 'add-set') {
    const sets = workout.entries[openEntry].sets, previous = sets[sets.length - 1];
    sets.push({ weight: previous.weight, reps: previous.reps, done: false });
    openSet = sets.length - 1;
    if (isSaved()) save();
    draw();
  }
  if (action === 'remove-set') {
    const remove = () => { workout.entries[openEntry].sets.splice(openSet, 1); openSet = Math.max(0, openSet - 1); };
    if (isSaved()) withUndo('Set removed', remove); else { remove(); draw(); }
  }
  if (action === 'ask-remove') {
    // Only ask when there is a choice. An old workout, or an exercise added just for today, is not in the weekly plan.
    const weekly = !editingPast && data.plan[workout.day].exercises.some(item => item.exercise === workout.entries[place].exercise);
    if (!weekly) removeExercise(Number(place), false);
    else { removing = removing === Number(place) ? -1 : Number(place); draw(); }
  }
  if (action === 'remove-today') removeExercise(Number(place), false);
  if (action === 'remove-weekly') removeExercise(Number(place), true);
  if (action === 'close-past') closePast();
}

function trainInput(event) {
  const field = event.target.dataset.field;
  if (!field) return;
  changeValue(field, toNumber(event.target.value));
  event.target.style.setProperty('--digits', event.target.value.length || 1);
}

function trainChange(event) {
  if (event.target.dataset.field) draw(); // tidy up what was typed
  if (event.target.id === 'past-name') {
    workout.name = capitalise(event.target.value.trim()) || workoutName(workout);
    keepWorkout();
    draw();
  }
  if (event.target.id === 'past-date') {
    const date = event.target.value;
    if (date && date <= toDateKey()) { workout.date = date; keepWorkout(); } else showMessage('Pick a day up to today');
    draw();
  }
}

// Takes an exercise out of the workout on screen, and out of the weekly plan too if asked.
// Past workouts are never touched, so the history of the exercise stays.
function removeExercise(place, weekly) {
  const id = workout.entries[place].exercise, name = exerciseName(id), day = data.plan[workout.day];
  removing = -1;
  withUndo(weekly ? `${name} is off your ${DAYS[workout.day]} plan` : `${name} removed`, () => {
    workout.entries.splice(place, 1);
    if (weekly) day.exercises = day.exercises.filter(item => item.exercise !== id);
    // Save today's list, or the exercise would be back after a restart.
    if (!isSaved()) data.workouts.push(workout);
    goToNextSet(0);
  });
}

function trainAdd(name, type) {
  workout.entries.push(newEntry(findOrAddExercise(name, type), 3, type === 'time' ? 30 : 10, workout));
  openEntry = workout.entries.length - 1;
  openSet = 0;
  keepWorkout();
  draw();
  scrollTo({ top: 0, behavior: 'smooth' });
}

function closePast() {
  workout = null;
  editingPast = false;
  showScreen('progress');
}
