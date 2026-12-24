# Workout Tracker

A phone workout log for training at home with dumbbells, push-ups and pull-ups.

<img src="screenshots/train.png" width="260" alt="A set of goblet squats on a hex dumbbell, with a suggestion to try 20 kg"> <img src="screenshots/progress.png" width="260" alt="Eight weeks of training days in a honeycomb, with a chart below"> <img src="screenshots/plan.png" width="260" alt="Editing one exercise in the weekly plan">

## What it does

- **Train:** each set is a hex dumbbell, with the weight on one end and the reps on the other. It fills in last time's numbers, starts a rest timer and points out a new best
- **Progress:** a honeycomb of training days, a chart for every exercise, optional body weight, and past workouts you can edit
- **Coach:** tells you when to go up in weight and when to stay, using double progression
- **Skip what you don't do:** take an exercise out just today or every week, or make a whole day a rest day
- **Plan:** change any day, exercise, set count, target or rest time
- **Backup:** copy everything as text and restore it on another device
- Works offline, in light and dark mode. Workouts stay on the device

[Open it with sample workouts](https://fadhlinnn.github.io/workout-tracker/?demo)

## How the code is organised

Plain HTML, CSS and JavaScript with no framework. Read the files in this order:

| File | Job |
|---|---|
| `js/data.js` | What is remembered, how it is saved, and the questions screens ask about it |
| `js/app.js` | Joins the screens together: tap, change the data, save, draw again |
| `js/train.js` | Logging sets and editing a finished workout |
| `js/coach.js` | The rule that suggests your next weight or reps |
| `js/progress.js` | The honeycomb, charts and past workouts |
| `js/plan.js` | The weekly plan and the backup |
| `js/timer.js` | The rest timer |
| `js/helpers.js` | Small tools for dates, names and numbers |
| `js/demo.js` | Sample workouts for `?demo` |
| `js/sync.js` | Saves to an account when opened as a Claude page. Does nothing elsewhere |
| `sw.js` | Lets the website open without internet |

An Android version wraps these same files in a small Java app. It does not ask for internet permission.

## Run it

- **On the web:** https://fadhlinnn.github.io/workout-tracker/
- **On a computer:** run `python3 -m http.server` in this folder, then open `http://localhost:8000`

## Credits

Idea and direction by Fadhlin. Built with Claude. The typeface is Outfit, under the SIL Open Font License.
