// DATA: what the app remembers, and the questions the screens can ask about it.
//
//   data.exercises  { 'goblet-squat': { name: 'Goblet Squat', type: 'weight' }, ... }
//   data.plan       five days, each { name, exercises: [{ exercise: 'goblet-squat', sets: 4, target: 10 }] }
//   data.workouts   [{ id, date, day, entries: [{ exercise: 'goblet-squat', sets: [{ weight, reps, done }] }] }]
//   data.weights    { '2026-12-25': 80 }
//   data.restSeconds and data.weightStep are the two settings on the Plan screen
//
// The plan and the workouts never hold an exercise's name, only its id. The name is written in one
// place, so renaming an exercise changes it everywhere and its history stays joined to it.

const STORAGE_KEY = 'workout-tracker-2';
const DEMO = new URLSearchParams(location.search).has('demo');
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const TYPES = {
  weight: { label: 'Dumbbells', unit: 'reps', step: 1 },
  body: { label: 'Bodyweight', unit: 'reps', step: 1 },
  time: { label: 'Timed', unit: 'sec', step: 5 },
};

// What a brand new user starts with.
function startingData() {
  const exercises = {};
  const use = (name, type, sets, target) => {
    const id = makeId(name);
    exercises[id] = { name, type };
    return { exercise: id, sets, target };
  };
  return {
    exercises,
    plan: [
      { name: 'Push', exercises: [use('Push-Ups', 'body', 4, 10), use('Dumbbell Shoulder Press', 'weight', 3, 10), use('Lateral Raise', 'weight', 3, 12), use('Overhead Triceps Extension', 'weight', 3, 12)] },
      { name: 'Pull', exercises: [use('Pull-Ups', 'body', 4, 5), use('One-Arm Dumbbell Row', 'weight', 3, 10), use('Bent-Over Reverse Fly', 'weight', 3, 12), use('Dumbbell Curl', 'weight', 3, 12)] },
      { name: 'Legs', exercises: [use('Goblet Squat', 'weight', 4, 10), use('Dumbbell Romanian Deadlift', 'weight', 3, 10), use('Reverse Lunge, Each Leg', 'weight', 3, 10), use('Standing Calf Raise', 'weight', 3, 15)] },
      { name: 'Upper Body', exercises: [use('Pull-Ups', 'body', 3, 5), use('Push-Ups', 'body', 3, 10), use('Dumbbell Shoulder Press', 'weight', 3, 10), use('Hammer Curl', 'weight', 3, 12)] },
      { name: 'Full Body', exercises: [use('Goblet Squat', 'weight', 3, 10), use('One-Arm Dumbbell Row', 'weight', 3, 10), use('Push-Ups', 'body', 3, 10), use('Dumbbell Carry', 'time', 3, 30)] },
    ],
    workouts: [],
    weights: {},
    restSeconds: 90,
    weightStep: 2, // kg between one dumbbell weight and the next
  };
}

// "Goblet Squat" becomes "goblet-squat".
function makeId(name) {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'exercise';
}

// ---------- Saving and loading ----------
// localStorage is a small box of text that the browser keeps for this app. It only holds text,
// so JSON.stringify packs the data into text and JSON.parse unpacks it again.

function loadData() {
  if (DEMO) return startingData();
  let text = null;
  try {
    text = localStorage.getItem(STORAGE_KEY);
    return text ? { ...startingData(), ...JSON.parse(text) } : startingData();
  } catch {
    // The saved text is damaged. Put it aside instead of writing over it.
    try { if (text) localStorage.setItem(STORAGE_KEY + '-damaged', text); } catch {}
    return startingData();
  }
}

const whenSaved = []; // functions to run after every save (sync.js adds one)

function saveData() {
  if (DEMO) return true;
  let ok = true;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { ok = false; }
  whenSaved.forEach(run => run());
  return ok;
}

let data = loadData();

// ---------- Questions about exercises ----------

const exerciseName = id => data.exercises[id]?.name ?? 'Deleted Exercise';
const exerciseType = id => TYPES[data.exercises[id]?.type] ? data.exercises[id].type : 'weight';

// Finds the exercise with this name, or makes a new one. Gives back its id.
function findOrAddExercise(typedName, type) {
  const name = capitalise(typedName.trim());
  const existing = Object.keys(data.exercises).find(id => exerciseName(id).toLowerCase() === name.toLowerCase());
  if (existing) return existing;
  let id = makeId(name), extra = 2;
  while (Object.hasOwn(data.exercises, id)) id = makeId(name) + '-' + extra++;
  data.exercises[id] = { name, type };
  return id;
}

// ---------- Questions about workouts ----------

const doneSets = entry => entry.sets.filter(set => set.done);
const isFinished = workout => workout.entries.some(entry => doneSets(entry).length);
// Newest last. The id breaks a tie when two workouts share a date.
const orderKey = workout => workout.date + ' ' + workout.id;
// Every workout with at least one ticked set, oldest first.
function finishedWorkouts() {
  return data.workouts.filter(isFinished).sort((a, b) => (orderKey(a) < orderKey(b) ? -1 : 1));
}
const workoutName = workout => workout.name || data.plan[workout.day]?.name || 'Workout';

// Which plan days are done in the week that starts on this Monday?
function daysDoneInWeek(monday) {
  const from = toDateKey(monday), to = toDateKey(addDays(monday, 6));
  return new Set(finishedWorkouts().filter(w => w.date >= from && w.date <= to).map(w => w.day));
}

// The done sets from the last time this exercise was trained before the given workout.
// finished is true if no set was left undone.
function lastTime(exercise, workout) {
  for (const earlier of finishedWorkouts().reverse()) {
    if (orderKey(earlier) >= orderKey(workout)) continue;
    const entry = earlier.entries.find(e => e.exercise === exercise && doneSets(e).length);
    if (entry) return { date: earlier.date, sets: doneSets(entry), finished: entry.sets.every(set => set.done) };
  }
  return null;
}

// One number to compare sets with: the heavier set wins, and reps decide between equal weights.
const score = set => set.weight * 1000 + set.reps;
const bestSet = sets => sets.reduce((best, set) => (!best || score(set) > score(best) ? set : best), null);

// The best set ever for an exercise, leaving out one workout.
function bestBefore(exercise, leaveOutId) {
  const sets = data.workouts.filter(w => w.id !== leaveOutId)
    .flatMap(w => w.entries).filter(e => e.exercise === exercise).flatMap(doneSets);
  return bestSet(sets);
}

// A set in words, such as "18 kg × 10" or "30 sec".
function describeSet(exercise, set) {
  const type = exerciseType(exercise);
  const amount = type === 'time' ? `${set.reps} sec` : `${set.reps}`;
  if (!set.weight) return type === 'time' ? amount : `${set.reps} reps`;
  return type === 'body' ? `+${set.weight} kg × ${amount}` : `${set.weight} kg × ${amount}`;
}

// ---------- Building a new workout ----------

// Sets are filled in from last time, so most days you only press Done.
function newEntry(exercise, setCount, target, workout) {
  const last = lastTime(exercise, workout);
  const sets = Array.from({ length: setCount }, (_, number) => {
    const before = last?.sets[Math.min(number, last.sets.length - 1)];
    return { weight: before?.weight ?? 0, reps: before?.reps ?? target, done: false };
  });
  return { exercise, sets };
}
function newWorkout(date, day) {
  // The time in short form makes an id that no other workout has.
  const workout = { id: Date.now().toString(36), date, day, name: data.plan[day].name, entries: [] };
  workout.entries = data.plan[day].exercises.map(item => newEntry(item.exercise, item.sets, item.target, workout));
  return workout;
}
