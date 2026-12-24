// TIMER: the rest countdown above the menu.
//
// It remembers the clock time when the rest ends, instead of counting seconds down one by one.
// Phones pause web pages when the screen is off, so a counter would fall behind. A fixed end time cannot.

let restEnds = 0, restLength = 0, restTicker = null, audio = null;

function startRest() {
  restLength = data.restSeconds * 1000;
  restEnds = Date.now() + restLength;
  byId('rest').hidden = false;
  clearInterval(restTicker);
  restTicker = setInterval(drawRest, 250);
  drawRest();
}
function stopRest() {
  clearInterval(restTicker);
  byId('rest').hidden = true;
}
function drawRest() {
  const left = restEnds - Date.now(), seconds = Math.ceil(left / 1000);
  byId('rest-clock').textContent = seconds > 0 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Go';
  byId('rest').style.setProperty('--left', Math.max(0, Math.min(100, left / restLength * 100)) + '%');
  if (seconds > 0) return;
  clearInterval(restTicker);
  beep();
  setTimeout(() => { if (Date.now() >= restEnds) byId('rest').hidden = true; }, 4000);
}
byId('rest').addEventListener('click', event => {
  const action = event.target.dataset.rest;
  if (!action) return;
  if (action === 'skip') return stopRest();
  restEnds += Number(action) * 1000;
  restLength = Math.max(restLength, restEnds - Date.now());
  clearInterval(restTicker);
  restTicker = setInterval(drawRest, 250);
  drawRest();
});

// Browsers only allow sound after a tap, so the sound is made ready when a set is ticked.
function prepareSound() {
  try { audio ??= new AudioContext(); audio.resume(); } catch {}
}
function beep() {
  try {
    [990, 1320].forEach((pitch, number) => {
      const start = audio.currentTime + number * 0.22, tone = audio.createOscillator(), volume = audio.createGain();
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.25, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.2);
    });
  } catch {}
  navigator.vibrate?.([150, 80, 150]);
}
