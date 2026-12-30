{
const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 1. Umbra's dock: one button for each note. Picking one changes the screen and the text together. */
const desk = $('#desk'), notes = [...desk.querySelectorAll('.note')], dock = document.createElement('div'), mark = document.createElement('i');
dock.className = 'dock glass'; dock.setAttribute('role', 'tablist'); dock.setAttribute('aria-label', 'Apps in Umbra');
mark.className = 'mark'; dock.append(mark);
const tabs = notes.map((note, i) => {
  const key = note.id.slice(5), name = note.querySelector('h3').textContent, tab = document.createElement('button');
  tab.id = 'tab-' + key; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', note.id);
  tab.innerHTML = `<img src="umbra/icon-${key}.webp" width="40" height="40" alt=""><span></span>`; tab.lastChild.textContent = name;
  tab.addEventListener('click', () => open(i));
  tab.addEventListener('keydown', e => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: notes.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); open((to + notes.length) % notes.length); tabs[now].focus();
  });
  note.setAttribute('role', 'tabpanel'); note.setAttribute('aria-labelledby', tab.id);
  dock.append(tab); return tab;
});
let now = 0;
const open = i => {
  now = i;
  notes.forEach((note, k) => {
    const on = k === i;
    note.classList.toggle('on', on); $('#shot-' + note.id.slice(5)).classList.toggle('on', on);
    tabs[k].setAttribute('aria-selected', on); tabs[k].tabIndex = on ? 0 : -1;
  });
  move();
};

/* 2. The highlight in the dock is a spring: position, speed and a target. Same maths as Umbra's notch.
      pull is how hard it is pulled to the target, damp is how fast it calms down. Try damp: .2 */
const spring = { x: 0, v: 0, target: 0, pull: 18, damp: .7 };
let last = 0, running = false;
const place = () => { mark.style.width = tabs[0].offsetWidth + 'px'; mark.style.transform = `translateX(${spring.x * tabs[0].offsetWidth}px)`; };
const step = time => {
  const dt = Math.min(.05, (time - last) / 1000), n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; last = time;
  for (let k = 0; k < n; k++) {
    spring.v += (spring.pull ** 2 * (spring.target - spring.x) - 2 * spring.damp * spring.pull * spring.v) * h;
    spring.x += spring.v * h;
  }
  if (Math.abs(spring.v) < .01 && Math.abs(spring.target - spring.x) < .001) { spring.x = spring.target; spring.v = 0; running = false; }
  else requestAnimationFrame(step);
  place();
};
const move = () => {
  spring.target = now;
  if (calm) { spring.x = now; place(); }
  else if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
};
desk.classList.add('ready'); desk.firstElementChild.after(dock); open(0); place();
addEventListener('resize', place);

/* 3. The menu shows which part of the page you are in. */
const places = [['#projects', $('#projects')], ['#contact', $('#about')]];
const spot = () => {
  const y = innerHeight / 2, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 8;
  let here = '';
  for (const [name, el] of places) if (el.getBoundingClientRect().top < y) here = name;
  if (end) here = '#contact';
  if (scrollY < 80) here = '';
  document.querySelectorAll('.bar a').forEach(a => a.getAttribute('href') === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
};
addEventListener('scroll', spot, { passive: true }); spot();

/* 4. Enlarge a picture. Escape or a click beside it closes it. */
const big = $('#big');
document.querySelectorAll('.shot').forEach(shot => shot.addEventListener('click', () => {
  const from = shot.querySelector('img'), to = big.querySelector('img'); to.src = from.src; to.alt = from.alt; big.showModal();
}));
big.addEventListener('click', e => { if (e.target.tagName !== 'IMG') big.close(); });

/* 5. Build the email link, and let people copy it if they have no mail app set up. */
const mail = $('#mail'), copy = $('#copy'), address = mail.textContent.replace(' at ', '@').replace(' dot ', '.');
mail.innerHTML = `<a href="mailto:${address}">${address}</a>`;
if (navigator.clipboard) {
  copy.hidden = false;
  const label = copy.querySelector('span'), icon = copy.querySelector('use'); let back;
  const say = (text, name) => { label.textContent = text; copy.setAttribute('aria-label', text === 'Copy' ? 'Copy email' : text); icon.setAttribute('href', '#i-' + name); };
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(address); say('Copied', 'check'); }
    catch { say('Could not copy', 'close'); }
    clearTimeout(back); back = setTimeout(() => say('Copy', 'copy'), 2000);
  });
}
}
