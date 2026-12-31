/* GymDay 1.70 · where the health numbers come from (src170.js; its styles are in src170.css). Apple turned the iPhone version down on
   24 Dec 2026 (guideline 1.4.1): "Include citations in the app of the sources of the recommendations or information, such as links to
   those sources. The citations to the sources should be easy for the user to find." So every health number says who it comes from, with a
   link that opens the original page:
   · srcRows('kcal') inside a sheet that explains a number: the sources as rows, one tap opens the page;
   · srcLine('sleep', 'heart') on a page with such numbers: one small line, "Sources", that opens what GymDay does with them and the links;
   · the page "Health sources" (Settings, Help, Search, and from every one of those lines): all of them, and when to ask a doctor.
   Official health bodies and published studies only. What each page says was read on 25 Dec 2026 and compared with the number GymDay uses; every link was opened again on 30 Dec 2026, and what had moved was put right.
   window.__src170 = false, before the page loads: no lines, no rows and no page, as in 1.69. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N) return;
  const { esc, ACT, VIEWS } = A, ic = N.ic, on = () => window.__src170 !== false;
  const NIH = 'US National Institutes of Health, Office of Dietary Supplements', ODS = 'https://ods.od.nih.gov/factsheets/';

  // ---------------- the sources: a short name, the title, who wrote it and when, the address
  const X = {
    nin: ['ICMR-NIN', 'Nutrient Requirements for Indians', 'National Institute of Nutrition, India · 2020', 'https://nin.res.in/RDA_Full_Report_2024.html'],
    ninN: ['ICMR-NIN', 'Energy and protein needs of Indians, in short (PDF)', 'National Institute of Nutrition, India · 2020', 'https://www.nin.res.in/rdabook/brief_note.pdf'],
    dgi: ['ICMR-NIN', 'Dietary Guidelines for Indians', 'National Institute of Nutrition, India · 2024', 'https://www.nin.res.in/dietaryguidelines/index.html'],
    nasem: ['National Academies', 'Dietary Reference Intakes for Energy: the equations', 'National Academies of Sciences, Engineering, and Medicine, US · 2023', 'https://www.nationalacademies.org/read/26818/chapter/7'],
    fao: ['FAO/WHO/UNU', 'Human energy requirements', 'Food and Agriculture Organization, World Health Organization, United Nations University · 2004', 'https://www.fao.org/4/y5686e/y5686e00.htm'],
    who: ['WHO', 'Healthy diet', 'World Health Organization', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
    indb: ['INDB', 'Indian Nutrient Databank: 1,095 foods and 1,014 recipes', 'Anuvaad, in Current Developments in Nutrition · 2024', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795/'],
    fdc: ['USDA', 'FoodData Central', 'US Department of Agriculture', 'https://fdc.nal.usda.gov/'],
    cofid: ['UK food tables', 'Composition of foods (CoFID)', 'UK government · 2021', 'https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid'],
    aus: ['AUSNUT', 'AUSNUT 2023: the nutrients in foods', 'Food Standards Australia New Zealand', 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/food-nutrients'],
    off: ['Open Food Facts', 'Open Food Facts: packets and barcodes', 'Labels entered by volunteers', 'https://world.openfoodfacts.org/'],
    prot: ['BJSM', 'Protein and muscle from strength training: the trials together', 'Morton and others, British Journal of Sports Medicine · 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/'],
    issn: ['ISSN', 'Position stand: protein and exercise', 'International Society of Sports Nutrition · 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/'],
    when: ['ISSN', 'Position stand: nutrient timing', 'International Society of Sports Nutrition · 2017', 'https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0189-4'],
    caf: ['Health Canada', 'Caffeine in foods: the most a day', 'Health Canada', 'https://www.canada.ca/en/health-canada/services/food-nutrition/food-safety/food-additives/caffeine-foods.html'],
    npm: ['UK government', 'Nutrient profiling: technical guidance', 'Department of Health, United Kingdom · 2011', 'https://www.gov.uk/government/publications/the-nutrient-profiling-model'],
    met: ['Compendium', '2024 Adult Compendium of Physical Activities', 'Journal of Sport and Health Science · 2024', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/'],
    metY: ['Youth Compendium', 'A Youth Compendium of Physical Activities', 'Medicine & Science in Sports & Exercise · 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5768467/'],
    ods: ['NIH', 'Vitamin and mineral fact sheets', NIH, ODS + 'list-VitaminsMinerals/'],
    ul: ['NIH', 'Vitamin and mineral upper limits', NIH + ' · 2019', 'https://ods.od.nih.gov/News/The_Scoop_-_Winter_2019.aspx'],
    o3: ['NIH', 'Omega-3 fatty acids', NIH, ODS + 'Omega3FattyAcids-HealthProfessional/'],
    sport: ['NIH', 'Supplements for exercise and sport', NIH, ODS + 'ExerciseAndAthleticPerformance-HealthProfessional/'],
    bmi: ['CDC', 'BMI categories for adults', 'US Centers for Disease Control and Prevention', 'https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html'],
    whog: ['WHO', 'BMI for age, 5 to 19 years', 'World Health Organization, growth reference · 2007', 'https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators/bmi-for-age'],          // 1.79 (39)
    cut: ['AHA/ACC/TOS', 'Guideline for overweight and obesity in adults: how much to eat less', 'American Heart Association, American College of Cardiology and The Obesity Society · 2013', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/'],
    teen: ['IAP', 'Guidelines on childhood obesity: hold the weight while growing (PDF)', 'Indian Academy of Pediatrics · 2023', 'https://www.indianpediatrics.net/dec2023/1013.pdf'],
    bulk: ['Sports', 'Eating to gain muscle: a review', 'Iraki and others, Sports · 2019', 'https://pubmed.ncbi.nlm.nih.gov/31247944/'],
    gainw: ['NHS', 'Healthy ways to gain weight', 'National Health Service, UK', 'https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/healthy-ways-to-gain-weight/'],
    slow: ['US health department', 'Aim for a healthy weight: lose it slowly', 'US Department of Health and Human Services', 'https://odphp.health.gov/myhealthfinder/health-conditions/diabetes/aim-healthy-weight'],
    sleep: ['CDC', 'About sleep: hours by age', 'US Centers for Disease Control and Prevention', 'https://www.cdc.gov/sleep/about/index.html'],
    hrm: ['Frontiers in Physiology', 'Heart rate measures as a sign of training and tiredness', 'Buchheit, Frontiers in Physiology · 2014', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188/'],
    hrr: ['BJSM', 'Heart rate as a sign of too much training: a review', 'British Journal of Sports Medicine · 2008', 'https://pubmed.ncbi.nlm.nih.gov/18308872/'],
    vital: ['MedlinePlus', 'Vital signs: pulse and breathing at rest', 'US National Library of Medicine', 'https://medlineplus.gov/ency/article/002341.htm'],
    spo2: ['Cleveland Clinic', 'Pulse oximetry: normal blood oxygen', 'Cleveland Clinic · 2025', 'https://my.clevelandclinic.org/health/diagnostics/pulse-oximetry'],
    hrmax: ['JACC', 'Age-predicted maximal heart rate', 'Tanaka and others, Journal of the American College of Cardiology · 2001', 'https://pubmed.ncbi.nlm.nih.gov/11153730/'],
    zone: ['US Library of Medicine', 'Light, moderate and vigorous by heart rate (table)', 'Table 1 of a journal article, US National Library of Medicine', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10310950/table/tbl1'],
    acsm: ['ACSM', 'Position stand: strength training for healthy adults', 'American College of Sports Medicine · 2026', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/'],
    sets: ['Human Kinetics', 'Weekly sets and muscle growth: a review', 'Journal of Human Kinetics · 2022', 'https://pubmed.ncbi.nlm.nih.gov/35291645/'],
    gap: ['University of New Mexico', 'How many days a week, and 48 hours between', 'University of New Mexico, on the American College of Sports Medicine’s advice', 'https://www.unm.edu/~lkravitz/Article%20folder/frequency.html'],
    doms: ['Sports Medicine', 'Delayed onset muscle soreness', 'Sports Medicine · 2003', 'https://pubmed.ncbi.nlm.nih.gov/12617692/'],
    doms2: ['MSSE', 'Why muscles are sore 1 to 5 days after exercise', 'Medicine and Science in Sports and Exercise · 1984', 'https://pubmed.ncbi.nlm.nih.gov/6392811/'],
    str: ['Cochrane', 'Stretching to prevent or reduce muscle soreness', 'Cochrane review · 2011', 'https://pubmed.ncbi.nlm.nih.gov/21735398/'],
    orm: ['JSCR', 'How close one-rep max formulas come', 'Journal of Strength and Conditioning Research · 2008', 'https://pubmed.ncbi.nlm.nih.gov/18714230/'],
    mxs: ['HPRC', 'What is a one-rep max, and how to test it', 'Human Performance Resources by CHAMP, after NSCA’s steps', 'https://www.hprc-online.org/physical-fitness/training-performance/what-one-rep-max'],
    aap: ['AAP', 'Resistance training for children and teenagers', 'American Academy of Pediatrics', 'https://www.healthychildren.org/English/news/Pages/Guidance-on-Resistance-Training-for-Children.aspx'],
    pl: ['JSAMS', 'How much people lift for their weight, by age and sex: 809,986 competition entries', 'van den Hoek and others, Journal of Science and Medicine in Sport · 2024', 'https://pubmed.ncbi.nlm.nih.gov/39060209/'],          // 1.79
    orm2: ['JSCR', 'Working out a one-rep max from more reps (PDF)', 'Journal of Strength and Conditioning Research · 2006', 'https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf'],
  };
  // one fact sheet for each vitamin and mineral (sodium has none there: WHO's salt advice)
  const V = { va: 'VitaminA', vd: 'VitaminD', ve: 'VitaminE', vk: 'VitaminK', vc: 'VitaminC', b1: 'Thiamin', b2: 'Riboflavin', b3: 'Niacin', b5: 'PantothenicAcid', b6: 'VitaminB6', b7: 'Biotin', b9: 'Folate', b12: 'VitaminB12',
    ca: 'Calcium', fe: 'Iron', mg: 'Magnesium', zn: 'Zinc', k: 'Potassium', ph: 'Phosphorus', se: 'Selenium', cu: 'Copper', mn: 'Manganese', io: 'Iodine' };
  const VN = { va: 'Vitamin A', vd: 'Vitamin D', ve: 'Vitamin E', vk: 'Vitamin K', vc: 'Vitamin C', b1: 'Thiamin (B1)', b2: 'Riboflavin (B2)', b3: 'Niacin (B3)', b5: 'Pantothenic acid (B5)', b6: 'Vitamin B6', b7: 'Biotin (B7)', b9: 'Folate (B9)', b12: 'Vitamin B12',
    ca: 'Calcium', fe: 'Iron', mg: 'Magnesium', zn: 'Zinc', k: 'Potassium', ph: 'Phosphorus', se: 'Selenium', cu: 'Copper', mn: 'Manganese', io: 'Iodine' };
  for (const k of Object.keys(V)) X['v-' + k] = ['NIH', VN[k] + ': fact sheet', NIH, ODS + V[k] + '-HealthProfessional/'];

  // ---------------- what GymDay does with them: a title, what it does in plain words, the sources
  const T = {
    kcal: ['Daily calories', 'Adults: what your body uses at rest, from your weight, age and sex (the FAO/WHO/UNU formulas, a little lower for Indian adults, as ICMR-NIN does), times how active your day is. From 10 to 18: the National Academies’ equations for young people, from your height, weight, age, sex and how active your day is; from 19 to 22 the number moves step by step to the adult one. Workouts are added on top. To gain muscle, it adds about 10%, at most 300 kcal. To gain weight, about 15%, between 300 and 500 kcal. To lose, it takes off about 15%, never more than 500 kcal (under 18: 10%, at most 250, and only when the weight is above the healthy range for the age, by the WHO’s growth reference), and never goes below a safe minimum. For one person an estimate like this can be a few hundred kcal off.', ['ninN', 'fao', 'nasem', 'cut', 'teen', 'whog', 'bulk', 'gainw', 'slow']],
    macro: ['Protein, carbs, fat and fibre', 'Protein: 1.6 g for each kg you weigh, 1.8 g while you eat less, and never under India’s daily need. Carbs 45 to 65% and fat 20 to 35% of your calories. Fibre 15 g for every 1,000 kcal.', ['prot', 'issn', 'nin']],
    foods: ['A food’s own numbers', 'From the packet’s label, or from these food tables. A dish is worked out from what usually goes into it, so your plate can differ. Restaurant food uses the restaurant’s published numbers where there are any. About GymDay lists every table.', ['indb', 'fdc', 'cofid', 'aus', 'off']],
    limit: ['Sugar, saturated fat and salt', 'Saturated fat under 10% of your calories, and salt under 5 g a day. Added sugar under 5% of your calories. The line for all sugars together, 90 g in 2,000 kcal, is the reference amount on food labels in the UK and the EU.', ['who', 'dgi']],
    caf: ['Caffeine', 'Up to 400 mg a day for adults. Under 18, up to 2.5 mg for each kg you weigh.', ['caf']],
    mark: ['Healthy marks', 'Green, amber or red by how processed a food is, and how much sugar, fat and salt was added. A guide to choose by, not a verdict on a meal.', ['dgi', 'who']],
    npm: ['Which pack is better', 'The nutrient profile score of the UK’s Department of Health: points for energy, saturated fat, sugar and sodium in 100 g, less the points for fibre and protein. The lower score is the better one. A food from 4 points on, and a drink from 1 point on, counts as less healthy. Fruit and nuts lower a score too, but a label doesn’t say how much of them is in a packet, so GymDay leaves them out.', ['npm']],
    burn: ['Calories burnt', 'From your watch when it recorded the workout with its heart rate. Without one: the energy an activity takes (its MET value) × your weight × the time, with the values for young people under 19. An estimate like this can easily be a fifth off.', ['met', 'metY']],
    time: ['Meal times', 'What studies of adults who train found about when to eat. It is information, not a target.', ['when', 'issn']],
    vit: ['Vitamins and minerals', 'Your daily need for your age, sex and activity, and the most that is safe, from ICMR-NIN. Where it gives no safe limit, the US National Academies’ limit is used.', ['nin', 'ods', 'ul']],
    omega: ['Omega-3', 'Plant omega-3: the US National Academies’ adequate intake for your age and sex. Fish or algae omega-3: 250 mg a day.', ['o3']],
    supp: ['Supplements', 'GymDay only adds up what you tell it you take. It doesn’t say what to take, or how much: ask a doctor or a pharmacist.', ['ods', 'sport']],
    weight: ['Body weight and goals', 'A goal under a BMI of 18.5 gets no date, and neither does losing weight under 18. While someone is growing, GymDay sets no goal below their weight, unless it is above the healthy range for their age. The usual advice is to lose slowly: about half a kilo to one kilo a week.', ['bmi', 'whog', 'slow']],
    sleep: ['Sleep', 'Hours by age: at least 9 under 13, 8 from 13 to 17, and 7 for adults. A night up to 15 minutes short still counts as enough.', ['sleep']],
    heart: ['Resting heart rate and HRV', 'Compared only with your own last 14 days, never with other people. 4 beats or more above your usual, or an HRV at 80% of it or less, is shown as a sign to take it easier. One reading says little; several in a row say more.', ['hrm', 'hrr', 'vital']],
    air: ['Blood oxygen and breathing', 'Most people read 95 to 100%, and an adult at rest breathes 12 to 18 times a minute. A watch is not a medical device: if low numbers keep coming back, see a doctor.', ['spo2', 'vital']],
    ready: ['Readiness', 'GymDay’s own score, not a medical test: sleep counts 35%, your muscles 30%, resting heart rate and HRV 20%, and yesterday’s food 15%. What each part is measured against comes from these sources; how much each counts is GymDay’s choice.', ['sleep', 'hrm', 'gap', 'nin']],
    effort: ['Heart rate in a workout', 'Your highest heart rate is estimated as 208 − 0.7 × your age, or it is the highest your watch has recorded. 57 to 63% of it is light, 64 to 76% moderate, and 77% or more vigorous.', ['hrmax', 'zone']],
    plan: ['Your trainer’s plan', 'Every big muscle is trained at least twice a week, with 2 to 5 sets of an exercise and about 10 or more sets a week for each big muscle when there is time. Heavier sets of 4 to 6 reps are for strength; 6 to 15 build muscle. The weight goes up once every set reaches the top of its range. Going until you can’t do another rep isn’t needed.', ['acsm', 'sets', 'gap']],
    sets: ['Sets a week', '10 to 20 hard sets a week for a body part. The American College of Sports Medicine finds that 10 or more build more muscle; a review of studies suggests 12 to 20 for young, trained men.', ['acsm', 'sets']],
    rec: ['Muscle recovery', 'GymDay’s own estimate from your sets, how hard they were and the time since: about 48 hours after light work, up to 72 after a hard session. How you say you feel comes first.', ['gap', 'doms']],
    sore: ['Muscle soreness', 'Soreness after training usually shows up the next day and can last 1 to 5 days. Stretching changes it very little. Sharp pain, swelling, or pain that keeps getting worse is not soreness: see a doctor.', ['doms', 'doms2', 'str']],
    orm: ['One-rep max', 'Weight × (1 + reps ÷ 30), known as the Epley formula, from sets of 1 to 12 reps. It comes closest with fewer than 10 reps.', ['orm', 'orm2']],
    lvl: ['Strength levels', 'Your best lift for one rep, divided by your body weight, next to people of your sex and age who compete in lifting without equipment and are tested for drugs. Advanced starts at the middle one of them, Elite at the top tenth. Beginner, Novice and Intermediate are GymDay’s own steps on the way: a third, a half and three quarters of the middle one. People who compete train for this, so a lower level is normal in a gym.', ['pl']],          // 1.79 (54)
    mx: ['Trying a new max', 'Light warm-up sets first, then fewer reps with more weight, then one rep: with 1 to 4 minutes of rest between them and someone to spot you. GymDay suggests at most 10% more than your last max. Under 18 it is only for with someone experienced beside you.', ['mxs', 'aap']],
  };
  const G = [['food', 'Food', ['kcal', 'macro', 'foods', 'limit', 'caf', 'mark', 'npm', 'burn', 'time']], ['pill', 'Vitamins and supplements', ['vit', 'omega', 'supp']], ['moon', 'Sleep, heart and body', ['sleep', 'heart', 'air', 'ready', 'weight']], ['dumbbell', 'Training', ['plan', 'effort', 'sets', 'rec', 'sore', 'orm', 'lvl', 'mx']]];
  const DOC = 'GymDay gives general fitness information. It is not a medical device, and it doesn’t diagnose or treat anything.', DOC2 = 'Talk to a doctor before you change how you eat, how you train or what you take if you are under 18, pregnant, ill or on medicine, and whenever a number worries you.';

  // the sources of these topics (or single sources), each once
  const listOf = keys => { const L = []; for (const k of keys) for (const s of T[k] ? T[k][2] : X[k] ? [k] : []) if (!L.includes(s)) L.push(s); return L; };
  const rowOf = s => { const x = X[s]; return `<button type="button" class="src-r" data-act="srcGo" data-s="${s}" aria-label="${esc(`${x[1]}, ${x[2]}. Opens the page in your browser`)}"><span class="src-rt"><b>${esc(x[1])}</b><span>${esc(x[2])}</span></span>${ic('arrow-up-right', 20, 2, 'src-go')}</button>`; };
  const rows = (...keys) => { const L = on() ? listOf(keys) : []; return L.length ? `<div class="src-b" data-n="${L.length}"><div class="src-h">${L.length === 1 ? 'Source' : 'Sources'}</div>${L.map(rowOf).join('')}</div>` : ''; };
  // one small line on a page: who the numbers come from, the best known first; a tap says how they are used, with the links
  const FIRST = ['WHO', 'CDC', 'ICMR-NIN', 'INDB', 'USDA', 'NIH', 'ACSM', 'Health Canada', 'FAO/WHO/UNU', 'MedlinePlus', 'Cleveland Clinic'], rank = n => { const i = FIRST.indexOf(n); return i < 0 ? 99 : i; };
  const line = (...keys) => {
    const L = on() ? listOf(keys) : []; if (!L.length) return ''; const nm = [...new Set(L.map(s => X[s][0]))].sort((a, b) => rank(a) - rank(b)), say = n => nm.slice(0, n).join(nm.length > n ? ', ' : ' and ') + (nm.length > n ? ` and ${nm.length - n} more` : ''), few = nm.length > 1 && say(2).length <= 25 ? say(2) : say(1);          // on one line of a phone
    return `<button type="button" class="src-l" data-act="srcOpen" data-k="${keys.join(',')}" aria-label="${esc(`Sources of these numbers: ${nm.join(', ')}`)}">${ic('book', 18, 1.9)}<span class="src-lt"><b>${nm.length === 1 ? 'Source' : 'Sources'}</b> ${esc(few)}</span>${ic('chevR', 18, 2, 'src-go')}</button>`;
  };
  const topic = (k, small) => `<div class="src-t" data-k="${k}"><h3>${esc(T[k][0])}</h3><p>${esc(T[k][1])}</p>${small ? '' : `<div class="src-b">${T[k][2].map(rowOf).join('')}</div>`}</div>`;

  function open(url) { try { if (S.isAndroid && window.Android && window.Android.openUrl) { window.Android.openUrl(url); return; } } catch (e) { /* the browser's own way */ } window.open(url, '_blank', 'noopener'); }
  ACT.srcGo = el => { const x = X[el.dataset.s]; if (x) open(x[3]); };
  ACT.srcOpen = el => {
    const keys = String(el.dataset.k || '').split(',').filter(k => T[k]); if (!keys.length) return ACT.srcAll();
    A.openSheet(`<h2>Where ${keys.length === 1 ? 'this comes' : 'these come'} from</h2><div class="src-s">${keys.map(k => topic(k)).join('')}</div><p class="src-d">${DOC} If a number worries you, ask a doctor.</p>
      <div class="row mt16" style="gap:8px"><button type="button" class="btn grow" data-act="srcAll">All sources</button><button type="button" class="btn primary grow" data-act="closeSheet">Done</button></div>`);
  };
  ACT.srcAll = () => { A.closeSheet(); if (A.top().name !== 'sources') A.go('sources'); };
  VIEWS.sources = {
    html() {
      return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Health sources</h1><div class="sub">Where GymDay’s numbers come from</div></div></div>
        <div class="card src-doc"><span class="n-rowic" aria-hidden="true">${ic('heart', 22, 1.9)}</span><div><p><b>Not medical advice.</b> ${DOC}</p><p>${DOC2}</p></div></div>
        ${G.map(([i, t, l]) => `<section class="card src-g"><h2>${ic(i, 20, 1.9)}${t}</h2>${l.map(k => topic(k)).join('')}</section>`).join('')}
        <p class="src-d src-end">Each one opens the original page in your browser. Something here looks wrong or out of date? <button type="button" class="n-link" data-act="feedback">Write to GymDay</button></p>`;
    }
  };
  window.Src170 = { on, X, T, G, rows, line, listOf };
})();
