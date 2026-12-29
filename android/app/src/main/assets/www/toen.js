/* GymDay 1.52 · Translate to English (toen.js), for "Check what you said" when it heard Tamil or Hindi in a food or workout box.
   It works on the phone, with nothing sent anywhere: a word list of numbers, amounts, little words and the everyday foods and gym
   words of both languages; for any other word, its sound in English letters (தோசை → thosai, पनीर → paneer), matched against the
   foods and exercise names GymDay knows (so ஆப்பம் comes out "appam"). A word it can't place keeps its English-letter sound and is
   underlined, to be tapped and changed like any unsure word. Then it puts the amounts first and a comma between foods:
   "இரண்டு ஐஸ்கிரீம் ஸ்கூப் நாலு சப்பாத்தி" → "2 scoops ice cream, 4 chapati". Little words that only say "I ate" are left out.
   ToEnglish.can(lang, ctx) · ToEnglish.words(text, lang, ctx) -> [{ t, opts? }] · ToEnglish.latin(word, lang) · ToEnglish.key(s) */
window.ToEnglish = (() => {
  // ---------------- the sound of a word in English letters ----------------
  const TV = { 'அ': 'a', 'ஆ': 'aa', 'இ': 'i', 'ஈ': 'ii', 'உ': 'u', 'ஊ': 'uu', 'எ': 'e', 'ஏ': 'ee', 'ஐ': 'ai', 'ஒ': 'o', 'ஓ': 'oo', 'ஔ': 'au' };
  const TC = { 'க': 'k', 'ங': 'ng', 'ச': 'ch', 'ஞ': 'nj', 'ட': 't', 'ண': 'n', 'த': 'th', 'ந': 'n', 'ப': 'p', 'ம': 'm', 'ய': 'y', 'ர': 'r', 'ல': 'l', 'வ': 'v', 'ழ': 'zh', 'ள': 'l', 'ற': 'r', 'ன': 'n', 'ஜ': 'j', 'ஷ': 'sh', 'ஸ': 's', 'ஹ': 'h', 'ஶ': 'sh' };
  const TS = { 'ா': 'aa', 'ி': 'i', 'ீ': 'ii', 'ு': 'u', 'ூ': 'uu', 'ெ': 'e', 'ே': 'ee', 'ை': 'ai', 'ொ': 'o', 'ோ': 'oo', 'ௌ': 'au' };
  function ta(w) {
    const c = [...String(w).normalize('NFC')]; let o = '';
    for (let i = 0; i < c.length; i++) {
      const x = c[i], n = c[i + 1];
      if (TV[x]) { o += TV[x]; continue; }
      if (x === 'ஃ') {          // ஃப is f
        if (n === 'ப') { o += 'f'; i++; const m = c[i + 1]; if (m === '்') i++; else if (TS[m]) { o += TS[m]; i++; } else o += 'a'; } else o += 'h';
        continue;
      }
      if (TC[x]) { const s = TC[x]; if (n === '்') { o += s; i++; } else if (TS[n]) { o += s + TS[n]; i++; } else o += s + 'a'; continue; }
      if (/[a-z0-9]/i.test(x)) o += x.toLowerCase();
    }
    return o;
  }
  const HV = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri', 'ऑ': 'o', 'ऍ': 'e' };
  const HC = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l' };
  const HN = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f' };          // with a dot below (़)
  const HS = { 'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
  function hi(w) {
    const c = [...String(w).normalize('NFC')]; let o = '';
    for (let i = 0; i < c.length; i++) {
      const x = c[i];
      if (HV[x]) { o += HV[x]; continue; }
      if (x === 'ं' || x === 'ँ') { o += 'n'; continue; }
      if (x === 'ः') { o += 'h'; continue; }
      if (HC[x]) {
        let s = HC[x]; if (c[i + 1] === '़') { s = HN[x] || s; i++; }
        const n = c[i + 1];
        if (n === '्') { o += s; i++; } else if (HS[n]) { o += s + HS[n]; i++; } else o += s + 'a';
        continue;
      }
      if (/[a-z0-9]/i.test(x)) o += x.toLowerCase();
    }
    return o.length > 2 ? o.replace(/([^aeiou])a$/, '$1') : o;          // the last "a" is not said (दाल: daal)
  }
  const latin = (w, l) => (l === 'ta-IN' ? ta(w) : l === 'hi-IN' ? hi(w) : String(w).toLowerCase());
  // how a word sounds, roughly, in a way that doesn't mind how it was spelt: d/t, b/p, g/k, ch/s/j and long vowels count as one
  function key(s) {
    s = String(s).toLowerCase().replace(/[^a-z]/g, '');
    s = s.replace(/chh/g, 's').replace(/ch/g, 's').replace(/sh/g, 's').replace(/zh/g, 'l').replace(/nj/g, 'n').replace(/th/g, 't').replace(/dh/g, 't')
      .replace(/ph/g, 'p').replace(/bh/g, 'p').replace(/gh/g, 'k').replace(/kh/g, 'k').replace(/jh/g, 's');
    s = s.replace(/d/g, 't').replace(/b/g, 'p').replace(/g/g, 'k').replace(/[qc]/g, 'k').replace(/[jz]/g, 's').replace(/f/g, 'p').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/y/g, 'i').replace(/h/g, '');
    s = s.replace(/([a-z])\1+/g, '$1').replace(/ai$/, 'a');
    return s;
  }
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const c = [i]; let low = i; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (c[j] < low) low = c[j]; } if (low > max) return max + 1; p = c; }
    return p[b.length];
  }

  // ---------------- the word lists ('' = a little word that only says "I ate" and is left out) ----------------
  const L = (s) => { const m = {}; for (const line of s.trim().split('\n')) { const [en, words] = line.split('='); for (const w of words.trim().split(/\s+/)) m[w] = en.trim() === '-' ? '' : en.trim(); } return m; };
  const TA = () => L(`
    1 = ஒன்று ஒண்ணு ஒரு ஓர்
    2 = இரண்டு ரெண்டு இரெண்டு
    3 = மூன்று மூணு
    4 = நான்கு நாலு
    5 = ஐந்து அஞ்சு
    6 = ஆறு
    7 = ஏழு
    8 = எட்டு
    9 = ஒன்பது
    10 = பத்து
    12 = பன்னிரண்டு
    15 = பதினைந்து
    20 = இருபது
    25 = இருபத்தைந்து
    30 = முப்பது
    40 = நாற்பது
    50 = ஐம்பது
    60 = அறுபது
    70 = எழுபது
    80 = எண்பது
    90 = தொண்ணூறு
    100 = நூறு
    1.5 = ஒன்றரை
    2.5 = இரண்டரை
    half = அரை
    quarter = கால்
    cup = கப் கப்பு
    glass = டம்ளர் கிளாஸ் கிளாசு
    bowl = கிண்ணம் பவுல்
    ladle = கரண்டி
    spoon = ஸ்பூன் தேக்கரண்டி
    teaspoon = டீஸ்பூன்
    plate = தட்டு பிளேட்
    piece = துண்டு பீஸ்
    scoop = ஸ்கூப்
    slice = ஸ்லைஸ்
    grams = கிராம்
    kilo = கிலோ
    litre = லிட்டர்
    ml = மில்லி
    packet = பாக்கெட்
    bottle = பாட்டில்
    handful = கைப்பிடி
    and = மற்றும்
    with = கூட உடன் சேர்த்து
    without = இல்லாமல்
    a little = கொஞ்சம்
    a lot of = நிறைய
    small = சின்ன சிறிய
    big = பெரிய பெரிசு
    medium = மீடியம்
    fried = வறுத்த பொரித்த ஃப்ரைட்
    boiled = அவித்த வேகவைத்த
    sweet = ஸ்வீட் இனிப்பு
    - = நான் சாப்பிட்டேன் சாப்டேன் சாப்பிட்டோம் சாப்பிட்டது சாப்பிட்டு குடித்தேன் குடிச்சேன் எடுத்தேன் இன்று இன்னைக்கு காலையில் காலை மதியம் இரவு ராத்திரி உணவு அப்புறம் பிறகு
    idli = இட்லி
    dosa = தோசை தோசா
    vada = வடை
    pongal = பொங்கல்
    upma = உப்புமா
    appam = ஆப்பம்
    idiyappam = இடியாப்பம்
    puttu = புட்டு
    parotta = பரோட்டா புரோட்டா
    chapati = சப்பாத்தி
    roti = ரொட்டி
    poori = பூரி
    naan = நாண்
    rice = சாதம் சோறு ரைஸ்
    curd = தயிர்
    curd rice = தயிர்சாதம்
    sambar = சாம்பார்
    rasam = ரசம்
    dal = பருப்பு
    kootu = கூட்டு
    poriyal = பொரியல்
    aviyal = அவியல்
    keerai = கீரை
    kuzhambu = குழம்பு
    buttermilk = மோர்
    milk = பால்
    tea = டீ தேநீர்
    coffee = காபி காப்பி
    juice = ஜூஸ்
    egg = முட்டை
    eggs = முட்டைகள்
    omelette = ஆம்லெட்
    chicken = கோழி சிக்கன்
    mutton = மட்டன் ஆட்டுக்கறி
    fish = மீன் ஃபிஷ்
    prawns = இறால்
    crab = நண்டு
    paneer = பனீர் பன்னீர்
    mushroom = காளான்
    potato = உருளைக்கிழங்கு
    onion = வெங்காயம்
    tomato = தக்காளி
    carrot = கேரட்
    beans = பீன்ஸ்
    brinjal = கத்தரிக்காய் கத்திரிக்காய்
    okra = வெண்டைக்காய்
    cabbage = முட்டைக்கோஸ்
    peas = பட்டாணி
    sundal = சுண்டல்
    peanuts = கடலை வேர்க்கடலை
    moong = பயறு
    oats = ஓட்ஸ்
    ragi = ராகி கேழ்வரகு
    corn = சோளம் கார்ன்
    banana = வாழைப்பழம்
    apple = ஆப்பிள்
    mango = மாம்பழம்
    guava = கொய்யா
    papaya = பப்பாளி
    orange = ஆரஞ்சு
    grapes = திராட்சை
    watermelon = தர்பூசணி
    pomegranate = மாதுளை
    pineapple = அன்னாசி
    dates = பேரீச்சம்பழம்
    coconut = தேங்காய்
    chutney = சட்னி
    pickle = ஊறுகாய்
    papad = அப்பளம்
    ghee = நெய்
    oil = எண்ணெய்
    butter = வெண்ணெய் பட்டர்
    sugar = சர்க்கரை சீனி
    jaggery = வெல்லம்
    honey = தேன்
    ice cream = ஐஸ்கிரீம் ஐஸ்க்ரீம்
    biscuit = பிஸ்கட் பிஸ்கெட்
    cake = கேக்
    chocolate = சாக்லேட்
    bread = பிரெட் பிரட்
    bun = பன்
    samosa = சமோசா
    bajji = பஜ்ஜி
    bonda = போண்டா
    murukku = முறுக்கு
    kesari = கேசரி
    payasam = பாயசம்
    laddu = லட்டு
    jalebi = ஜிலேபி
    halwa = அல்வா
    biryani = பிரியாணி
    puliyodarai = புளியோதரை
    lemon = எலுமிச்சை லெமன்
    protein = புரோட்டீன் புரதம்
    shake = ஷேக்
    noodles = நூடுல்ஸ்
    pizza = பீட்சா பிஸ்ஸா
    burger = பர்கர்
    sandwich = சாண்ட்விச்
    pasta = பாஸ்தா
    fries = ஃப்ரைஸ்
    milkshake = மில்க்ஷேக்
    lassi = லஸ்ஸி
    soup = சூப்
    salad = சாலட்
    popcorn = பாப்கார்ன்
    almonds = பாதாம்
    cashews = முந்திரி
    bench = பெஞ்ச்
    press = பிரஸ்
    squat = ஸ்குவாட் ஸ்குவாட்ஸ்
    deadlift = டெட்லிஃப்ட்
    pull = புல்
    push = புஷ்
    up = அப்
    curl = கர்ல்
    row = ரோ
    lunge = லஞ்ச்
    plank = பிளாங்க்
    shoulder = ஷோல்டர்
    dumbbell = டம்பெல் டம்பல்
    barbell = பார்பெல்
    cable = கேபிள்
    machine = மெஷின்
    leg = லெக்
    chest = செஸ்ட்
    reps = ரெப்ஸ் தடவை முறை
    set = செட்
    sets = செட்டுகள்`);
  const HI = () => L(`
    1 = एक
    2 = दो
    3 = तीन
    4 = चार
    5 = पाँच पांच
    6 = छह छः छे
    7 = सात
    8 = आठ
    9 = नौ
    10 = दस
    11 = ग्यारह
    12 = बारह
    15 = पंद्रह
    20 = बीस
    25 = पच्चीस
    30 = तीस
    40 = चालीस
    50 = पचास
    60 = साठ
    70 = सत्तर
    80 = अस्सी
    90 = नब्बे
    100 = सौ
    1.5 = डेढ़
    2.5 = ढाई
    1.25 = सवा
    half = आधा आधी
    quarter = पाव
    cup = कप
    glass = गिलास ग्लास
    katori = कटोरी
    bowl = कटोरा बाउल
    spoon = चम्मच
    plate = प्लेट
    thali = थाली
    piece = टुकड़ा पीस
    pieces = टुकड़े
    scoop = स्कूप
    slice = स्लाइस
    grams = ग्राम
    kilo = किलो
    litre = लीटर
    ml = मिली
    packet = पैकेट
    bottle = बोतल
    handful = मुट्ठी
    and = और
    with = साथ
    without = बिना
    a little = थोड़ा थोड़ी
    more = ज़्यादा ज्यादा
    small = छोटा छोटी
    big = बड़ा बड़ी
    fried = तला तली फ्राई
    boiled = उबला उबले उबली
    roasted = भुना भुने
    sweet = मीठा मीठी
    - = मैंने मैं ने का की के को में है था थी थे खाया खाई खाए खा लिया ली लिए पिया पी आज कल सुबह दोपहर शाम रात नाश्ता नाश्ते खाना भी
    rice = चावल भात
    dal = दाल
    roti = रोटी
    rotis = रोटियां रोटियाँ
    chapati = चपाती
    phulka = फुल्का
    paratha = पराठा पराँठा परांठा पराठे
    naan = नान
    puri = पूरी
    curd = दही
    milk = दूध
    egg = अंडा
    eggs = अंडे
    omelette = ऑमलेट आमलेट
    chicken = चिकन मुर्गा मुर्गी
    fish = मछली
    mutton = मटन
    paneer = पनीर
    sabzi = सब्ज़ी सब्जी
    aloo = आलू
    gobi = गोभी
    bhindi = भिंडी
    baingan = बैंगन
    palak = पालक
    matar = मटर
    rajma = राजमा
    chole = छोले
    chana = चना चने
    kadhi = कढ़ी
    khichdi = खिचड़ी
    pulao = पुलाव
    biryani = बिरयानी
    idli = इडली
    dosa = डोसा
    sambar = सांभर साम्भर
    upma = उपमा
    poha = पोहा
    samosa = समोसा समोसे
    pakora = पकोड़ा पकोड़े
    dhokla = ढोकला
    thepla = थेपला
    lassi = लस्सी
    chaas = छाछ
    tea = चाय
    coffee = कॉफ़ी कॉफी
    juice = जूस
    banana = केला
    bananas = केले
    apple = सेब
    mango = आम
    guava = अमरूद
    papaya = पपीता
    orange = संतरा
    grapes = अंगूर
    watermelon = तरबूज
    pomegranate = अनार
    sugar = चीनी
    ghee = घी
    oil = तेल
    butter = मक्खन बटर
    honey = शहद
    jaggery = गुड़
    ice cream = आइसक्रीम
    biscuit = बिस्कुट
    cake = केक
    chocolate = चॉकलेट
    bread = ब्रेड
    kheer = खीर
    halwa = हलवा
    laddu = लड्डू
    jalebi = जलेबी
    gulab = गुलाब
    jamun = जामुन
    protein = प्रोटीन
    shake = शेक
    oats = ओट्स
    ragi = रागी
    bajra = बाजरा
    jowar = ज्वार
    moong = मूंग मूँग
    sprouts = अंकुरित
    namkeen = नमकीन
    chutney = चटनी
    pickle = अचार
    papad = पापड़
    salad = सलाद
    soup = सूप
    pizza = पिज़्ज़ा पिज्जा
    burger = बर्गर
    sandwich = सैंडविच
    maggi = मैगी
    noodles = नूडल्स
    almonds = बादाम
    cashews = काजू
    raisins = किशमिश
    walnuts = अखरोट
    peanuts = मूंगफली
    bench = बेंच
    press = प्रेस
    squat = स्क्वाट स्क्वैट
    deadlift = डेडलिफ्ट
    pull = पुल
    push = पुश
    up = अप
    curl = कर्ल
    row = रो
    lunge = लंज
    plank = प्लैंक
    dumbbell = डम्बल डंबल
    barbell = बारबेल
    cable = केबल
    machine = मशीन
    reps = रेप्स बार
    set = सेट`);
  const WL = { 'ta-IN': window.Fast.lazy(TA), 'hi-IN': window.Fast.lazy(HI) };          // 1.78 (23): each made when that language is first heard, not when the app opens
  // each list's words also by their sound, so a spelling the list doesn't have is still found
  const BYKEY = {}; for (const l of Object.keys(WL)) BYKEY[l] = window.Fast.lazy(() => { const k = new Map(); for (const [w, en] of Object.entries(WL[l]())) { const s = key(latin(w, l)); if (s.length >= 3 && !k.has(s)) k.set(s, en); } return k; });
  const UNITS = new Set(['cup', 'glass', 'bowl', 'katori', 'ladle', 'spoon', 'teaspoon', 'plate', 'thali', 'piece', 'scoop', 'slice', 'grams', 'kilo', 'litre', 'ml', 'packet', 'bottle', 'handful']);
  const NOPLURAL = new Set(['katori', 'grams', 'kilo', 'litre', 'ml', 'thali']);
  const plural = u => (NOPLURAL.has(u) ? u : /(s|sh|ch)$/.test(u) ? u + 'es' : u + 's');
  const LINK = new Set(['and', 'with', 'without', 'a little', 'a lot of', 'more', 'small', 'big', 'medium', 'half', 'quarter']);
  const isNum = t => /^\d+(\.\d+)?$/.test(t);
  // Tamil adds "and", "with", "in" to the end of a word (இட்லியும் = idli and, சாதத்துடன் = with rice)
  const TA_END = [['த்துடன்', 'ம்'], ['த்தோடு', 'ம்'], ['த்தையும்', 'ம்'], ['த்தை', 'ம்'], ['யும்', ''], ['வும்', ''], ['ுடன்', '்'], ['ோடு', '்'], ['ும்', '்'], ['உம்', ''], ['டன்', ''], ['ில்', '்'], ['ை', '்']];

  const can = (l, ctx) => window.__v152 !== false && !!WL[l] && (ctx === 'food' || ctx === 'gym');
  // the English words GymDay knows for this box, by their sound
  let kidx = { ctx: '', n: -1, m: null };
  function known(ctx) {
    const K = window.Speech && window.Speech.known ? window.Speech.known(ctx) : null;
    if (!K) return null;
    if (kidx.ctx === ctx && kidx.n === K.size) return kidx.m;
    const m = new Map();
    for (const [w, n] of K) { if (w.length < 3 || /\d/.test(w)) continue; const s = key(w); const o = m.get(s); if (!o || n > o[1]) m.set(s, [w, n]); }
    kidx = { ctx, n: K.size, m }; return m;
  }
  function snap(lat, ctx) {          // the known English word that sounds like it, or ''
    const m = known(ctx); if (!m || lat.length < 3) return { w: '', exact: false };
    const s = key(lat), hit = m.get(s); if (hit) return { w: hit[0], exact: true };
    const lim = s.length >= 6 ? 2 : 1; let best = '', bd = lim + 1, bn = -1;
    for (const [k, [w, n]] of m) { if (k[0] !== s[0] || Math.abs(k.length - s.length) > lim) continue; const d = dist(s, k, lim); if (d < bd || (d === bd && n > bn)) { bd = d; best = w; bn = n; } }
    return { w: bd <= lim ? best : '', exact: false };
  }
  // one heard word -> { t (English, '' = leave out), opts (when not sure) }
  function one(raw, l, ctx) {
    const m = String(raw).normalize('NFC').match(/^(.*?)([,.!?;।]*)$/), w = m[1], comma = /[,;]/.test(m[2]);
    if (!w) return null;
    if (!/[ऀ-ॿ஀-௿]/.test(w)) return { t: w, comma };          // already in English letters or a number
    const L = WL[l](), K = BYKEY[l]();
    if (L[w] != null) return { t: L[w], comma };
    if (l === 'ta-IN') for (const [end, put] of TA_END) if (w.endsWith(end) && w.length > end.length + 1) { const b = w.slice(0, -end.length) + put; if (L[b] != null && L[b] !== '') return { t: L[b], comma }; }
    const lat = latin(w, l), s = key(lat);
    if (K.has(s)) return { t: K.get(s), comma };
    let tries = [lat];
    if (l === 'ta-IN') for (const e of ['aththudan', 'aththodu', 'udan', 'odu', 'aiyum', 'yum', 'vum', 'um', 'il']) if (lat.endsWith(e) && lat.length > e.length + 2) tries.push(lat.slice(0, -e.length) + (e.startsWith('aththu') ? 'am' : ''));
    for (const x of tries.slice(1)) { const k2 = key(x); if (K.has(k2) && K.get(k2)) return { t: K.get(k2), comma }; }
    for (const x of tries) { const f = snap(x, ctx); if (f.w) return f.exact ? { t: f.w, comma } : { t: f.w, comma, opts: [lat, w] }; }
    return { t: lat, comma, opts: [w] };          // not placed: its sound, underlined
  }
  function words(text, l, ctx) {
    const raw = String(text || '').trim().split(/\s+/).filter(Boolean), toks = [];
    for (const r of raw) { const o = one(r, l, ctx); if (o && o.t !== '') toks.push(o); else if (o && o.comma && toks.length) toks[toks.length - 1].comma = true; }
    // Hindi puts "with" after the food (दही के साथ: curd with): it goes before it in English
    if (l === 'hi-IN') for (let i = 1; i < toks.length; i++) if (toks[i].t === 'with' && !isNum(toks[i - 1].t) && !LINK.has(toks[i - 1].t) && !UNITS.has(toks[i - 1].t)) { const w = toks[i]; toks[i] = toks[i - 1]; toks[i - 1] = w; }
    // amounts first: "2 ice cream scoop" -> "2 scoops ice cream"; a comma before each new amount ("2 roti, 1 katori dal")
    const items = []; let cur = [];
    const START = t => isNum(t) || t === 'a little' || t === 'a lot of';
    for (const t of toks) { if (START(t.t) && cur.length && !(cur.length === 1 && isNum(cur[0].t)) && !LINK.has(cur[cur.length - 1].t)) { items.push(cur); cur = []; } cur.push(t); if (t.comma) { items.push(cur); cur = []; } }
    if (cur.length) items.push(cur);
    const out = [];
    items.forEach((it, i) => {
      if (it.length >= 3 && isNum(it[0].t) && UNITS.has(it[it.length - 1].t) && !UNITS.has(it[1].t)) { const u = it.pop(); it.splice(1, 0, u); }
      if (it.length >= 2 && isNum(it[0].t) && +it[0].t > 1 && UNITS.has(it[1].t)) it[1] = Object.assign({}, it[1], { t: plural(it[1].t) });
      it.forEach((t, j) => out.push({ t: t.t + (j === it.length - 1 && i < items.length - 1 ? ',' : ''), opts: t.opts }));
    });
    return out.map(o => (o.opts ? { t: o.t, opts: o.opts.filter(Boolean) } : { t: o.t }));
  }
  return { can, words, latin, key, one };
})();
