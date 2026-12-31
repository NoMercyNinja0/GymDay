/* GymDay 1.80 · the words about what is new: Help (help180.js, after help179.js). Each goes with its own part: switched off, it is not written about. */
(function () {
  'use strict';
  const A = window.App, H = window.Help, N = window.N166; if (!A || !H || !H.later || !N || !N.on()) return; const miss = []; window.Help180 = { miss };
  H.later(() => {
    const clean = q => String(q).replace(/^[“"]/, ''), topic = id => H.HELP.find(x => x[0] === id), at = (id, start) => { const s = topic(id); return s ? s[3].findIndex(x => clean(x[0]).startsWith(start)) : -1; };
    const add = (id, after, q, a) => { const s = topic(id); if (!s) { miss.push(id); return; } const i = at(id, after); if (i < 0) miss.push('after ' + after); s[3].splice(i < 0 ? s[3].length : i + 1, 0, [q, a]); };
    const swap = (id, start, re, to) => { const i = at(id, start), q = i < 0 ? null : topic(id)[3][i]; if (!q || !re.test(q[1])) { miss.push('swap ' + start); return; } q[1] = q[1].replace(re, to); };
    const O = window.Own180, ios = !!window.GYMDAY_IOS;

    // the end of a workout
    if (window.After180) {
      swap('workout', 'Finishing', /^Press Finish, then Save workout\. The muscles you trained light up beside your numbers,/, 'Press Finish. When every set is ticked, the workout is saved at once (1.80); with a set left, Finish shows what you did first, then Save workout. Not finished yet? Go back to it, on the page that opens, takes you back into the workout for 15 minutes. The muscles you trained light up beside your numbers,');
      add('workout', 'Finishing', 'Changing the numbers after a workout (1.80)', 'On the page after a workout, the numbers with a pencil can be tapped: the time in the gym, or for a run or a ride its time, distance, heart rate and calories. Type the right one and the calories, records and totals follow. The sets and the weight lifted open the workout, to change a set. Later, all of it is on the workout’s page in Progress.');
      swap('workout', 'Changing the gym time', /or on the Finish sheet before you save:/, 'or on the page after the workout:');
    }
    if (O) add('workout', 'Changing the gym time', 'The time of one exercise (1.80)', 'Progress → the workout → Edit, then tap the exercise. Next to Add set stands its time: tap it and type the minutes. Empty means no time is shown. The gym time of the whole workout stays as it is.');
    // taps from outside
    add('workout', window.After180 ? 'Changing the numbers after a workout' : 'Finishing', 'What a tap outside GymDay opens (1.80)', ios
      ? 'A tap on the running workout on your Lock Screen or in the Dynamic Island opens the workout. Finish there asks you to unlock, saves the workout and opens its page. The reminder “Still training?” opens the workout with Finish, and a gym day’s reminder opens Today. The buttons in a reminder, like Add or Taken, say what they did, with Undo.'
      : 'A tap on the running workout in your notifications opens the workout. Finish there saves it and opens its page (on a locked phone it asks you to unlock first). “Workout saved” opens that workout, “Still training?” opens the workout with Finish, and a gym day’s reminder opens Today. The buttons in a reminder, like Add or Taken, say what they did for ten seconds, with Undo.');
    // the watch has it already
    if (window.Import180 && window.Import180.on()) add('workout', at('workout', 'Runs, rides and yoga by themselves') >= 0 ? 'Runs, rides and yoga by themselves' : 'Finishing', 'A run your watch has recorded (1.80)', `When you add a run, a ride, a swim or another activity by hand and ${ios ? 'Apple Health' : 'Health Connect'} has one from that day, GymDay says so: “I see a run in your health data”, with its distance, time, pace, heart rate and calories. Import it takes all of them, at the time it really was. No, I’ll type it leaves it out. If there are several, you pick one; one that is in GymDay already is not added twice. It works for typed workouts and in Do it for me too.`);
    // food
    if (window.List180) add('food', 'Photos of a meal or a label', 'The same calories by photo and by hand (1.80)', 'When a food from a photo, or from what you type or say, is in GymDay’s food list, it counts with the list’s calories, the same as if you had added it by hand. Before, a photo used the AI’s own estimate for 100 g. The amount still comes from the photo: a bowl of yogurt with 180 g has more than one katori of 150 g, and its weight stands beside it. In Check your meal, tap a food to use the photo’s guess for it instead. To switch it off: Settings → Food → Same calories as by hand.');
    if (O) {
      add('food', 'Adding food', 'The calories of a whole meal in one number (1.80)', 'You know what the whole meal had, from a menu or a packet? On the Food page tap the meal’s calories, or ⋯ → Change the calories, and type it. Its foods keep their amounts; their calories, protein, carbs, fat and fibre move by the same share until the meal is exactly what you typed. Undo takes it back.');
      add('food', 'Steps and your everyday burn', 'Typing your steps (1.80)', 'When your phone or watch hasn’t counted a day’s steps, type them: Food → Burnt and activities → Steps, or the Movement card on that day’s page. The steps beyond a usual day add a little to Burnt, as steps from a phone do. If your phone sends its own count later, yours stays; empty the box to have the phone’s again.');
      // records
      add('progress', 'Milestones', 'Records and totals from before GymDay (1.80)', 'Trained before you had GymDay? Progress → Records → Before GymDay. Type your heaviest lifts, your farthest run and your fastest 5 km, and about how many workouts you did, how much you lifted and how far you ran in all. Your records and milestones then start from your real best, the badges you had earned are yours, and Lifted so far counts it in. From then on a new record has to beat your old best; the workouts you logged stay as they are. Your calories, your goals and the clubs’ tables don’t change. A weight you type under Heaviest on an exercise’s own page counts too.');
    }
    // the microphone
    if (window.Speech) add('workout', 'How long GymDay listens', 'Where the microphone is (1.80)', 'In a box you can speak into, the voice button stands at the end of the box itself, so it no longer covers a button below it.');
  });
  // the page, for "About this page"
  if (window.Own180) window.About171 = Object.assign(window.About171 || {}, { before: ['🏅', 'Before GymDay', 'What you did before you had the app: your heaviest lifts, your farthest run, your fastest 5 km and your totals. They count in your records, milestones, badges and in Lifted so far. Tap a line to change it.', 'progress'] });
})();
