// DEMO: adding ?demo to the web address fills the app with sample workouts and saves nothing.

if (DEMO) {
  const startWeights = {
    'dumbbell-shoulder-press': 10, 'lateral-raise': 5, 'overhead-triceps-extension': 10, 'one-arm-dumbbell-row': 14,
    'bent-over-reverse-fly': 5, 'dumbbell-curl': 8, 'goblet-squat': 14, 'dumbbell-romanian-deadlift': 16,
    'reverse-lunge-each-leg': 8, 'standing-calf-raise': 16, 'hammer-curl': 8, 'dumbbell-carry': 16,
  };
  const missed = ['0-1', '0-3', '1-4', '3-1', '5-4'];
  const thisMonday = mondayOf(new Date());
  for (let week = 0; week < 8; week++) {
    const monday = addDays(thisMonday, (week - 7) * 7);
    data.weights[toDateKey(monday)] = [83.1, 82.6, 82.4, 81.9, 81.6, 81.2, 81, 80.6][week];
    for (let day = 0; day < 5; day++) {
      const date = toDateKey(addDays(monday, day));
      if (date >= toDateKey() || missed.includes(`${week}-${day}`)) continue;
      const entries = data.plan[day].exercises.map((item, place) => ({
        exercise: item.exercise,
        sets: Array.from({ length: item.sets }, (_, number) => {
          const start = startWeights[item.exercise] ?? 0, body = !start;
          return {
            weight: start && start + 2 * Math.floor((week + place % 2) / 3),
            reps: item.target + (body ? Math.floor(week / 2) : week % 3) - (number > 1 && place % 2 ? 2 : 0),
            done: true,
          };
        }),
      }));
      data.workouts.push({ id: `demo-${week}-${day}`, date, day, name: data.plan[day].name, entries });
    }
  }
}
