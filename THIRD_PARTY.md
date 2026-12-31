# Third-party content in GymDay

GymDay's own code is under the MIT Licence (see [LICENSE](LICENSE)). The 3D body, the data, the pictures, the fonts and the libraries below come from other people. They are **not** under GymDay's MIT Licence: each keeps its own licence or terms, as listed here. The same credits are shown in the app under **Settings → About GymDay**.

## The 3D body and its muscles

- **BodyParts3D**, © The Database Center for Life Science, licensed under CC Attribution 4.0 International (https://lifesciencedb.jp/bp3d/). Changed for GymDay: put together, simplified, shaped and animated.
  Files: `android/app/src/main/assets/www/3d/` (`body3m.bin`, `body3m.json`), and the pictures drawn from it in `android/app/src/main/assets/www/anatomy/` and `android/media/`. The movements in `3d/moves/` were made for GymDay.
- **three.js** draws it. MIT Licence, © 2010–2026 three.js authors. https://threejs.org
  File: `android/app/src/main/assets/www/3d/three.gd.js`

## Exercise photos and steps

- **free-exercise-db**: exercise photos (resized to 480 px) and their steps. Public domain. https://github.com/yuhonas/free-exercise-db
  Files: `android/app/src/main/assets/www/img/`, `android/app/src/main/assets/www/exercises.js`

## Pictures of real things

- **Fluent Emoji** by Microsoft: many of the shapes beside the weight you lifted and the food you logged (elephant, lorry, whale…). MIT Licence, © Microsoft Corporation. https://github.com/microsoft/fluentui-emoji
  The others were made for GymDay. Files: `android/app/src/main/assets/www/lifted171.js`, `real172.js`

## Food data

The food tables are `android/app/src/main/assets/www/foods.js` and `foodmicro.js`. Each food in them names its source.

| Source | Licence or terms |
|---|---|
| US Department of Agriculture, FoodData Central (FNDDS 2021–2023 and SR Legacy; its Branded Foods for barcodes, looked up online) | Public domain |
| Indian Nutrient Databank (INDB) by Anuvaad Solutions (Vijayakumar A. et al., *Current Developments in Nutrition*, 2024) | Open access. Credited |
| Indian Food Composition Tables 2017 (Longvah T., Ananthan R., Bhaskarachary K. and Venkaiah K., National Institute of Nutrition, ICMR, Hyderabad) | © 2017 National Institute of Nutrition, ICMR. Cited the way the book asks |
| McCance and Widdowson's Composition of Foods Integrated Dataset 2021 (UK) | Contains public sector information licensed under the Open Government Licence v3.0 |
| AUSNUT 2023, Food Standards Australia New Zealand | CC BY 4.0 |
| FAO/INFOODS Food Composition Table for Western Africa 2019 | CC BY-NC-SA 3.0 IGO (non-commercial, share alike) |
| FAO, *Sorghum and millets in human nutrition* (1995): finger millet (ragi) | © FAO. Credited |
| Open Food Facts: about 8,900 Indian packets, and barcodes looked up online | © Open Food Facts contributors. Database under the Open Database Licence (ODbL) 1.0. Product data in GymDay that came from Open Food Facts is shared under the ODbL 1.0 too |
| Restaurant chains: McDonald's India (North & East) and Pizza Hut nutrition booklets; KFC, Burger King, Subway, Starbucks, La Pino'z, Wow! Momo and Third Wave Coffee as listed on Swiggy (Nov 2026); a few Domino's items from FatSecret India | Facts as published by each chain. The names and trademarks belong to their owners. GymDay is not linked to any of them |
| Brand labels (protein powders, drinks, packets) | Numbers from each maker's own label, website or pharmacy listing (Nov 2026). The names and trademarks belong to their owners |

The food versions (rice by variety, rotis by flour and so on) are worked out by GymDay from these tables, and each has a note saying how.

## Health numbers

- ICMR-NIN, *Nutrient Requirements for Indians: RDA and EAR – 2020*, and the *Dietary Guidelines for Indians*. https://www.nin.res.in
- US National Academies' intakes, as summed up by the NIH Office of Dietary Supplements, where ICMR-NIN gives no amount (for example plant omega-3). https://ods.od.nih.gov
- The World Health Organization, the US CDC and published studies: each number in the app has a **Sources** line with links to the original pages. The list is in `android/app/src/main/assets/www/src170.js`.

## Icons and fonts

- **Lucide** (https://lucide.dev): the line icons that GymDay did not draw itself. ISC Licence, © 2026 Lucide Icons and Contributors. The licence text is at the top of `android/app/src/main/assets/www/setkit.js`.
- **Outfit**: the numbers in the widgets, the notifications and the pictures to share. © 2021 The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts), SIL Open Font License 1.1 (https://openfontlicense.org).
  Files: `android/app/src/main/assets/www/font/`, `android/app/src/main/res/font/`, `ios/Fonts/`

## The check of photos before they go into a club

- **NSFW JS** (https://github.com/infinitered/nsfwjs), its small model `mobilenet_v2_mid`: © 2019 Infinite Red, Inc., MIT Licence. The arithmetic that runs it is GymDay's own. Files and licence text: `android/app/src/main/assets/www/chk/`

## Libraries the apps download when they are built

- **Moonshine Voice** (https://github.com/moonshine-ai): speech to text on the phone, with its English Small Streaming model (downloaded in the app only if you choose it). MIT Licence, © Moonshine AI. It uses **ONNX Runtime**, MIT Licence, © Microsoft Corporation.
- **AndroidX** (Health Connect, CameraX, WebKit), Apache Licence 2.0, and **Google ML Kit** barcode scanning and text recognition, under the ML Kit terms.
- **Firebase Cloud Messaging** (Apache Licence 2.0, © Google) for notifications from clubs. It is started only when the server is set up for them; there is no Firebase Analytics in the app.

## Videos

- Form videos open on YouTube. GymDay only links to them; they belong to their creators.

## Services the server uses

- **Supabase** runs the optional server (accounts, clubs).
- **Anthropic's Claude API** reads meals, labels and screenshots, and answers Ask. It is called only from the server, with the server owner's own key.
