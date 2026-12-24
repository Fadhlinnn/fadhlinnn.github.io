// HELPERS: small tools that every other file uses.

// Find one element on the page by its id.
const byId = id => document.getElementById(id);

// Text typed by a person must never be read as HTML, so its special characters are replaced.
// Without this, an exercise named "<b>" would break the page.
function escapeHtml(text) {
  const codes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text ?? '').replace(/[&<>"']/g, character => codes[character]);
}

// "one-arm row" becomes "One-Arm Row".
function capitalise(name) {
  return String(name ?? '').replace(/(^|[\s\-/(])(\p{L})/gu, (all, before, letter) => before + letter.toUpperCase());
}

// Turns typed text into a number. "7,5" and "7.5" both work. Anything else becomes 0.
function toNumber(text) {
  const number = parseFloat(String(text).replace(',', '.'));
  return Number.isFinite(number) && number > 0 ? Math.min(number, 999) : 0;
}

// DATES are saved as text like "2026-12-25". Written this way round, sorting the text also sorts the dates.
function toDateKey(date = new Date()) {
  const two = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
function fromDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}
function niceDate(key) {
  return fromDateKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
// JavaScript counts Sunday as 0. Here Monday is 0, to match the plan.
const weekdayOf = date => (date.getDay() + 6) % 7;

// The date a number of days after another one.
function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
const mondayOf = date => addDays(date, -weekdayOf(date));

// The six-sided shape used all over the app, seen like the end of a hex dumbbell.
const HEXAGON = '<svg class="hex" viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true"><path d="M27 3H73L97 45 73 87H27L3 45Z"/></svg>';
