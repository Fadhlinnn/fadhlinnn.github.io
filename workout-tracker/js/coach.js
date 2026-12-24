// COACH: suggests what to try next, from what you did last time.
//
// The rule, called "double progression":
//   1. Stay at one weight until every set reaches the target reps.
//   2. Then go up one small step in weight, and start again from the target reps.
// Exercises without dumbbells get one more rep, and timed ones get five more seconds.
//
// All the thinking is in this one function. To try a smarter method later, such as a trained model,
// replace the inside of suggest() and the rest of the app does not have to change.

const LONG_BREAK_DAYS = 21;

// Gives back { text, sets }. "sets" holds the new numbers, or null when the advice is to stay the same.
// Gives back null when there is nothing useful to say.
function suggest(workout, entry) {
  const planned = data.plan[workout.day].exercises.find(item => item.exercise === entry.exercise);
  const last = lastTime(entry.exercise, workout);
  if (!planned || !last) return null;

  const target = planned.target, type = exerciseType(entry.exercise), unit = TYPES[type].unit;
  const daysAgo = Math.round((fromDateKey(workout.date) - fromDateKey(last.date)) / 86400000);
  if (daysAgo > LONG_BREAK_DAYS) return { text: `It has been ${Math.round(daysAgo / 7)} weeks. Start with last time's numbers`, sets: null };

  // Rule 1: not there yet, so stay.
  const reachedTarget = last.finished && last.sets.every(set => set.reps >= target);
  if (!reachedTarget) return { text: `${type === 'weight' ? 'Stay at this weight' : 'Keep going'} until every set reaches ${target} ${unit}`, sets: null };

  // Rule 2: time to go up.
  const oneStepUp = set => {
    if (type === 'weight') return { weight: set.weight + data.weightStep, reps: target };
    return { weight: set.weight, reps: set.reps + TYPES[type].step };
  };
  if (type === 'weight' && last.sets.some(set => !set.weight)) return null; // no weight was written down
  const sets = entry.sets.map((_, number) => oneStepUp(last.sets[Math.min(number, last.sets.length - 1)]));
  const sameWeight = sets.every(set => set.weight === sets[0].weight);
  const text = type === 'weight' ? (sameWeight ? `Ready for more. Try ${sets[0].weight} kg` : `Ready for more. Try ${data.weightStep} kg extra on every set`)
    : type === 'time' ? `Ready for more. Try ${TYPES.time.step} sec longer` : 'Ready for more. Try 1 extra rep per set';
  return { text, sets };
}
