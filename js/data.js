/* MCDO FIT — data: instelbare getallen, oefeningen, uitleg, sessies en achievements.
   Dit is het bestand om aan te passen als je oefeningen wilt toevoegen of wijzigen.

   Vaste termen: Session = één volledige training · Block = groep oefeningen (Warm-up, Strength, Core,
   Mobility, Cool-down) · Exercise = één beweging · altijd sets × reps (of seconden) met rust in seconden. */

/* =====================================================================
   INSTELBARE CONSTANTEN
   ===================================================================== */
const INACTIEF_DAGEN = 10;          // na zoveel dagen zonder sessie: teller naar volgend niveau terug op 0 (niveau zelf blijft)
const LEVEL_STAPPEN = [5,5,10,10,10]; // sessies nodig voor niveau 1→2, 2→3, 3→4, 4→5, 5→6
const MAX = 6;
const OEFENINGEN_MIN = 7, OEFENINGEN_MAX = 12; // bereik van de schuifregelaar (incl. opener en afsluitstretch)
const KEY = "mcdofit:v2";

const BLOCKS = ["Warm-up","Strength","Core","Mobility","Cool-down"]; // volgorde binnen een sessie
const REST = {Strength:30, Core:20};  // rust in seconden voor de gewone sessies (de andere blocks: geen rust)
const OWN_STEP = 5;                   // Hip Rehab en Glutes & Core: zoveel pijnvrije sessies per niveau
const PAIN_MAX = 3;                   // een dag met meer pijn telt niet mee voor dat niveau

/* =====================================================================
   CATEGORIEËN & OEFENINGEN
   Elke oefening: cat (categorie), n (naam), lv (6 niveaus).
   Een niveau is "reps" of {r, n?, note?, easy?} — n overschrijft de naam (bv. Split Squat).
   Reps zijn per set: "10", "8 per leg", "20 s", "15 s per side".
   Bovenlijf heeft sub: "push" (duwen) of "pull" (trekken), zodat een dag altijd beide kan krijgen.
   Mobiliteit heeft sub: "open" (opwarmer) of "close" (afsluitstretch); welke er komen, bepaalt de dag (zie DAYS).
   De interne sleutels (benen, billen, …) blijven Nederlands: ze zitten in je opgeslagen instellingen.
   ===================================================================== */
const CATS={
  benen:{label:"Legs",short:"Legs"},
  billen:{label:"Glutes & Hips",short:"Glutes"},
  core:{label:"Core & Back",short:"Core"},
  bovenlijf:{label:"Upper Body",short:"Upper Body"},
  mobi:{label:"Mobility & Stretching",short:"Mobility"},
};

const EX={
  /* ---- Legs (knie-dominant + onderbeen) ---- */
  squat:{cat:"benen",n:"Squat",lv:[{r:"8",easy:"sit down onto a chair"},"10",{r:"10",note:"slow: 3 counts down"},{r:"12",note:"slow: 3 counts down"},{n:"Split Squat",r:"8 per leg",easy:"hold on with one hand"},{n:"Split Squat",r:"10 per leg"}]},
  lunge:{cat:"benen",n:"Reverse Lunge",lv:[{r:"6 per leg",easy:"hold on with one hand"},"8 per leg","10 per leg",{r:"10 per leg",note:"slow"},"12 per leg",{r:"12 per leg",note:"slow"}]},
  wallsit:{cat:"benen",n:"Wall Sit",lv:[{r:"20 s",easy:"don't go as low"},"25 s","30 s","40 s","45 s","50 s"]},
  calf:{cat:"benen",n:"Calf Raise",lv:["12","15",{r:"15",note:"slow, 2 counts at the top"},{n:"Single-Leg Calf Raise",r:"12 per leg"},{n:"Single-Leg Calf Raise",r:"14 per leg"},{n:"Single-Leg Calf Raise",r:"16 per leg"}]},
  stepup:{cat:"benen",n:"Step-Up",lv:[{r:"6 per leg",easy:"low step, hold the rail"},"8 per leg","10 per leg",{r:"10 per leg",note:"slow: 3 counts down"},"12 per leg",{r:"12 per leg",note:"higher step"}]},
  soleus:{cat:"benen",n:"Bent-Knee Calf Raise",lv:["12","15",{r:"15",note:"slow, 2 counts at the top"},{n:"Single-Leg Bent-Knee Calf Raise",r:"10 per leg"},{n:"Single-Leg Bent-Knee Calf Raise",r:"12 per leg"},{n:"Single-Leg Bent-Knee Calf Raise",r:"15 per leg"}]},
  tibraise:{cat:"benen",n:"Tibialis Raise",lv:[{r:"10",easy:"feet closer to the wall"},"12","15",{r:"15",note:"hold 2 counts at the top"},{r:"15",note:"feet further from the wall"},{n:"Single-Leg Tibialis Raise",r:"10 per leg"}]},
  /* ---- Glutes & Hips (heup-dominant + heupstabiliteit) ---- */
  glute:{cat:"billen",n:"Glute Bridge",lv:["10","12","14",{n:"Single-Leg Glute Bridge",r:"8 per leg"},{n:"Single-Leg Glute Bridge",r:"10 per leg"},{n:"Single-Leg Glute Bridge",r:"12 per leg"}]},
  sldl:{cat:"billen",n:"Single-Leg Deadlift",lv:[{r:"6 per leg",easy:"tap the floor with your free toes"},"8 per leg","10 per leg",{r:"10 per leg",note:"slow: 3 counts down"},"12 per leg",{r:"12 per leg",note:"slow, 2 counts at the bottom"}]},
  kickback:{cat:"billen",n:"Glute Kickback",lv:["10 per leg","12 per leg",{r:"12 per leg",note:"short hold at the top"},{r:"14 per leg",note:"short hold at the top"},"15 per leg",{r:"15 per leg",note:"hold 2 counts"}]},
  clamshell:{cat:"billen",n:"Clamshell",lv:["10 per side","12 per side","15 per side",{r:"15 per side",note:"short hold when open"},"18 per side",{r:"20 per side",note:"short hold when open"}]},
  legraise:{cat:"billen",n:"Side-Lying Leg Raise",lv:["10 per side","12 per side","14 per side","15 per side",{r:"15 per side",note:"slow"},{r:"18 per side",note:"slow"}]},
  /* ---- Core & Back (anti-extensie, anti-rotatie, zijkant, rugstrekkers) ---- */
  plank:{cat:"core",n:"Plank",lv:[{r:"15 s",easy:"on your knees"},{r:"20 s",easy:"on your knees"},"30 s","40 s","45 s","50 s"]},
  sideplank:{cat:"core",n:"Side Plank",lv:[{r:"10 s per side",easy:"on your bottom knee"},{r:"15 s per side",easy:"on your bottom knee"},"20 s per side","25 s per side","30 s per side","35 s per side"]},
  deadbug:{cat:"core",n:"Dead Bug",lv:["6 per side","8 per side","10 per side",{r:"10 per side",note:"slow"},{r:"12 per side",note:"slow"},{r:"14 per side",note:"slow"}]},
  birddog:{cat:"core",n:"Bird Dog",lv:["6 per side","8 per side","10 per side",{r:"10 per side",note:"short hold"},{r:"12 per side",note:"hold 2 counts"},{r:"14 per side",note:"hold 2 counts"}]},
  superman:{cat:"core",n:"Superman",lv:["8","10",{r:"10",note:"hold 2 counts"},{r:"12",note:"hold 2 counts"},{r:"12",note:"hold 3 counts"},{r:"14",note:"hold 3 counts"}]},
  revcrunch:{cat:"core",n:"Reverse Crunch",lv:[{r:"8",easy:"let your feet tap the floor"},"10","12",{r:"12",note:"lower slowly"},"15",{r:"15",note:"lower slowly"}]},
  hollow:{cat:"core",n:"Hollow Hold",lv:[{r:"15 s",note:"knees tucked"},{r:"20 s",note:"knees tucked"},{r:"20 s",note:"legs half extended"},{r:"25 s",note:"legs half extended"},{r:"25 s",note:"legs straight"},{r:"30 s",note:"legs straight"}]},
  taps:{cat:"core",n:"Shoulder Tap",lv:[{r:"10 total",easy:"on your knees"},{r:"12 total",easy:"on your knees"},"12 total","16 total","20 total",{r:"20 total",note:"slow, hips still"}]},
  /* ---- Upper Body: duwen ---- */
  push:{cat:"bovenlijf",sub:"push",n:"Push-Up",lv:[{n:"Wall Push-Up",r:"8"},{n:"Incline Push-Up",r:"8",easy:"higher support = easier"},{n:"Incline Push-Up",r:"10"},{n:"Knee Push-Up",r:"8"},{n:"Knee Push-Up",r:"10"},{r:"8",easy:"on your knees"}]},
  closepush:{cat:"bovenlijf",sub:"push",n:"Close-Grip Push-Up",lv:[{n:"Close-Grip Wall Push-Up",r:"8"},{n:"Close-Grip Incline Push-Up",r:"8"},{n:"Close-Grip Incline Push-Up",r:"10"},{n:"Close-Grip Knee Push-Up",r:"8"},{n:"Close-Grip Knee Push-Up",r:"10"},{r:"6",easy:"on your knees"}]},
  pike:{cat:"bovenlijf",sub:"push",n:"Pike Push-Up",lv:[{n:"Incline Pike Push-Up",r:"5",easy:"hands on a sturdy chair or step"},{n:"Incline Pike Push-Up",r:"6"},{r:"5"},"6",{r:"8"},{r:"8",note:"slow: 3 counts down"}]},
  /* ---- Upper Body: trekken (houding, bovenrug, schouderbladen) ---- */
  doorrow:{cat:"bovenlijf",sub:"pull",n:"Doorframe Row",lv:[{r:"8",easy:"feet further from the door = easier"},"10","12",{r:"12",note:"hold 2 counts, shoulder blades together"},{r:"10",note:"feet closer to the threshold"},{n:"Single-Arm Doorframe Row",r:"8 per arm"}]},
  ytw:{cat:"bovenlijf",sub:"pull",n:"Prone Y-T-W Raise",lv:["4 per letter","5 per letter","6 per letter",{r:"6 per letter",note:"short hold"},"8 per letter",{r:"8 per letter",note:"hold 2 counts"}]},
  snowangel:{cat:"bovenlijf",sub:"pull",n:"Reverse Snow Angel",lv:["6","8","10",{r:"10",note:"slow"},"12",{r:"12",note:"slow, arms higher"}]},
  /* ---- Warm-up (openers) ---- */
  catcow:{cat:"mobi",sub:"open",n:"Cat-Cow",lv:["6","8","8","8","10","10"]},
  wgs:{cat:"mobi",sub:"open",n:"World's Greatest Stretch",lv:["4 per side","4 per side","5 per side","5 per side","6 per side","6 per side"]},
  shoulderroll:{cat:"mobi",sub:"open",n:"Arm Circles & Shoulder Rolls",lv:["20 s","20 s","30 s","30 s","30 s","30 s"]},
  openbook:{cat:"mobi",sub:"open",n:"Open Book",lv:["5 per side","6 per side","6 per side","8 per side","8 per side","8 per side"]},
  hipopener:{cat:"mobi",sub:"open",n:"Quadruped Hip Circle",lv:["6 per side","6 per side","8 per side","8 per side","8 per side","8 per side"]},
  ankles:{cat:"mobi",sub:"open",n:"Ankle Circle",lv:["10 per side","10 per side","12 per side","12 per side","15 per side","15 per side"]},
  legswings:{cat:"mobi",sub:"open",n:"Leg Swing",lv:["10 per leg","10 per leg","12 per leg","12 per leg","12 per leg","12 per leg"]},
  /* ---- Cool-down (afsluiters) ---- */
  hipflexor:{cat:"mobi",sub:"close",n:"Hip Flexor Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  hamstring:{cat:"mobi",sub:"close",n:"Hamstring Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  quad:{cat:"mobi",sub:"close",n:"Quad Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  calfstretch:{cat:"mobi",sub:"close",n:"Standing Calf Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  figure4:{cat:"mobi",sub:"close",n:"Figure-4 Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  chest:{cat:"mobi",sub:"close",n:"Chest Stretch",lv:["30 s","30 s","30 s","30 s","40 s","40 s"]},
  crossbody:{cat:"mobi",sub:"close",n:"Cross-Body Shoulder Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  childs:{cat:"mobi",sub:"close",n:"Child's Pose",lv:["30 s","30 s","30 s","30 s","40 s","40 s"]},
  cobra:{cat:"mobi",sub:"close",n:"Cobra Stretch",lv:["20 s","20 s","30 s","30 s","30 s","30 s"]},
  soleusstretch:{cat:"mobi",sub:"close",n:"Bent-Knee Calf Stretch",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
  hip9090:{cat:"mobi",sub:"close",n:"90/90 Hip Switch",lv:["5 per side","6 per side","6 per side","8 per side","8 per side","8 per side"]},
  legsup:{cat:"mobi",sub:"close",n:"Legs Up the Wall",lv:["60 s","60 s","90 s","90 s","120 s","120 s"]},
  spinaltwist:{cat:"mobi",sub:"close",n:"Supine Spinal Twist",lv:["30 s per side","30 s per side","30 s per side","30 s per side","40 s per side","40 s per side"]},
};

const INFO={
  "Cat-Cow":"On hands and knees. Slowly alternate between a hollow back (look up) and a rounded back (chin to chest), following your breath. Loosens the back.",
  "Squat":"Feet hip-width apart. Lower as if sitting on a chair: hips back, knees follow your toes, back straight. Push through your heels to stand up.",
  "Split Squat":"Stand in a split stance, one foot forward, one back. Lower straight down until the back knee almost touches the floor, push through the front heel. Hold on with one hand if needed.",
  "Reverse Lunge":"Step one leg back and lower until the back knee almost touches the floor. Push through the front leg to return. Hold on with one hand if needed.",
  "Wall Sit":"Back flat against a wall, slide down until your knees are about 90° (like sitting on an invisible chair). Hold. Not as low = easier.",
  "Calf Raise":"Push your heels up as high as possible until you are on your toes, short hold, lower slowly. Hold on lightly for balance.",
  "Single-Leg Calf Raise":"Calf raise on one leg, the other lifted. Push the heel up high, lower slowly. Hand on the wall.",
  "Step-Up":"Place your whole foot on a sturdy step or low bench. Push through that heel until you stand tall, bring the other leg up and step down under control. Hold the rail if needed.",
  "Bent-Knee Calf Raise":"Stand on the edge of a step, knees slightly bent (and keep them bent). Lift your heels and lower slowly. Trains the deep calf muscle (soleus) that absorbs a lot during running. Hold on with one hand.",
  "Single-Leg Bent-Knee Calf Raise":"Same as the bent-knee calf raise, on one leg. Keep the knee slightly bent, slow up and down. Hand on the wall.",
  "Tibialis Raise":"Lean your back and hips against a wall, feet hip-width about 30 cm in front, legs straight. Pull your toes up towards your shins as high as possible (heels stay down), short hold, lower slowly. Trains the muscles at the front of the shin.",
  "Single-Leg Tibialis Raise":"Tibialis raise on one leg: back against the wall, one foot in front, the other slightly lifted. Pull the toes up high, lower slowly.",
  "Glute Bridge":"On your back, knees bent, feet flat. Squeeze your glutes and lift your hips until shoulders, hips and knees form one line. Lower under control. Don't go higher than is comfortable.",
  "Single-Leg Glute Bridge":"Glute bridge with one leg extended. Push through the heel of the supporting leg, keep your pelvis level. Go back to two legs if the hip complains.",
  "Single-Leg Deadlift":"Stand on one leg, knee slightly bent. Hinge forward from the hip while the free leg goes back, back straight, until your torso is almost horizontal. Come up by squeezing your glute. Hold on if needed.",
  "Glute Kickback":"On hands and knees. Push one leg back and up (foot towards the ceiling), knee at about 90°, until the glute squeezes. Return slowly.",
  "Clamshell":"Lie on your side, knees bent, heels together. Open the top knee like a shell without rolling your pelvis back, close slowly.",
  "Side-Lying Leg Raise":"Lie on your side, bottom leg slightly bent, top leg straight. Lift the top leg diagonally with toes pointing forward (not up), lower slowly.",
  "Plank":"On forearms and toes, body in one straight line. Brace your abs and glutes, don't let your lower back sag. On your knees = easier.",
  "Forearm Plank":"On forearms and toes, body in one straight line, elbows under your shoulders. Brace abs and glutes, keep breathing. Drop to your knees if your hip or back complains.",
  "Side Plank":"Lie on your side, on one forearm, hips lifted, body straight. Hold, then switch. On the bottom knee = easier.",
  "Side Plank (from Knees)":"Lie on your side, on your forearm and bottom knee. Lift your hips until your torso is straight and hold, then switch sides.",
  "Dead Bug":"On your back, arms straight up, knees at 90°. Slowly lower one arm and the opposite leg to just above the floor, return, switch. Lower back stays on the floor.",
  "Bird Dog":"On hands and knees. Reach one arm forward and the opposite leg back, in line with your back. Short hold, then the other side.",
  "Superman":"On your front, arms stretched forward. Lift arms, chest and legs a little off the floor, short hold, lower gently. Trains the back muscles.",
  "Reverse Crunch":"On your back, arms by your sides, knees at 90° above your hips. Curl your pelvis up to bring the knees towards your chest using your lower abs (no swinging), return slowly. Easier on the back than sit-ups.",
  "Hollow Hold":"On your back, lower back pressed into the floor. Lift shoulders and legs a few cm, arms forward or overhead, and hold. If your back lifts off, bend your knees more.",
  "Shoulder Tap":"High plank, hands under shoulders. Tap the opposite shoulder with one hand without rocking your hips, then the other. Wider feet = more stable, knees = easier.",
  "Wall Push-Up":"Arm's length from a wall, hands at shoulder height. Bend your arms to bring your chest to the wall, push back. The easiest push-up.",
  "Incline Push-Up":"Hands on a raised surface (counter, table, stairs). Higher support = easier. Lower your chest to the edge, push back, body straight.",
  "Knee Push-Up":"Push-up on your knees. Hands slightly wider than shoulders, body straight from knees to head, lower and push.",
  "Push-Up":"Full push-up on hands and toes. Body in one straight line, lower until your chest almost touches the floor, push back. Brace your abs.",
  "Close-Grip Wall Push-Up":"Narrow push-up against the wall: hands close together at shoulder height, elbows by your sides. Works the triceps.",
  "Close-Grip Incline Push-Up":"Narrow push-up with hands on a raised surface, close together, elbows going back along your sides. Higher support = easier.",
  "Close-Grip Knee Push-Up":"Narrow push-up on your knees: hands close together under your chest, elbows along your body. Body straight from knees to head.",
  "Close-Grip Push-Up":"Push-up with hands narrow under your chest, elbows along your body and back (not out). Emphasises the triceps. Lower and push with a straight body.",
  "Pike Push-Up":"Start in an upside-down V: hands and feet on the floor, hips high. Bend your arms to bring your head towards the floor between your hands, push back. Trains the shoulders.",
  "Incline Pike Push-Up":"Pike push-up with hands on a sturdy chair or step, hips high, legs as straight as possible. Lower your head towards the edge and push back.",
  "Doorframe Row":"Stand in a doorway and hold both sides of the frame at chest height. Feet close to the threshold, lean back with straight arms, body straight. Pull your chest into the doorway by squeezing your shoulder blades.",
  "Single-Arm Doorframe Row":"Like the doorframe row, with one hand on the frame and your body slightly turned. Pull to the frame without rotating your torso.",
  "Prone Y-T-W Raise":"On your front, forehead on a towel. Lift your arms a few cm and make a Y (overhead, angled), a T (out to the sides) and a W (elbows by your sides), shoulder blades together.",
  "Reverse Snow Angel":"On your front, forehead on a towel, arms by your sides, palms down. Lift arms and chest a few cm and sweep your arms overhead like a snow angel, and back.",
  "World's Greatest Stretch":"Big lunge forward. Hand on the floor inside the front foot, rotate the other arm open towards the ceiling. Return and switch sides.",
  "Arm Circles & Shoulder Rolls":"Stand tall. Make easy big circles with your arms (forwards and backwards) and roll your shoulders.",
  "Open Book":"Lie on your side, knees bent in front, arms stretched together. Sweep the top arm open to the other side, follow your hand with your eyes, return. Then switch.",
  "Quadruped Hip Circle":"On hands and knees. Move one knee in slow circles (out and back), then the other. Loosens the hips before leg work.",
  "Leg Swing":"Hand on the wall, swing one leg gently forwards and back, then side to side. Dynamic warm-up for hips and legs. Then the other leg.",
  "Ankle Circle":"Stand on one leg (hand on the wall) or sit and draw slow, big circles with your foot, both directions.",
  "Hip Flexor Stretch":"Kneel on one knee, other foot flat in front. Squeeze the back glute and gently push your hips forward, torso upright. Then switch.",
  "Hamstring Stretch":"One leg straight in front, hinge from the hip with a straight back until you feel the back of the thigh. No bouncing. Then switch.",
  "Quad Stretch":"Stand tall, hold your ankle and pull your heel to your glute, knees together. Hold on for balance. Then switch.",
  "Standing Calf Stretch":"Hands on a wall. One leg far back, heel flat and leg straight, bend the front leg until you feel the calf. Then switch.",
  "Bent-Knee Calf Stretch":"Like the standing calf stretch, but bend the back knee while the heel stays down. You feel it lower, near the Achilles. Then switch.",
  "Figure-4 Stretch":"On your back, knees bent. Put your right ankle on your left knee and pull the left thigh towards you until you feel the right glute. Then switch.",
  "Chest Stretch":"Clasp your hands behind your back and lift them slightly while opening your chest and drawing your shoulders back.",
  "Cross-Body Shoulder Stretch":"Bring one straight arm across your chest and gently pull it closer with the other hand, shoulder down. Then switch.",
  "Child's Pose":"Kneel, sit back onto your heels and stretch your arms forward on the floor. Relax and breathe.",
  "Cobra Stretch":"On your front, hands under shoulders. Gently push your chest up, hips stay on the floor, shoulders low.",
  "90/90 Hip Switch":"Sit on the floor, knees bent, feet a bit wider than your hips. Slowly drop both knees to one side until both are about 90°, then the other side. Torso upright.",
  "Legs Up the Wall":"Lie on your back, hips close to a wall, legs straight up against it. Arms relaxed, breathe. Lets your legs recover after running.",
  "Supine Spinal Twist":"On your back, arms out. Let your bent knees drop slowly to one side while your shoulders stay down. Then the other side.",
  "Glute Squeeze":"On your back, knees bent, feet flat. Squeeze your glutes without lifting your hips, hold, release. Keep breathing.",
  "Isometric Hip Abduction":"On your back or sitting, knees bent. Press your knees outwards against a band or your hands without letting them move. Build up gently and release.",
  "Single Knee-to-Chest":"On your back. Gently draw one knee towards your chest until you feel a light stretch, no further. Lower slowly, then the other leg.",
  "Single-Leg Balance":"Stand on one leg, knee very slightly bent, pelvis level. Keep a wall or chair within reach.",
  "Box Squat":"Stand in front of a chair or box, feet hip-width. Sit back until you lightly touch it, then stand up through your heels, knees tracking over your toes. A lower box makes it harder.",
  "Lateral Band Walk":"Band around your knees or ankles, knees slightly bent. Take small steps sideways while keeping tension on the band, hips level. Without a band: the same steps, slowly."
};

/* =====================================================================
   SESSIES = CATEGORIE-SLOTS
   Elke sessie traint álle grote groepen minstens één keer (benen, heupen, duwen/trekken, core),
   met nadruk op het thema. Warm-up en cool-down horen bij het thema (open/close: lijst waaruit geroteerd wordt).
   Slots: "benen", "billen", "core", "bovenlijf", "push", "pull", "mobi". Op het scherm worden ze per block gegroepeerd.
   Aantal oefeningen (instelling, 7–12): opener + afsluiter + (aantal − 2) slots; daarboven
   worden de "extra" slots in volgorde bijgenomen.
   ===================================================================== */
/* =====================================================================
   LOPER-MODUS (instelling "I run a lot")
   In plaats van de 4 thema-sessies kiest de app elke avond één van deze drie,
   op basis van 3 vragen (zie runnerAdvice in logic.js).
   Een slot is hier een lijst oefeningen waaruit geroteerd wordt, of een categorie zoals "push".
   ===================================================================== */
const RUN_DAYS={
  H:{tag:"H",name:"Recovery",why:"Gently loosen up hips, calves, ankles and back. Nothing heavy.",
     open:["catcow","ankles","hipopener"],
     slots:[["hip9090","openbook"],["calfstretch","soleusstretch"],["figure4","hipflexor"],["quad","hamstring"],["spinaltwist","childs"]],
     extra:[["cobra","crossbody"],["hamstring","quad"],["hipflexor","figure4"],["childs","spinaltwist"],["openbook","hip9090"]],
     opt:["chest","crossbody"], close:["legsup"]},
  L:{tag:"L",name:"Runner Strength",why:"Calves, shins, hips and core: makes your legs stronger for the load of running. Slow and controlled.",
     open:["legswings","ankles","hipopener"],
     slots:[["soleus","calf"],["tibraise"],["glute","sldl"],["clamshell","legraise"],["sideplank","deadbug"]],
     extra:[["stepup","lunge"],["birddog","plank"],["calf","soleus"],["sldl","glute"],["hollow","deadbug"]],
     opt:["plank","birddog"], close:["calfstretch","soleusstretch","hipflexor","figure4"]},
  U:{tag:"U",name:"Upper Body & Core",why:"Stay strong without loading your legs.",
     open:["shoulderroll","openbook","catcow"],
     slots:["push","pull","core","pull","core"], extra:["push","core","pull","core","push"],
     opt:"core", close:["chest","crossbody","childs","cobra"]},
};

const DAYS=[
  {tag:"A",name:"Legs & Glutes", slots:["benen","billen","benen","core","pull"], extra:["billen","push","core","benen","core"], opt:"core",
   open:["legswings","hipopener","wgs"], close:["hamstring","quad","calfstretch","figure4","hipflexor"]},
  {tag:"B",name:"Upper Body", slots:["push","pull","push","core","billen"], extra:["pull","benen","core","push","core"], opt:"benen",
   open:["shoulderroll","openbook","catcow"], close:["chest","crossbody","childs"]},
  {tag:"C",name:"Core & Back", slots:["core","pull","core","billen","benen"], extra:["core","push","benen","pull","billen"], opt:"push",
   open:["catcow","openbook","hipopener"], close:["childs","cobra","spinaltwist"]},
  {tag:"D",name:"Full Body", slots:["benen","push","billen","pull","core"], extra:["core","benen","pull","push","billen"], opt:"core",
   open:["wgs","catcow","legswings","shoulderroll"], close:["hipflexor","chest","hamstring","childs","figure4"]},
];

/* =====================================================================
   LOSSE SESSIES (buiten de rotatie, met een eigen niveau)
   stages = [niveau 1–2, niveau 3–4, niveau 5–6]; één stage = hetzelfde op elk niveau.
   store = waar de app bijhoudt op welke dagen je ze deed. opt = fase 2 / overslaan mag.
   ===================================================================== */
const same=(n,sets,r,extra)=>[Object.assign({n,sets,r},extra)];
const SPECIAL={
  R:{tag:"R",name:"Hip Rehab",min:15,store:"hip",tile:"t-peach",
    rule:"Keep it pain-free: at most 2–3 out of 10. If it hurts more, stop that exercise.",
    items:[
      {key:"hip_squeeze",block:"Warm-up",cat:"billen",rest:10,stages:same("Glute Squeeze",1,"10",{note:"on your back · 5 s hold"})},
      {key:"hip_bridge",block:"Strength",cat:"billen",rest:30,stages:[{n:"Glute Bridge",sets:2,r:"10",note:"2 s hold at the top"},{n:"Glute Bridge",sets:2,r:"12",note:"2 s hold at the top"},{n:"Glute Bridge",sets:3,r:"12",note:"2 s hold at the top"}]},
      {key:"hip_abduct",block:"Strength",cat:"billen",rest:20,stages:[{n:"Isometric Hip Abduction",sets:1,r:"5",note:"10 s hold each · band or hands"},{n:"Isometric Hip Abduction",sets:2,r:"5",note:"10 s hold each · band or hands"},{n:"Isometric Hip Abduction",sets:2,r:"5",note:"10 s hold each · band or hands"}]},
      {key:"hip_clam",block:"Strength",cat:"billen",rest:30,stages:[{n:"Clamshell",sets:2,r:"10 per side"},{n:"Clamshell",sets:2,r:"12 per side"},{n:"Clamshell",sets:3,r:"10 per side"}]},
      {key:"hip_bridge2",block:"Strength",cat:"billen",rest:30,opt:true,stages:same("Single-Leg Glute Bridge",2,"8 per side",{note:"phase 2: only if everything is pain-free"})},
      {key:"hip_balance",block:"Strength",cat:"benen",rest:15,opt:true,stages:same("Single-Leg Balance",3,"30 s per side",{note:"phase 2"})},
      {key:"hip_plank",block:"Core",cat:"core",rest:20,opt:true,stages:same("Side Plank (from Knees)",3,"15–20 s per side",{note:"phase 2"})},
      {key:"hip_knee",block:"Cool-down",cat:"mobi",rest:0,stages:same("Single Knee-to-Chest",1,"10 per side",{note:"gentle, don't force it"})},
    ]},
  G:{tag:"G",name:"Glutes & Core",min:25,store:"gc",tile:"t-forest",
    rule:"Hip- and knee-friendly. Keep pain at 2–3 out of 10 at most.",
    items:[
      {key:"gc_squeeze",block:"Warm-up",cat:"billen",rest:15,stages:same("Glute Squeeze",1,"10",{note:"5 s hold"})},
      {key:"gc_clam",block:"Warm-up",cat:"billen",rest:15,stages:same("Clamshell",1,"10 per side")},
      {key:"gc_bridge",block:"Strength",cat:"billen",rest:45,stages:[{n:"Glute Bridge",sets:3,r:"12"},{n:"Glute Bridge",sets:3,r:"15"},{n:"Single-Leg Glute Bridge",sets:3,r:"8 per side"}]},
      {key:"gc_box",block:"Strength",cat:"benen",rest:45,stages:[{n:"Box Squat",sets:3,r:"10",note:"sit-to-stand from a chair"},{n:"Box Squat",sets:3,r:"12",note:"sit-to-stand from a chair"},{n:"Box Squat",sets:3,r:"12",note:"lower box"}]},
      {key:"gc_step",block:"Strength",cat:"benen",rest:45,stages:[{n:"Step-Up",sets:3,r:"8 per leg",note:"low step"},{n:"Step-Up",sets:3,r:"10 per leg",note:"low step"},{n:"Step-Up",sets:3,r:"12 per leg",note:"low step"}]},
      {key:"gc_band",block:"Strength",cat:"billen",rest:45,stages:[{n:"Lateral Band Walk",sets:3,r:"10 per side",easy:"without a band"},{n:"Lateral Band Walk",sets:3,r:"12 per side",easy:"without a band"},{n:"Lateral Band Walk",sets:3,r:"15 per side",easy:"without a band"}]},
      {key:"gc_deadbug",block:"Core",cat:"core",rest:30,stages:[{n:"Dead Bug",sets:2,r:"8 per side"},{n:"Dead Bug",sets:2,r:"10 per side"},{n:"Dead Bug",sets:2,r:"12 per side"}]},
      {key:"gc_bird",block:"Core",cat:"core",rest:30,stages:[{n:"Bird Dog",sets:2,r:"8 per side"},{n:"Bird Dog",sets:2,r:"10 per side"},{n:"Bird Dog",sets:2,r:"12 per side"}]},
      {key:"gc_side",block:"Core",cat:"core",rest:30,stages:[{n:"Side Plank (from Knees)",sets:2,r:"20 s per side"},{n:"Side Plank (from Knees)",sets:2,r:"30 s per side"},{n:"Side Plank",sets:2,r:"20 s per side",note:"full version, legs straight"}]},
      {key:"gc_plank",block:"Core",cat:"core",rest:30,stages:[{n:"Forearm Plank",sets:2,r:"20 s"},{n:"Forearm Plank",sets:2,r:"25 s"},{n:"Forearm Plank",sets:2,r:"30 s"}]},
    ]},
};

/* =====================================================================
   ACHIEVEMENTS
   ===================================================================== */
const ACH=[
  {id:"s1",kind:"total",n:1,em:"🌱",name:"Off the mark",sub:"1st session"},
  {id:"s7",kind:"total",n:7,em:"📅",name:"First week done",sub:"7 sessions"},
  {id:"s21",kind:"total",n:21,em:"💪",name:"Three weeks",sub:"21 sessions"},
  {id:"s50",kind:"total",n:50,em:"🏅",name:"Regular",sub:"50 sessions"},
  {id:"s100",kind:"total",n:100,em:"🏆",name:"One hundred",sub:"100 sessions"},
  {id:"k3",kind:"streak",n:3,em:"🔥",name:"On a roll",sub:"3 in a row"},
  {id:"k7",kind:"streak",n:7,em:"🔥",name:"A week straight",sub:"7 in a row"},
  {id:"k14",kind:"streak",n:14,em:"🔥",name:"Two weeks strong",sub:"14 in a row"},
  {id:"k30",kind:"streak",n:30,em:"⚡",name:"Iron discipline",sub:"30 in a row"},
  {id:"lvl",kind:"max",n:6,em:"⛰️",name:"Maintenance mode",sub:"reached level 6"},
];

/* =====================================================================
   OUDE (NEDERLANDSE) NAMEN → NIEUWE, om je geschiedenis mee om te zetten
   ===================================================================== */
const OLD_NAMES={"Squats": "Squat", "Split squats": "Split Squat", "Reverse lunges": "Reverse Lunge", "Wall sit": "Wall Sit", "Calf raises": "Calf Raise", "Single-leg calf raises": "Single-Leg Calf Raise", "Step-ups": "Step-Up", "Kuitheffen met gebogen knie": "Bent-Knee Calf Raise", "Eenbenig kuitheffen met gebogen knie": "Single-Leg Bent-Knee Calf Raise", "Tib raises": "Tibialis Raise", "Single-leg tib raises": "Single-Leg Tibialis Raise", "Glute bridge": "Glute Bridge", "Single-leg glute bridge": "Single-Leg Glute Bridge", "Single-leg deadlift": "Single-Leg Deadlift", "Glute kickbacks": "Glute Kickback", "Clamshells": "Clamshell", "Zijwaarts beenheffen": "Side-Lying Leg Raise", "Side plank": "Side Plank", "Dead bug": "Dead Bug", "Bird dog": "Bird Dog", "Reverse crunch": "Reverse Crunch", "Hollow hold": "Hollow Hold", "Shoulder taps": "Shoulder Tap", "Push-ups": "Push-Up", "Wall push-ups": "Wall Push-Up", "Incline push-ups": "Incline Push-Up", "Knee push-ups": "Knee Push-Up", "Close-grip push-ups": "Close-Grip Push-Up", "Close-grip wall push-ups": "Close-Grip Wall Push-Up", "Close-grip incline push-ups": "Close-Grip Incline Push-Up", "Close-grip knee push-ups": "Close-Grip Knee Push-Up", "Pike push-ups": "Pike Push-Up", "Incline pike push-ups": "Incline Pike Push-Up", "Deurpost-roeien": "Doorframe Row", "Eenarmig deurpost-roeien": "Single-Arm Doorframe Row", "Y-T-W-heffen": "Prone Y-T-W Raise", "Reverse snow angels": "Reverse Snow Angel", "Cat-cow": "Cat-Cow", "World's greatest stretch": "World's Greatest Stretch", "Arm circles & shoulder rolls": "Arm Circles & Shoulder Rolls", "Open book": "Open Book", "Hip openers (knie-cirkels)": "Quadruped Hip Circle", "Enkelcirkels": "Ankle Circle", "Beenzwaaien": "Leg Swing", "Hip flexor stretch": "Hip Flexor Stretch", "Hamstring stretch": "Hamstring Stretch", "Quad stretch": "Quad Stretch", "Kuitstretch": "Standing Calf Stretch", "Figure-4 stretch": "Figure-4 Stretch", "Borststretch": "Chest Stretch", "Schouderstretch over de borst": "Cross-Body Shoulder Stretch", "Child's pose": "Child's Pose", "Cobra": "Cobra Stretch", "Kuitstretch met gebogen knie": "Bent-Knee Calf Stretch", "90/90-heupwissel": "90/90 Hip Switch", "Benen tegen de muur": "Legs Up the Wall", "Liggende rugdraai": "Supine Spinal Twist", "Billen aanspannen": "Glute Squeeze", "Bruggetje": "Glute Bridge", "Knieën naar buiten duwen": "Isometric Hip Abduction", "Knie naar borst": "Single Knee-to-Chest", "Bruggetje hoger of op één been": "Single-Leg Glute Bridge", "Zijplank op knieën": "Side Plank (from Knees)", "Op één been staan": "Single-Leg Balance", "Fire hydrants": "Fire Hydrant", "Triceps-dips (stoel)": "Chair Triceps Dip"};
const OLD_TEXT={"tot op een stoel zakken": "sit down onto a chair", "traag: 3 tellen zakken": "slow: 3 counts down", "steun met een hand": "hold on with one hand", "traag": "slow", "minder diep zakken": "don't go as low", "traag, 2 tellen boven": "slow, 2 counts at the top", "lage trede, steun aan de leuning": "low step, hold the rail", "hogere trede": "higher step", "voeten dichter bij de muur": "feet closer to the wall", "2 tellen vasthouden boven": "hold 2 counts at the top", "voeten verder van de muur": "feet further from the wall", "tik met je vrije teen de grond aan": "tap the floor with your free toes", "traag, 2 tellen onderaan": "slow, 2 counts at the bottom", "even vasthouden boven": "short hold at the top", "2 tellen vasthouden": "hold 2 counts", "even vasthouden open": "short hold when open", "op je knieën": "on your knees", "op je onderste knie": "on your bottom knee", "even vasthouden": "short hold", "3 tellen vasthouden": "hold 3 counts", "voeten op de grond laten tikken": "let your feet tap the floor", "traag zakken": "lower slowly", "knieën opgetrokken": "knees tucked", "benen half gestrekt": "legs half extended", "benen gestrekt": "legs straight", "traag, heupen stil": "slow, hips still", "hogere steun = makkelijker": "higher support = easier", "op je knieën, 12×": "on your knees", "op je knieën, 10×": "on your knees", "handen op een stevige stoel of trede": "hands on a sturdy chair or step", "voeten verder van de deur = makkelijker": "feet further from the door = easier", "2 tellen vasthouden, schouderbladen samen": "hold 2 counts, shoulder blades together", "voeten dichter bij de drempel": "feet closer to the threshold", "traag, armen hoger": "slow, arms higher", "in ruglig · 5 tellen vasthouden": "on your back · 5 s hold", "2 reeksen · 2 tellen boven": "2 s hold at the top", "telkens 10 tellen duwen, tegen een elastiek of je handen": "10 s hold each · band or hands", "2 reeksen": "", "rustig, niet forceren": "gentle, don't force it", "fase 2: enkel als alles pijnvrij gaat": "phase 2: only if everything is pain-free", "fase 2 · 3 reeksen van 15–20 sec": "phase 2", "fase 2 · 3 reeksen": "phase 2", "knieën gebogen, voeten dichtbij": "knees bent, feet close"};
