// PROGRESS: the honeycomb of training days, a chart per exercise, body weight and past workouts.

const WEEKS_SHOWN = 8;
let chosenExercise = null;

function drawProgress() {
  const finished = finishedWorkouts(), thisWeek = daysDoneInWeek(mondayOf(new Date())).size;
  const planned = Math.max(thisWeek, data.plan.filter(day => day.exercises.length).length); // rest days do not count
  byId('title').textContent = 'Progress';
  byId('subtitle').textContent = finished.length ? `${thisWeek} of ${planned} this week` : '';
  byId('stage').innerHTML = honeycombHtml(finished.length);

  const trained = [...new Set(finished.slice().reverse().flatMap(w => w.entries.filter(e => doneSets(e).length).map(e => e.exercise)))];
  if (!trained.includes(chosenExercise)) chosenExercise = trained[0] ?? null;

  byId('screen').innerHTML = (trained.length ? `<section><h2><label for="chart-exercise">Exercise</label></h2>
      <select id="chart-exercise">${trained.map(id => `<option value="${escapeHtml(id)}" ${id === chosenExercise ? 'selected' : ''}>${escapeHtml(exerciseName(id))}</option>`).join('')}</select>
      <p class="chart-note" id="exercise-note"></p><svg class="chart" id="exercise-chart" role="img"></svg></section>` : '')
    + `<section><h2>Body weight</h2><form class="inline" id="add-weight"><input id="body-weight" inputmode="decimal" placeholder="kg" aria-label="Body weight today in kg" value="${data.weights[toDateKey()] ?? ''}" autocomplete="off"><button class="button">Save</button></form>
      <p class="quiet">Once a week is plenty. It moves up and down every day.</p><svg class="chart" id="weight-chart" role="img"></svg></section>`
    + `<section><h2>Past workouts</h2><form class="inline" id="add-past"><input type="date" id="past-day" max="${toDateKey()}" value="${toDateKey(addDays(new Date(), -1))}" aria-label="Day of the workout"><button class="button">Add missed</button></form>
      <ul class="past">${finished.slice().reverse().map(pastRowHtml).join('') || '<li class="quiet">Workouts show up here after your first set.</li>'}</ul></section>`;
  drawCharts();
}

// One column per week and one row per plan day. Filled means trained.
function honeycombHtml(total) {
  const monday = mondayOf(new Date()), today = weekdayOf(new Date());
  const columns = Array.from({ length: WEEKS_SHOWN }, (_, i) => {
    const start = addDays(monday, (i - WEEKS_SHOWN + 1) * 7), done = daysDoneInWeek(start), isNow = i === WEEKS_SHOWN - 1;
    return `<div class="week">${DAYS.map((_, day) => `<i class="${done.has(day) ? 'done' : ''} ${isNow && day === today ? 'today' : ''}">${HEXAGON}</i>`).join('')}</div>`;
  }).join('');
  return `<div class="honeycomb" role="img" aria-label="${total} workouts in all. Each column is a week, newest on the right."><div class="week names">${DAYS.map(d => `<span>${d}</span>`).join('')}</div>${columns}</div>
    <div class="comb-dates"><span>${niceDate(toDateKey(addDays(monday, (1 - WEEKS_SHOWN) * 7))).slice(4)}</span><span>This week</span></div>`;
}

function pastRowHtml(w) {
  const lines = w.entries.filter(e => doneSets(e).length).map(e => `<li>${escapeHtml(exerciseName(e.exercise))}: ${doneSets(e).map(s => describeSet(e.exercise, s)).join(', ')}</li>`).join('');
  return `<li><details><summary><span class="row-name">${escapeHtml(workoutName(w))}</span><span>${niceDate(w.date)}</span></summary><ul>${lines}</ul>
    <button class="button" data-edit="${escapeHtml(w.id)}">Edit</button><button class="text-button" data-delete="${escapeHtml(w.id)}">Delete</button></details></li>`;
}

// ---------- Charts ----------

function drawCharts() {
  if (chosenExercise) {
    const history = finishedWorkouts().flatMap(w => {
      const best = bestSet(w.entries.filter(e => e.exercise === chosenExercise).flatMap(doneSets));
      return best ? [{ date: w.date, best }] : [];
    });
    // Chart kilos if this exercise is ever loaded, and reps or seconds if not.
    const loaded = exerciseType(chosenExercise) !== 'body' && history.some(h => h.best.weight), unit = loaded ? 'kg' : TYPES[exerciseType(chosenExercise)].unit;
    const record = history.reduce((a, b) => (score(b.best) > score(a.best) ? b : a));
    byId('exercise-note').textContent = `Best so far: ${describeSet(chosenExercise, record.best)} on ${niceDate(record.date)}`;
    drawLine(byId('exercise-chart'), history.map(h => ({ date: h.date, value: loaded ? h.best.weight : h.best.reps })), unit);
  }
  drawLine(byId('weight-chart'), Object.keys(data.weights).sort().map(date => ({ date, value: data.weights[date] })), 'kg');
}

// Turns a list of { date, value } into a line. x is the date and y is the value.
function drawLine(svg, points, unit) {
  svg.toggleAttribute('hidden', !points.length);
  if (!points.length) return;
  const width = svg.clientWidth, height = svg.clientHeight, side = 12, top = 34, bottom = 34;
  const times = points.map(p => fromDateKey(p.date).getTime()), values = points.map(p => p.value);
  const first = times[0], last = times[times.length - 1];
  let low = Math.min(...values), high = Math.max(...values);
  if (high - low < 2) { low -= 1; high += 1; }
  const x = i => (last === first ? width / 2 : side + (times[i] - first) / (last - first) * (width - side * 2));
  const y = value => height - bottom - (value - low) / (high - low) * (height - top - bottom);
  const end = points.length - 1, corners = points.map((p, i) => `${x(i)},${y(p.value)}`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-label', points.map(p => `${niceDate(p.date)}: ${p.value} ${unit}`).join(', '));
  const label = (i, anchor) => `<text x="${anchor === 'middle' ? x(i) : anchor === 'end' ? width : 0}" y="${y(points[i].value) - 14}" text-anchor="${anchor}" class="value">${points[i].value} ${unit}</text>`;
  svg.innerHTML = `<path class="area" d="M${x(0)},${height - bottom + 8}L${corners.join('L')}L${x(end)},${height - bottom + 8}Z"/><path class="line" d="M${corners.join('L')}"/>`
    + points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.value)}" r="${i === end ? 7 : 3.5}" class="${i === end ? 'newest' : ''}"><title>${niceDate(p.date)}: ${p.value} ${unit}</title></circle>`).join('')
    + (end ? label(0, 'start') + label(end, 'end') : label(0, 'middle'))
    + (end ? `<text x="0" y="${height - 4}">${niceDate(points[0].date)}</text>` : '') + `<text x="${end ? width : width / 2}" y="${height - 4}" text-anchor="${end ? 'end' : 'middle'}">${niceDate(points[end].date)}</text>`;
}

// ---------- Taps ----------

function progressClick(event) {
  const { edit, delete: remove } = event.target.dataset;
  if (edit) { openPast(data.workouts.find(w => w.id === edit)); showScreen('train'); }
  if (remove) withUndo('Workout deleted', () => { data.workouts = data.workouts.filter(w => w.id !== remove); });
}
function progressChange(event) {
  if (event.target.id === 'chart-exercise') { chosenExercise = event.target.value; drawCharts(); }
}
function saveBodyWeight() {
  const kg = toNumber(byId('body-weight').value);
  if (!kg) return byId('body-weight').focus();
  data.weights[toDateKey()] = kg;
  save();
  showMessage(`Saved ${kg} kg`);
  draw();
}
function addMissedWorkout() {
  const date = byId('past-day').value;
  if (!date || date > toDateKey()) return showMessage('Pick a day up to today');
  const day = Math.min(weekdayOf(fromDateKey(date)), 4);
  openPast(data.workouts.find(w => w.date === date && w.day === day) ?? newWorkout(date, day));
  showScreen('train');
}
