/* GymDay 1.79 · Foods whose numbers were wrong in the list, put right in this person's own log too (fixed179.js). Every change to something that is there is told, from what to what, and the person can change it. So: a row on the Food page when the log or My foods
   holds one of them as it was; the page lists each one, old → new, all ticked; Fix, or leave them. Nothing is changed before that. FIX: 70 packets whose label was typed for one portion and
   12 dishes of the Indian recipe table, the chicken momos and two of Domino's, [name, kcal, protein, carbs, fat, fibre in 100 g as it was, as it is]. OUT: taken out, no right number known. window.__fixed179 = false: not there. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__fixed179 === false) return;
  const { ACT, esc } = A, D = S.data, M = S.meta, num = v => +v || 0, r1 = v => Math.round(v * 10) / 10, DAY = 864e5, KS = ['kcal', 'p', 'c', 'f', 'fib'], $ = q => document.querySelector(q);
  const FIX = {
    "p8904123551178":["A-1 Chips Banana Wafers",[172,4,20,8,1],[538,12.5,62.5,25,3.1]],
    "p8909081008269":["Sunfeast MOM'S MAGIC ghee roasted cashew & almond biscuits",[96,1.4,13.8,4,0],[480,7,69,20,0]],
    "p8906151234498":["Baked Pizza Sticks By Snackible",[283,7.3,45.3,8,2.7],[377,9.7,60.4,10.7,3.6]],
    "p8901414004375":["Biicano All time mixture",[160,4,14,10,0],[533,13.3,46.7,33.3,0]],
    "p8906082577466":["Cornitos Crusties Italian Cheese Potato Puffs",[129,2,19,5,1],[461,7.1,67.9,17.9,3.6]],
    "p8906117363538":["Country Delight Makhana",[105,1.5,12.7,4.7,2.8],[525,7.5,63.5,23.5,14]],
    "p8906066702037":["Kettle Studio Potato chips - Tandoori chicken tikka flavoured",[145,2,15,8.5,1],[483,6.7,50,28.3,3.3]],
    "p6009510806151":["Lay's Classic Salted Chips",[100,1.2,9.4,6.2,0.6],[500,6,47,31,3]],
    "p8906009537351":["Naturell Max Protein Chips",[220,8.5,24.5,11.5,3.3],[367,14.2,40.8,19.2,5.5]],
    "p8904359401841":["Ol’tymes Banana chips Peri-Peri",[144,0.7,15.3,8.9,0.9],[497,2.4,52.8,30.7,3.1]],
    "p8908013328222":["Open Secret Nutty Chips",[153,4,15,8,0],[510,13.3,50,26.7,0]],
    "p8906151231374":["Ragi chips - Snackable",[255,3.1,40.6,5.2,0],[464,5.6,73.8,9.5,0]],
    "p8906151234214":["Snackible Chickpea Popped Chips",[121,3.2,21,2.6,2.3],[403,10.7,70,8.7,7.7]],
    "p0890497000542":["Stonefire Naan crisps",[130,2,18,5,1],[433,6.7,60,16.7,3.3]],
    "p8906088705146":["99% Cacao Dark Chocolate",[60,1,1.9,4.5,1.5],[600,10,19,45,15]],
    "p8901058015409":["Milkybar Milk Chocolate",[63,1.3,6,3.6,0],[525,10.8,50,30,0]],
    "p8906042150074":["Anil Finger Millet Vermicelli",[164,5,36,0,2],[364,11.1,80,0,4.4]],
    "p8901595963461":["Capital Foods Manchow Instant Noodles",[255,7.4,33.2,10.3,0],[425,12.3,55.3,17.2,0]],
    "p9421007140468":["Ghiotti Fusilli",[292,10,59.2,1.2,2.2],[365,12.5,74,1.5,2.8]],
    "p8908022918025":["Jify Chilli Flavour Instant Ramen Noodles",[296,15.9,49.9,5.8,4.4],[344,18.5,58,6.7,5.1]],
    "p8908022918018":["Jify Umami Flavour Instant Ramen Noodles",[307,15.2,52.4,4.9,0],[349,17.3,59.5,5.6,0]],
    "p8901058023800":["Maggi 2-minute noodles Masala",[310,6,43,13,2],[443,8.6,61.4,18.6,2.9]],
    "p8901058009729":["Maggi Masala Veg Atta Noodles",[314,7.7,50.4,10.3,4.5],[433,10.6,69.5,14.2,6.2]],
    "p8901058006100":["Maggi Masala Veg Atta Noodles with Spinach",[316,8.8,49,10.9,0],[436,12.1,67.6,15,0]],
    "p8901058003017":["Maggi Pazzta Masala Penne",[279,8.9,58,2,3.5],[401,12.8,83.5,2.9,5]],
    "p8901058005653":["Maggi spicy",[318,8.2,48.7,10.1,0],[418,10.8,64.1,13.3,0]],
    "p8901058005851":["Nestle Maggi Atta Noodles",[321,8.1,50.1,11.1,4.1],[443,11.2,69.1,15.3,5.7]],
    "p8908012945055":["Pink Harvest Farms 100% Moong and Edmame spaghetti",[185,21.2,18,3,10],[370,42.4,36,6,20]],
    "p8906065794613":["Pran Mr.Noodles",[229,5,33,8.5,0],[458,10,66,17,0]],
    "p8906131682417":["Slurp Farm Millet Noodles",[196,6.2,40.5,1.8,6],[344,10.9,71.1,3.2,10.5]],
    "p8906131680581":["Slurrp Farm Millet Noodles",[196,6.3,36.3,0.3,5.6],[392,12.6,72.6,0.6,11.2]],
    "p8906143041400":["Yu Jalapeno Cheese Instant Noodles",[336,12,40,14.7,9.3],[448,16,53.3,19.6,12.4]],
    "p8904209305015":["Aachi Gram flour",[117,3.3,13.3,5,3.3],[390,11,44.3,16.7,11]],
    "p8906042150197":["Anil Foxtail Millet Vermicilli",[170,5,37,0,6.7],[378,11.1,82.2,0,14.9]],
    "p8901725006693":["Besan",[111,6.8,18.6,1.7,2.8],[370,22.7,62,5.7,9.3]],
    "p8908013252152":["Fit flex Granola",[94,1.9,16.8,1.1,1.3],[427,8.6,76.4,5,5.9]],
    "p8901042967325":["MTR POHA 60 g",[249,4.8,40.3,7.2,1.8],[415,8,67.2,12,3]],
    "p8906014906098":["Savvy Corn flakes",[112,2,25.8,0.1,1],[373,6.7,86,0.3,3.3]],
    "p8904221697860":["Atom As It Is Whey Protein",[135,27,4.7,1,0],[386,77.1,13.4,2.9,0]],
    "p0754083605446":["Big Muscle Essential Whey Protein",[188,24,17,3,2.6],[392,50,35.4,6.2,5.4]],
    "p8906173702395":["Bm Orange Fizzy Whey",[120,24.2,4.6,0.6,0],[400,80.7,15.3,2,0]],
    "p8908008553264":["MyFitFuel Advance MFF WHEY PROTEIN (chocolate Fudge)",[139,24.8,4.6,1.4,0],[397,70.9,13.1,4,0]],
    "p5056185747204":["MYPROTEIN Impact Whey Isolate",[95,22,1.5,0.1,0],[380,88,6,0.4,0]],
    "p8906198981119":["True Basics Whey Isolate",[138,28,4.1,1.1,0],[406,82.4,12.1,3.2,0]],
    "p8906047522364":["DiSano Olive Pomace Oil",[126,0,0,14,0],[900,0,0,100,0]],
    "p8906082524255":["Kerala virgin coconut oil",[41,0,0,4.6,0],[820,0,0,92,0]],
    "p6299200064750":["Natur's Organic Extra Virgin Olive Oil",[126,0,0,14,0],[840,0,0,93.3,0]],
    "p8908000655225":["Roja Agmark Ghee",[126,0,0,14,0],[900,0,0,100,0]],
    "p8901030699085":["Tomato Ketchup Kissan",[20,0.2,4.6,0.1,0.1],[133,1.3,30.7,0.7,0.7]],
    "p8904256715478":["Big Basket Good Diet GoodDiet Protein Bar Coconut",[285,20,18.5,14.5,9.5],[438,30.8,28.5,22.3,14.6]],
    "p8906081128812":["Happilo Dryfruit Bar",[84,2.3,5.5,5.9,0.6],[560,15.3,36.7,39.3,4]],
    "p8906081128836":["Happilo Dryfruit Bar - Choco Almonds",[82,2.4,5.8,5.5,0.8],[547,16,38.7,36.7,5.3]],
    "p8904008100415":["Naturo Mango Fruit Bars",[27,0.1,6.5,0,0.5],[386,1.4,92.9,0,7.1]],
    "p8908013479368":["The whole truth Coffee cocoa mini",[128,7.4,10.1,6.4,2.8],[474,27.4,37.4,23.7,10.4]],
    "p6901045144350":["Yoga bar",[180,6.3,28.6,5.4,4.1],[400,14,63.6,12,9.1]],
    "p8908005144090":["Yoga Bar Chocolate Chunk Nuts",[157,4.7,24.3,5.6,3.2],[413,12.4,63.9,14.7,8.4]],
    "p8901786030507":["Everest Pani Puri Masala",[17,0.4,3,0.4,0],[340,8,60,8,0]],
    "p8901786411009":["Kashmiri Red Chilli Powder Everest",[20,1,2,1,0],[400,20,40,20,0]],
    "p8906006720497":["Lion Layina Dates",[83,0.4,20.3,0.1,1.8],[332,1.6,81.2,0.4,7.2]],
    "p8908004415177":["Marco Crunchy Peanut Butter",[209,8,6,17,1],[653,25,18.8,53.1,3.1]],
    "p8904327600788":["MyFitness Peanut Butter (Coffee Flavour)",[205,8,6,16,2],[641,25,18.8,50,6.2]],
    "p8904327600917":["Myfitness Unsweetened Peanut Butter Crunchy",[204,10.1,6.2,15.4,2.6],[638,31.6,19.4,48.1,8.1]],
    "p8906161670163":["Loyka Almond Brittle Dates",[121,2.6,13.5,6.3,0],[484,10.4,54,25.2,0]],
    "p4906426980222":["4700bc Instant Popcorn",[139,2,15,8,3],[496,7.1,53.6,28.6,10.7]],
    "p8904192215902":["Rice cakes mix masala",[104,3.7,21.5,0.4,2.5],[371,13.2,76.8,1.4,8.9]],
    "p8906009079646":["Unibic Sugar Free Cookies",[134,2.4,18.6,7.4,0],[447,8,62,24.7,0]],
    "p8901063166257":["Britannia Tiger Kreemz Chocolate Bar",[140,2,24,4,0],[452,6.5,77.4,12.9,0]],
    "p8901088141260":["Soffola Masala oats",[133,2.8,23.8,3,2.4],[391,8.2,70,8.8,7.1]],
    "p0890282001433":["Step One Foods Lemon Almond Bar",[170,4,21,8,5],[415,9.8,51.2,19.5,12.2]],
    "p8904335606055":["Yoga Bar High Protein Oats",[177,13,26,3.6,5.6],[354,26,52,7.2,11.2]],
    "iASC127":["Tamarind rice (Chintapandu pulihora/Puliyodharai/Puli sadam/Huli anna)",[373,7.5,65.1,8.5,5.1],[180,3.1,26.6,6.7,0.9]],
    "iBFP153":["Appam",[268,3.1,13.3,22.6,6.2],[160,2.8,31.7,2.2,1]],
    "iASC126":["Curd rice (Dahi bhaat/Dahi chawal/ Perugu annam/Daddojanam/Thayir saadam)",[196,5.8,32.9,4.3,2.1],[108,2.9,16.6,3.1,0.2]],
    "iOSR075":["Cabbage manchurian (Pattagobhi manchurian)",[224,0.6,4.8,22.5,0.4],[193,2.2,17.9,12.3,2.1]],
    "iOSR076":["Gobi 65",[278,0.6,3.6,29.1,0.6],[213,3.5,23.2,11.8,2.4]],
    "iOSR016":["Mango malpua",[335,1.6,12.8,30.7,2.1],[367,3.6,47.8,18.1,0.8]],
    "iASC321":["Kulfi",[98,3.2,11.3,4.7,0.1],[206,6.8,21.7,10.7,0.2]],
    "iOSR139":["Dal makhani",[74,3.3,8,3.1,2.3],[139,3.1,7,10.9,2]],
    "iBFP199":["Mutton seekh kebab",[134,11.3,3.1,8.4,1.9],[280,20.3,3.2,20.1,0.6]],
    "iBFP194":["Mutton korma",[116,7.1,2.5,8.5,0.8],[183,7.1,3.5,15.8,0.8]],
    "iBFP393":["Rasmalai",[136,1.6,29.2,2.1,0.1],[181,7.4,18.5,9,0.2]],
    "iASC282":["Rice kheer (Chawal ki kheer)",[75,2.3,10,3,0.2],[136,4.3,19.5,4.8,0.5]],
    "echickenmomos":["Chicken momos (steamed)",[210,6.2,26.4,8.2,2.8],[183,9.5,22.3,6.1,1.1]],
    "g189f8571f":["Chicken momos, fried",[291,6.2,26.4,17.2,2.8],[264,9.5,22.3,15.1,1.1]],
    "cdom-paneer-tikka-stuffed-garlic-bread":["Domino's Paneer Tikka Stuffed Garlic Bread",[214,5.4,29.5,8.3,0],[260,9.7,31,11,1.7]],
    "cdom-zingy-parcel-veg":["Domino's Zingy Parcel Veg",[344,10.3,43.1,14.5,0],[311,8,35.5,15,2]],
    // 1.80: dry sweets whose numbers still held the water of their recipe
    "iASC382":["Peanut brittle (Moongfali ki chikki)",[320,6.9,47.5,11.1,2.6],[455,9.7,67.0,15.6,3.7]],
    "iBFP412":["Sesame chickpeas brittle (Til aur channe ki chikki)",[283,8.5,50.5,4.7,5.5],[401,11.8,70.1,6.5,7.6]],
    "iBFP413":["Murmura chikki",[254,2.1,59.6,0.3,0.4],[385,3.2,91.7,0.5,0.6]],
    "iASC506":["Ginger candy (Adrak ki candy)",[196,0.7,50.4,0.3,1.7],[333,1.1,79.7,0.5,2.7]],
    "iBFP397":["Danedar burfi",[103,3.2,12.3,4.7,0.1],[422,12.9,49.7,19.0,0.4]],
    "iASC466":["Spinach burfi (Palak burfi)",[121,2.7,12.8,6.8,1.2],[385,8.3,39.2,20.8,3.7]],
    "iBFP560":["Spinach peanut burfi (Palak aur mungfali ki burfi)",[105,3.4,13.6,4.4,2.1],[343,10.4,41.7,13.5,6.4]],
    "iBFP403":["Pumpkin coconut burfi (Kaddu aur nariyal ki burfi)",[186,1.8,17.0,12.7,4.3],[387,3.5,33.2,24.8,8.4]] };
  const OUT = { "iASC489":["Moong dal mixture",159],"iOSR138":["Garlic soup",195],"iBFP201":["Indian lamb and egg curry (Nargisi kofta)",336],"iBFP250":["Jackfruit kofta curry (Kathal ka kofta curry)",321],"iOSR102":["Khakhra",178],"iOSR108":["Khakhra chaat",359],"iASC368":["Peanut cutlet (Mungfali ke cutlet)",699],"iASC046":["Sesame toast",495],"iASC460":["Spinach peanut namak paras (Palak moongfali namak paras)",520],"iBFP604":["Stuffed bittergourd (dry) (Bharwa karela)",218],"iBFP210":["Vegetarian nargisi kofta curry",332],"iBFP249":["Yam kofta curry (Zimikand/Suran kofta curry)",323],"p8904083511601":["24 Mantra Organic Flax Seeds",90],"p8906125982745":["4700 BC Gourmet Snacks Cheese and caramel popcorn",291],"p8906125980192":["4700BC popcorn",140],"p8906021128377":["Aachi kashmiri chilli powder",44],"p8906095290390":["Adukale Rasam Powder",108],"p8908006779024":["Ajmi RICE POWDER",120],"p8938506900857":["Alluvia Chocolatier Dark Chocolate Signature Hoi An",89],"p8901262030458":["Amul Ghee",496],"p8904124107497":["Ananda Pasteurized Double Toned Milk",11],"p8904355400190":["Apollo Omega-3 Fish Oil",10],"p8901774006088":["Badshah Chat Masala 50g",41],"p8901774002509":["Badshah Chicken Biryani Masala 100g",60],"p8901774002257":["Badshah Curry Masala 100g",45],"p8901774001625":["Badshah Meat Masala 50G",52],"p8901774006149":["Badshah Pani Puri Masala 50g",8],"p8901774002387":["Badshah Premium Garam Masala 100g",62],"p8901774002370":["Badshah punjabi garam masala",50],"p8901774002219":["Badshah Rasam Masala 100g",60],"p8906133400590":["Be Bodywise Vegan Plant Protein Powder",91],"p8901725193119":["Bingo",52],"p8906019564132":["Bites! Ratlami Sev",5],"p8904474000530":["BONN Prime Time Brown Bread",385],"p8903875394019":["Bread House Milk n sugar bun",315],"p9100010486625":["Breadberries Choco Chip Cookies",625],"p8901063405011":["Britannia Cow's ghee",194],"p8906081920454":["Carbamide Forte Flaxseed Oil",13],"p8906081921109":["Carbamide Forte Salmon Fish Oil",11],"p8906022370843":["Cashews",630],"p19060477":["Charliee Butter Chakli",133],"p8904071700031":["Chheda's Masala Banana Chips",160],"p6926858900948":["Dahaoda Butter Seeds of Sunflower",192],"p8906146241128":["Dangaram Cold Pressed Sesame Oil",543],"p8906048502105":["Danone Protinex Rich Chocolate Flavour",125],"p8901246007018":["Demonte Ketchup",286],"p8901440023043":["Eastern Chilli Powder",44],"p0004444444392":["Eatrite Corn flakes",95],"p8908019822243":["Flavours of Calicut Jackfruit Chips",254],"p0075779311145":["Florida Crystals Organic Raw Cane Sugar",536],"p0692058015732":["Global Choice Phool Makhana",90],"p8904132926820":["Good Life Besan (Coarse)",122],"p8902901223347":["Good life poha/aval mota",50],"p8906001023012":["Gowardhan Ghee",45],"p0904063230072":["Haldirams nut crackers",220],"p8904043904702":["Happilo Californiaan Almonds",94],"p8906009200866":["Harvest Crunch White Oats",122],"p8908019517385":["Hot Chips Potato & Chilli",296],"p8908007323875":["Hungritos Aloo Popcorn",160],"p5059883417059":["Impact Whey Protein",116],"p2000000152720":["Jeesha Mustard Oil",152],"p5060250610058":["Kabuto Noodles Chicken Ramen",64],"p8908004010556":["Karachi bakery Chand biscuits",340],"p8901499008411":["Kellogg’s Muesli With 21% fruit & nuts",59],"p8904344620462":["LaVida Cinnamon & Brown Sugar Biscuits",100],"p8906006720114":["Lion Qyno Dates",16],"p8901058008050":["Maggi",384],"p8901058900194":["Maggi 2 Minute Noodle",389],"p8901058010619":["Maggi cheese noodles",319],"p8901058010602":["Maggi Noodles BBQ",330],"p8901058851298":["Maggi Noodles Masala 70Grm Pc",437],"p0011458003055":["Maggi Pazzta",321],"p8901058003000":["Maggi Pazzta Cheese Macaroni",321],"p8901058002997":["Maggi Pazzta mashroom",317],"p8901058002683":["Maggi Spicy Garlic 2 Minute Noodles",331],"p8901058030792":["Maggi Veg Atta Noodles",325],"p8901058009699":["Maggie Atta Noodles",314],"p8901058024425":["Maggie Double Masala Instant Noodles",369],"p8901058003734":["Maggie korean noodles",321],"p8908016793768":["Master Chow Instant Noodles",348],"p9556032030733":["Maxcrunch (Tango Chocolatey Rice Cereal)",185],"p8906135191458":["Moi Soi Hakka Noodles",311],"p8908006646937":["Mr Makhana Pickle Tickle",128],"p8901042958347":["Mtr Chilli powder",44],"p0310002968179":["MTR Rice Sevai",299],"p8908003059044":["Murali Refined Soyabean Oil",0],"p6416655453056":["Naachi's Wheat Bread",350],"p8901414000346":["Natkhat Nimbu Lemon Hit Namkeen",138],"p8906083303729":["Naturally Yours Multi Millet Istant Noodles",160],"p8906060630299":["Navya Milk Bread",329],"p89007365":["Nestlé Bar One",122],"p8901058002294":["Nestlé Maggi Manchurian Noodles",333],"p8901058003970":["Nestlé Munch Crunchilicious Cereal",279],"p8901058012897":["Nestlé Munch Crunchilious Cereal",279],"p0024433125123":["Nirav Instant Khichdi Instant Rice & Moong Mix",170],"p8906003926588":["Non Stop Popcorn",41],"p8906145151190":["Noto Kunafa Crackle Ice Cream Mini",40],"p8908000462076":["NutrAmla Amla Candy",138],"p8906151000055":["NutroVally Raw Pumpkin Seeds",15],"p8906069403566":["Organic almond",28],"p8906047700427":["Organic Brown Sugar (Desi Khand)",180],"p8908022325038":["Parag Pasteurised Homogenised Double Toned Milk",26],"p8901719100369":["Parle Bis Hide &seek",161],"p8901764052910":["Pepsi Limca",100],"p4796008920049":["Real Mixed fruit juice",52],"p8906009532172":["RiteBite Max Protein Daily Choco Almond",179],"p8906009532981":["RiteBite Nutrition Bar Nuts & Seeds",110],"p0754523755670":["Roasted almond",443],"p8906002080113":["Sakthi Masala Chilli Powder",44],"p8906156487165":["Spices Khetika Coriander powder",20],"p8906156488445":["Spices Khetika Turmeric powder",25],"p8906161540251":["Stroom Protein bar",191],"p8901662028413":["Suhana Chilli Powder",55],"p8906152261257":["Sunder Surati Mixture",109],"p8901725005924":["Sunfeast Yippee",560],"p8908024977396":["Super You Cookies And Cream Protein Wafer",238],"p8908024977020":["Superyou Protein Wafer",190],"p8906142014108":["Swetha Bhel Mix",433],"p0726684763108":["Tall Tree Cheese sourdough Crackers",280],"p8904256700467":["Tasties Hakka Noodles, Veg",260],"p3940076132779":["The Bakers Dozen Multigrain Loaf Sourdough",344],"p3948764041259":["Thumbs Up (Indian coke)",126],"p8902080011032":["Tropicana Apple Juice",94],"p8901058022216":["Veg Atta Noodles",325],"p6909045692499":["Wow Veg Manchurian Noodles",376],"p8904335606031":["Yoga Bar Protein Wafer Dark Chocolate",187],"p8906143040335":["Yu Chilli Chicken Noodles",182],"p8203143041400":["Yu Instant Noodles Jalapeno Cheese Zero Oil Noodles",140],"p8906143040762":["Yu Korean Ramen",163] };
  const at = (v, g) => { const o = {}; KS.forEach((k, i) => { o[k] = i ? r1(v[i] * g / 100) : Math.round(v[i] * g / 100); }); return o; }, near = (a, b) => Math.abs(a - b) <= Math.max(3, .05 * b);
  /** What in the log and in My foods still has the wrong numbers, untouched by the person: [{ e, j, m, g, id, n, a, b }] and, with no right number, { e, id, n, bad } */
  const N0 = new Set(['iASC382', 'iBFP412', 'iBFP413', 'iASC506', 'iBFP397', 'iASC466', 'iBFP560', 'iBFP403', 'iASC489']), due = id => (N0.has(id) ? !M.fx0 : !M.fx9);          // 1.80: these nine are asked about after an answer to 1.79's
  function find() {
    const l = [], since = Date.now() - 180 * DAY; for (const e of D.food) {
      if (!(e.t >= since) || (e.fid && !due(e.fid))) continue; const x = FIX[e.fid] || null, g = num(e.g); if (x && g > 0 && near(num(e.kcal), x[1][0] * g / 100)) l.push({ e, g, id: e.fid, n: x[0], a: at(x[1], g), b: at(x[2], g) }); else if (OUT[e.fid] && g > 0 && near(num(e.kcal), OUT[e.fid][1] * g / 100)) l.push({ e, id: e.fid, n: OUT[e.fid][0], bad: OUT[e.fid][1] });
      else if (Array.isArray(e.items)) e.items.forEach((it, j) => { const y = FIX[it.fid], w = num(it.g); if (y && due(it.fid) && w > 0 && near(num(it.kcal), y[1][0] * w / 100)) l.push({ e, j, g: w, id: it.fid, n: y[0], a: at(y[1], w), b: at(y[2], w) }); });
    }
    for (const m of D.myFoods || []) { const id = 'p' + String(m.code || ''), x = m.code && FIX[id], g = num(m.g); if (x && due(id) && g > 0 && near(num(m.kcal), x[1][0] * g / 100)) l.push({ m, g, id, n: x[0], a: at(x[1], g), b: at(x[2], g) }); }
    return l;
  }
  const on = () => window.__fixed179 !== false && !(M.fx9 && M.fx0), cache = { k: '', l: [] }; const list = () => { const k = `${D.food.length}|${(D.myFoods || []).length}|${M.fx9 || 0}|${M.fx0 || 0}`; if (cache.k !== k) { cache.k = k; cache.l = on() ? find() : []; } return cache.l; };
  const row = () => { const l = on() ? list() : []; if (!l.length) return ''; const n = new Set(l.map(x => x.id)).size, r = l.find(x => x.b); return `<div class="card n-rowsbox nf-k9" id="fx9">${N.row('fx9Open', 'calculator', n === 1 ? `${esc(l[0].n)}: the numbers were wrong` : `${n} foods had wrong numbers`, r ? `${FIX[r.id][1][0]} → ${FIX[r.id][2][0]} kcal in 100 g. See them and fix your log` : 'See which, and what to do')}</div>`; };
  const when = e => `${new Date(e.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`, MN = { b: 'breakfast', ms: 'morning snack', l: 'lunch', es: 'evening snack', d: 'dinner' };
  let L = null; const go = () => { const n = L.filter(x => x.on).length, b = $('#fx9Go'); if (b) { b.disabled = !n; b.textContent = n ? `Fix ${n === 1 ? 'it' : `these ${n}`}` : 'Nothing ticked'; } };
  ACT.fx9Open = () => {
    L = list().map(x => Object.assign({}, x, { on: x.b ? 1 : 0 })); const f = L.filter(x => x.b), o = L.filter(x => x.bad != null), seen = new Set();
    A.openSheet(`<h2>These numbers were wrong</h2><p class="small muted">${f.length ? 'The food list had one portion’s numbers as if they were for 100 g, or a recipe counted wrongly. It is right now. Your log keeps the old numbers until you fix them.' : ''}</p>
      ${f.length ? `<div class="us-ear">${L.map((x, i) => (x.b ? `<label class="us-el"><input type="checkbox" data-fx9="${i}" checked><span class="grow"><b>${esc(x.n)}, ${Math.round(x.g)} g</b><span class="xs muted">${x.e ? `${esc(when(x.e))}${MN[x.e.meal] ? ', ' + MN[x.e.meal] : ''}` : 'in My foods'}: ${x.a.kcal} → <strong>${x.b.kcal} kcal</strong>, protein ${x.a.p} → ${x.b.p} g</span></span></label>` : '')).join('')}</div>` : ''}
      ${o.length ? `<h3 class="mt16">Taken out of the list</h3><p class="small muted">Their label can’t be right, and nobody has shared a better one. Scan them again, or photograph the label.</p><p class="small mt8">${o.filter(x => !seen.has(x.id) && seen.add(x.id)).map(x => `${esc(x.n)} (${x.bad} kcal in 100 g)`).join('<br>')}</p>` : ''}
      <div class="row mt16">${f.length ? `<button type="button" class="btn" data-act="fx9No">Leave them</button><button type="button" class="btn primary grow" id="fx9Go" data-act="fx9Fix">Fix</button>` : `<button type="button" class="btn primary grow" data-act="fx9No">Understood</button>`}</div>`, s => { s.addEventListener('change', e => { const i = e.target && e.target.dataset ? e.target.dataset.fx9 : null; if (i == null || !L) return; L[+i].on = e.target.checked ? 1 : 0; go(); }); }); if (f.length) go();
  };
  const done = () => { M.fx9 = M.fx9 || Date.now(); M.fx0 = Date.now(); cache.k = ''; S.saveMeta(); A.closeSheet(); A.rerender(); };
  ACT.fx9No = () => { L = null; done(); };
  ACT.fx9Fix = () => {
    if (!L) return; const l = L.filter(x => x.on && x.b), was = new Map(), f9 = M.fx9, f0 = M.fx0; L = null; const keep = o => { if (!was.has(o)) was.set(o, JSON.stringify(o)); };
    const put = (o, b) => { o.kcal = b.kcal; for (const k of KS.slice(1)) if (b[k] > 0) o[k] = b[k]; else delete o[k]; };
    for (const x of l) { if (x.m) { keep(x.m); put(x.m, x.b); if (Array.isArray(x.m.hx)) { const q = FIX[x.id][2][0] / FIX[x.id][1][0]; x.m.hx = x.m.hx.map(h => (h == null ? h : r1(h * q))); } continue; } keep(x.e); if (x.j == null) { put(x.e, x.b); if (x.e.b) { const v = FIX[x.id][2]; x.e.b = Object.assign({}, x.e.b, { kcal: v[0], p: v[1], c: v[2], f: v[3], fib: v[4] }); } } else { const it = x.e.items[x.j]; for (const k of KS) { const v = num(x.e[k]) - num(it[k]) + x.b[k]; if (k === 'kcal') x.e.kcal = Math.max(0, Math.round(v)); else if (r1(v) > 0) x.e[k] = r1(v); else delete x.e[k]; } put(it, x.b); if (it.per && typeof it.per === 'object') { const v = FIX[x.id][2]; it.per = Object.assign({}, it.per, { kcal: v[0], p: v[1], c: v[2], f: v[3] }); } } }
    S.save(true); done(); const back = () => { for (const [o, j] of was) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, JSON.parse(j)); } if (f9) M.fx9 = f9; else delete M.fx9; if (f0) M.fx0 = f0; else delete M.fx0; cache.k = ''; S.saveMeta(); S.save(true); A.rerender(); }; const say = `${l.length} ${l.length === 1 ? 'entry' : 'entries'} fixed`; if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(say, back); else window.toast(say);
  };
  window.Fixed179 = { FIX, OUT, N0, find, row, list };
})();
