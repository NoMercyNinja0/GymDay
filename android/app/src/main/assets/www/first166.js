/* GymDay 1.66 · before anything is drawn (first166.js, a script of its own at the top of the page): someone whose GymDay is light gets a light
   screen from the first moment, not a dark one that turns light. look.js keeps the note. */
try { if (localStorage.getItem('gymday-light') === '1') document.documentElement.setAttribute('data-first', 'light'); } catch (e) { }
