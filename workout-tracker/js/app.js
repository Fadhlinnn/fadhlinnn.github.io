// APP: joins the screens together. This file runs last and starts everything.
//
// Every tap follows the same path:  tap -> change the data -> save -> draw the screen again.
// The screen is only a picture of the data, so the two can never disagree.

let currentScreen = 'train';
const SCREENS = {
  train: { draw: drawTrain, click: trainClick, change: trainChange, input: trainInput, add: trainAdd },
  progress: { draw: drawProgress, click: progressClick, change: progressChange },
  plan: { draw: drawPlan, click: planClick, change: planChange, add: planAdd },
};

function draw() {
  if (currentScreen === 'train' && !editingPast) openToday(chosenDay);
  document.body.dataset.screen = currentScreen;
  drawDayStrip();
  SCREENS[currentScreen].draw();
  document.querySelectorAll('nav button').forEach(button => button.setAttribute('aria-current', button.dataset.screen === currentScreen ? 'page' : 'false'));
}

function showScreen(name) {
  removing = -1;
  if (name !== 'train') { editingPast = false; openRow = -1; }
  currentScreen = name;
  draw();
  scrollTo(0, 0);
}

function drawDayStrip() {
  const done = daysDoneInWeek(mondayOf(new Date())), strip = byId('day-strip'), isRest = day => !data.plan[day].exercises.length;
  strip.hidden = currentScreen === 'progress' || editingPast;
  strip.innerHTML = DAYS.map((name, day) => `<button data-day="${day}" class="${done.has(day) ? 'done' : isRest(day) ? 'rest' : ''}" aria-pressed="${day === chosenDay}" aria-label="${name}${done.has(day) ? ', done this week' : isRest(day) ? ', rest day' : ''}">${name}</button>`).join('');
}

// ---------- Saving, messages and undo ----------

function save() {
  if (!saveData()) showMessage('This device could not save. Copy a backup from Plan');
}

let messageTimer = null, undoCopy = null;
function showMessage(text, copy = null) {
  undoCopy = copy;
  byId('message-text').textContent = text;
  byId('message-undo').hidden = !copy;
  byId('message').hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { byId('message').hidden = true; }, copy ? 8000 : 3500);
}

// Keeps a full copy of the data before a risky change, so one tap can bring it back.
function withUndo(text, change) {
  const copy = JSON.stringify(data);
  change();
  save();
  showMessage(text, copy);
  draw();
}

// Used when all the data was swapped for another copy (undo or sync).
// The workout on screen has to be found again in the new copy.
function replaceData(next) {
  data = next;
  const same = workout && data.workouts.find(w => w.id === workout.id);
  if (same) workout = same;
  else if (editingPast && currentScreen === 'train') { workout = null; editingPast = false; currentScreen = 'progress'; }
  else workout = null;
  openEntry = Math.min(openEntry, Math.max(0, (workout?.entries.length ?? 1) - 1));
  openSet = Math.min(openSet, Math.max(0, (workout?.entries[openEntry]?.sets.length ?? 1) - 1));
  openRow = Math.min(openRow, data.plan[chosenDay].exercises.length - 1);
}
byId('message-undo').addEventListener('click', () => {
  if (!undoCopy) return;
  replaceData(JSON.parse(undoCopy));
  save();
  showMessage('Brought back');
  draw();
});

// ---------- Listening ----------
// The buttons are redrawn all the time, so nothing listens to a single button.
// The page listens once and passes each event to the screen that is open.

for (const area of [byId('stage'), byId('screen')]) {
  area.addEventListener('click', event => SCREENS[currentScreen].click(event));
  area.addEventListener('change', event => SCREENS[currentScreen].change(event));
  area.addEventListener('input', event => SCREENS[currentScreen].input?.(event));
  area.addEventListener('focusin', event => { if (event.target.dataset.field) event.target.select(); });
  area.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.dataset.field) event.target.blur(); });
}
byId('screen').addEventListener('submit', event => {
  event.preventDefault(); // a form would normally reload the page
  if (event.target.id === 'add-exercise') {
    const name = byId('new-name').value.trim();
    if (name) SCREENS[currentScreen].add(name, byId('new-type').value); else byId('new-name').focus();
  }
  if (event.target.id === 'add-weight') saveBodyWeight();
  if (event.target.id === 'add-past') addMissedWorkout();
});
byId('day-strip').addEventListener('click', event => {
  if (!event.target.dataset.day) return;
  chosenDay = Number(event.target.dataset.day);
  openRow = -1;
  draw();
});
document.querySelector('nav').addEventListener('click', event => {
  const name = event.target.dataset.screen;
  if (!name) return;
  if (editingPast) { editingPast = false; workout = null; chosenDay = Math.min(weekdayOf(new Date()), 4); }
  showScreen(name);
});
addEventListener('resize', () => { if (currentScreen === 'progress') drawCharts(); });

// An app left open overnight moves on to the new day.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || editingPast || currentScreen !== 'train' || workout?.date === toDateKey()) return;
  chosenDay = Math.min(weekdayOf(new Date()), 4);
  draw();
});

// The Android app calls this for the back button. true means "I dealt with it".
window.appBack = () => {
  if (editingPast) { closePast(); return true; }
  if (currentScreen !== 'train') { showScreen('train'); return true; }
  return false;
};

// ---------- Start ----------

// The Android app says in the address whether the phone is in dark mode.
const theme = new URLSearchParams(location.search).get('theme');
if (theme) document.documentElement.dataset.theme = theme;

// If something was already logged today, open that one.
const loggedToday = finishedWorkouts().reverse().find(w => w.date === toDateKey());
if (loggedToday) chosenDay = loggedToday.day;
draw();

// On the website, sw.js keeps a copy of the app so it opens without internet.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.(); // ask the browser not to clear the workouts
}
