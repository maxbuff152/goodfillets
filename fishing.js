// Free Willie G's: a fishing game that drills the Willie G's deck. Smart repeat: a missed card comes back 2 casts later
// as a golden fish, right answers space out (Leitner boxes). Pure helpers are exported for node fishing.test.js.
(function () {
  const TOPICS = {
    menu:     { label: "Menu",        fish: "Redfish",   color: "#d9603b" },
    service:  { label: "Service",     fish: "Snapper",   color: "#e8a33d" },
    wine:     { label: "Wine & bar",  fish: "Marlin",    color: "#7b6cf6" },
    scenario: { label: "Tough tables", fish: "Shark",    color: "#8fa3b0" }
  };
  const GAPS = [2, 4, 9, 20, 45, 100]; // casts until a card is due again, per box
  const ROUND = 10;

  const short = (s, n = 115) => (s.length > n ? s.slice(0, n - 1).replace(/[ ,;]+\S*$/, "") + "…" : s);
  const uniq = (a) => [...new Set(a)];
  // the first 4 ingredients, whole words only (a cut-off "avocad…" reads like a typo)
  const lead = (s) => s.split(/\s*[,·]\s*/).filter(Boolean).slice(0, 4).join(", ");
  function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function wrongs(right, pool, rnd) { return shuffle(uniq(pool.filter((x) => x && x !== right)), rnd).slice(0, 3); }

  // Dishes whose photo file has a slightly different name (checked by hand).
  const PICS = { "Lobster & Crab Rolls": "crab-lobster-roll", "Bang Bang Shrimp & Shishitos": "bang-bang-rock-shrimp-shishitos", "New Orleans BBQ Shrimp": "new-orleans-bbq-gulf-shrimp",
    "Crab Cakes": "crab-cake", "The \"Daily\" Fish Sandwich": "daily-crispy-fish-sandwich", "Seared Salmon": "pan-seared-salmon", "Scallops": "blackened-seared-scallops",
    "Jumbo Fried Gulf Shrimp": "gulf-shrimp-8", "Snapper Melissa": "gulf-snapper-melissa", "Filet 8 oz": "filet-6-oz-8-oz", "Grilled or Blackened Chicken Breast": "grilled-or-blackened-chicken", "HH: ½ lb Boiled Shrimp": "boiled-shrimp" };
  // menu = { HOOKS, CORE } from menu-data.js: must-know dishes come first, and each selling line becomes a question.
  function buildCards(decks, extra, wines, rnd = Math.random, menu = { HOOKS: {}, CORE: [] }) {
    const d = decks[0], cards = [];
    // A trailing period only on the right answer gave it away ("21." vs "18"), so choices end bare.
    const bare = (s) => s.replace(/\.$/, "");
    // more: { pic, core, w: the one-line "why" shown after answering, lvl: 1 basics · 2 next level · 3 hardest }
    const add = (id, t, q, a, o, more) => { if (o.length === 3) cards.push(Object.assign({ id, t, q, a: bare(a), o: o.map(bare), lvl: 2 }, more)); };
    // The fuller fact text as the "why", cut at a sentence so it fits a phone (~140 chars).
    const brief = (s) => s.split(/(?<=[.!?])\s+/).reduce((acc, x) => (!acc || (acc + " " + x).length <= 140 ? (acc ? acc + " " : "") + x : acc), "");
    // "What's in the Bacon Wrapped Shrimp?": name words show up only in the right answer, so hide them in every choice.
    const hide = (n, a, o) => [blank(n, a), o.map((s) => blank(n, s))];
    const dishes = d.dishes;
    // same file names as the menu page uses for dish photos
    const slug = (n) => n.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    // "Which dish is this pitch?": the selling line is the clue (its own name words hidden), dish names are the choices.
    // No photo on these: the photo would give the answer away.
    const blank = (n, t) => n.split(/[^A-Za-z]+/).filter((w) => w.length > 3).reduce((a, w) => a.replace(new RegExp(w, "gi"), "___"), t);
    const hooked = Object.keys(menu.HOOKS), sec = (n) => (dishes.find((y) => y.n === n) || {}).s;
    for (const n of hooked) { const same = hooked.filter((m) => m !== n && sec(m) === sec(n));
      const core = menu.CORE.includes(n);
      add("sell:" + n, "menu", `Which dish is this pitch? "${blank(n, menu.HOOKS[n])}"`, n, wrongs(n, same.length >= 3 ? same : hooked, rnd), { core, lvl: core ? 1 : 3, w: `${n}: ${menu.HOOKS[n]}` }); }
    for (const x of dishes) {
      const same = dishes.filter((y) => y.s === x.s && y !== x);
      const pool = (same.length >= 3 ? same : dishes).map((y) => lead(y.d));
      const core = menu.CORE.includes(x.n);
      add("in:" + x.n, "menu", `What's in the ${x.n}?`, ...hide(x.n, lead(x.d), wrongs(lead(x.d), pool, rnd)), { pic: "img/" + (PICS[x.n] || slug(x.n)) + ".jpg", core, lvl: core ? 1 : 2, w: `${x.n}: ${menu.HOOKS[x.n] || lead(x.d)}` });
      if (false) add("which:" + x.n, "menu", `Which dish? "${short(x.d, 90)}"`, x.n, wrongs(x.n, (same.length >= 3 ? same : dishes).map((y) => y.n), rnd));
      if (false) {
        const names = (a) => a.map((k) => d.allergens[k]).join(" + ");
        const right = names(x.a);
        add("alg:" + x.n, "scenario", `Allergy check: the ${x.n} has…`, right, wrongs(right, dishes.filter((y) => y.a && y.a.length).map((y) => names(y.a)).concat(["No common allergens"]), rnd));
      }
    }
    for (const x of d.drinks) {
      add("drink:" + x.n, "wine", `What's in the ${x.n}?`, ...hide(x.n, lead(x.d), wrongs(lead(x.d), d.drinks.map((y) => lead(y.d)), rnd)), { w: `${x.n}: ${lead(x.d)}` });
      if (false) add("base:" + x.n, "wine", `${x.n}: what's the base?`, x.base, wrongs(x.base, d.drinks.map((y) => y.base), rnd));
    }
    const topicOf = { place: "service", service: "service", steak: "menu", bar: "wine", allergy: "scenario", tabc: "scenario" };
    const lvlOf = { place: 1, service: 1, steak: 1, bar: 2, tabc: 2, allergy: 3 };
    for (const f of d.facts) if (f.o && topicOf[f.c]) add("fact:" + f.q, topicOf[f.c], f.q, f.ma || f.a, f.o.slice(0, 3), { lvl: lvlOf[f.c], w: f.w || brief(f.a) });
    for (const x of extra) add("x:" + x.q, x.t, x.q, x.a, x.o.slice(0, 3), { lvl: x.lvl, w: x.w, boss: x.boss });
    for (const w of wines) {
      add("grape:" + w.n, "wine", `${w.n}: what's in the glass?`, ...hide(w.n, w.g, wrongs(w.g, wines.map((y) => y.g), rnd)), { lvl: w.s === "On tap" ? 1 : w.s === "Red" || w.s.startsWith("White") || w.s === "Sparkling" ? 2 : 3, w: `${w.n}: ${w.g}, from ${w.r} (${w.s})` });
      if (false) add("from:" + w.n, "wine", `${w.n} (${w.g}): where's it from?`, w.r, wrongs(w.r, wines.map((y) => y.r), rnd));
    }
    return cards;
  }

  // Next card: overdue misses first (golden), then due cards, then new ones, then the weakest.
  // want (story days only): 1 basics on days 1-4, 2 on days 5-6, 3 hardest on day 7. New cards nearest that level come first.
  // boss: during a boss fight, draw only that boss's final-exam cards; other story casts skip boss cards.
  function pick(cards, st, topic, rnd = Math.random, want = 0, boss = "") {
    const bp = boss ? cards.filter((c) => c.boss === boss) : [], tp = cards.filter((c) => (topic === "all" || c.t === topic) && !(want && c.boss));
    const pool = bp.length ? bp : tp.length ? tp : cards; // public copy: service/scenario cards are left out
    const now = st.cast;
    const rank = (c) => {
      const s = st.c[c.id];
      if (!s) return want ? 2 + Math.abs(c.lvl - want) + rnd() * 0.9 : (c.core ? 2 : 3) + rnd(); // new; must-know dishes first
      if (s.due <= now) return (s.b === 0 ? 0 : 1) + rnd() * 0.5 + s.b * 0.1; // due; misses first
      return 5 + s.b + (s.due - now) * 0.01 + rnd();
    };
    let best = null, bestR = Infinity;
    for (const c of pool) { const r = rank(c); if (r < bestR) { bestR = r; best = c; } }
    const s = st.c[best.id];
    return { card: best, golden: !!(s && s.b === 0 && s.miss > 0) };
  }

  function grade(st, id, ok) {
    const s = st.c[id] || (st.c[id] = { b: 0, miss: 0 });
    if (ok) s.b = Math.min(s.b + 1, GAPS.length - 1); else { s.b = 0; s.miss++; }
    s.due = st.cast + GAPS[ok ? s.b : 0];
    return s.b;
  }

  // Landed = answered right at least once and not missed since (box >= 1).
  function mastery(cards, st, topic) {
    const pool = cards.filter((c) => c.t === topic);
    return { got: pool.filter((c) => (st.c[c.id] || { b: 0 }).b >= 1).length, of: pool.length };
  }



  // ---- what's on the line: seafood off our menu. Pricier on the menu = rarer = bigger tips. w = how often it bites.
  const RARITY = [
    { label: "COMMON", color: "#b9d6e6", w: 50, x: 1 },
    { label: "UNCOMMON", color: "#59e39b", w: 27, x: 1.5 },
    { label: "RARE", color: "#4fb3ff", w: 14, x: 2.5 },
    { label: "EPIC", color: "#c08bff", w: 7, x: 4 },
    { label: "LEGENDARY", color: "#ffcf4a", w: 2, x: 8 }
  ];
  const FISH = [
    { id: "shrimp", n: "Gulf Shrimp", r: 0, lb: [0.1, 0.3], dish: "Jumbo Fried Gulf Shrimp", from: "Local. Grew up off Kemah. Has a cousin in the gumbo." },
    { id: "catfish", n: "Catfish", r: 0, lb: [2, 9], dish: "Po-Boy", from: "Came down Buffalo Bayou. He's seen things. Mostly shopping carts." },
    { id: "tilapia", n: "Tilapia", r: 0, lb: [1, 3], dish: "Broiled Seafood Platter", from: "Nobody knows where tilapia comes from. Including the tilapia." },
    { id: "oyster", n: "Gulf Oyster", r: 0, lb: [0.2, 0.5], dish: "Shucked Oysters", from: "From Galveston Bay. Tastes like the Gulf and a little regret." },
    { id: "redfish", n: "Redfish", r: 1, lb: [4, 20], dish: "the Market Menu", from: "Texas born. Wears a little spot on his tail like a belt buckle." },
    { id: "snapper", n: "Red Snapper", r: 1, lb: [4, 15], dish: "Snapper Melissa", from: "Gulf royalty. Snapper Melissa is his cousin. He doesn't talk about it." },
    { id: "bluecrab", n: "Blue Crab", r: 1, lb: [0.3, 1], dish: "Crab Cakes", from: "From Bolivar. Pinched you for fun." },
    { id: "scallop", n: "Sea Scallop", r: 1, lb: [0.1, 0.3], dish: "Scallops", from: "Came down from Massachusetts. Calls 60 degrees 'a cold front' now." },
    { id: "salmon", n: "Atlantic Salmon", r: 2, lb: [6, 14], dish: "Seared Salmon", from: "A salmon. In the Gulf. Says he took I-10 and missed his exit." },
    { id: "yellowtail", n: "Yellowtail", r: 2, lb: [8, 20], dish: "Post Oak Roll", from: "Flew in from Japan. Jet-lagged. Still bowed." },
    { id: "ahi", n: "Ahi Tuna", r: 2, lb: [40, 120], dish: "Ahi Tuna (Hot Rock)", from: "All the way from Hawaii. Asked where the poke place is. It's in the Heights." },
    { id: "seabass", n: "Chilean Sea Bass", r: 3, lb: [10, 30], dish: "Miso Glazed Sea Bass", from: "Swam up from Antarctica. Asked if we validate parking." },
    { id: "kingcrab", n: "Alaskan King Crab", r: 3, lb: [6, 12], dish: "Alaskan King Crab Legs", from: "Walked here from Alaska. Took a year. Says Houston is 'kinda muggy.'" },
    { id: "lobster", n: "Maine Lobster", r: 4, lb: [1.5, 4], dish: "Lobster", from: "All the way from Maine. Asked if 'y'all' is one word. It is now." }
  ];
  // luck = rod tier: each tier shifts the odds toward rarer fish. bump = golden/boss casts step up a rarity.
  function rollFish(luck, bump = 0, rnd = Math.random) {
    const w = RARITY.map((r, i) => r.w * Math.pow(1 + 0.45 * luck, i));
    let x = rnd() * w.reduce((a, b) => a + b), r = 0;
    while (r < w.length - 1 && x >= w[r]) x -= w[r++];
    r = Math.min(r + bump, RARITY.length - 1);
    const pool = FISH.filter((f) => f.r === r); return pool[Math.floor(rnd() * pool.length)];
  }
  // Rods = luck (rarer fish). Reels = heavier fish and bigger tips. Buy them in order.
  const RODS = [
    { n: "Broom Handle & Floss", c: ["#6b4320", "#b07a45"], say: "Free. Smells like the dish pit." },
    { n: "Academy Special", c: ["#15151a", "#4a5060"], price: 60, say: "On sale off the Katy Freeway. Rare fish start biting." },
    { n: "Bass Pro Graphite", c: ["#5e0c18", "#e0404f"], price: 160, say: "Light, fast, red. Rare fish notice." },
    { n: "Charter Captain", c: ["#0a2f58", "#46a0f0"], price: 380, say: "The Galveston charter guys swear by it. Epic fish bite more." },
    { n: "George's Gold Rod", c: ["#7a5a08", "#ffe07a"], price: 800, say: "Shines like the GM's head. Legendary fish can't look away." }
  ];
  const REELS = [
    { n: "Rusty Zebco", say: "It clicks. It squeaks. It's yours." },
    { n: "Black Spinner", price: 50, say: "Smooth drag. Fish come in heavier. +15% tips." },
    { n: "Red Graphite", price: 140, say: "Heavier again. +30% tips." },
    { n: "The Gold Saltwater", price: 340, say: "The Rolex of reels. Hauls in monsters. +45% tips." }
  ];

  // ---- story: 7 nights that follow the real training schedule (Orientation → Mock), then open shifts ----
  const CAST = { george: "GEORGE (GM)", trey: "TREY (Manager)", solomon: "SOLOMON (Manager)", ryan: "RYAN (Manager)", jay: "THE SOMM", anthony: "CHEF ANTHONY", sous: "THE SOUS CHEF", vinny: "VINNY (\"Corporate\")", sal: "BIG SAL", you: "YOU", gull: "A SEAGULL", note: "" };
  // The premise: skip LS (Landry's Select Club) at Table 32, the mob knocks you out, and you get demoted to fisherman.
  // Days 1-3 you fish the oyster bar tank. Day 4 the mob "lends" you a boat. Day 7 you get Table 32 back.
  const NIGHTS = [
    { t: "menu", name: "Day 1 · Table 32", boss: "The Oyster Bar Trash Panda",
      intro: [["note", "Friday night. Table 32. Four suits. One black card. Zero patience."], ["you", "Here's your check, gentlemen. Have a great night!"], ["note", "You walk away. You never offered LS."], ["trey", "...Did you offer LS on 32?"], ["you", "They looked like they already had it?"], ["trey", "Oh no. Oh, buddy. That's Vinny. Vinny is 'Corporate.'"], ["note", "Trey goes so pale his head starts to glow."],
        ["vinny", "Kid. Landry's Select Club. Every table. Every time. It's on the POSTER."], ["sal", "Mr. Vinny would like a word. With the back of your head."], ["you", "Is this about my survey scores?"], ["note", "Everything goes dark."],
        ["note", "You wake up behind the oyster bar. Rubber boots. A fishing rod. Somebody wrote FISHERMAN on your name tag in Sharpie."], ["george", "Good news: you still work here. Bad news: you're the fisherman now."], ["you", "We have a fisherman?"], ["george", "We do now. Oyster bar tank's low. Fill the ice chest. Learn the menu while you're down there."]],
      win: [["anthony", "You caught that in the oyster bar tank? ...Don't tell the health inspector."], ["note", "Day 1 as the fisherman. You smell like the fisherman."]] },
    { t: "service", name: "Day 2 · The Bar Stool", boss: "Big Bertha the LS Snapper",
      intro: [["note", "Day 2. Same boots. Vinny is on a bar stool at the oyster bar, cracking crab legs with his bare hands."], ["vinny", "Kid. You know what I'm gonna ask."], ["you", "Landry's Select Club. One-time $25, no annual fee."], ["vinny", "...Keep goin'."], ["you", "$25 back if they register online within 24 hours. One point per dollar. 250 points is a $25 reward."], ["sal", "Ay, he's learnin'. Somebody write that down."], ["vinny", "Now do it for every table. Steps of service. In order. Go."]],
      win: [["note", "Big Sal tips you one (1) shrimp. It's a great honor."], ["solomon", "Okay, fisherman. That's how you talk to a table."]] },
    { t: "wine", name: "Day 3 · The Happy Hour Shark", boss: "The 5:59 PM Happy Hour Shark",
      intro: [["note", "5:59 PM. The bar fills up with sharks. In suits. Looking for a discount."], ["trey", "Happy Hour ends at six. Not six-oh-one. Six. I can see the clock in the reflection of my own head."], ["jay", "Know the bar cold and they can't get you. Know the wine list and they'll tip you."], ["vinny", "And the Caymus. If anybody asks about the Caymus, you know the Caymus."], ["you", "Clear the bar before six. Got it."]],
      win: [["note", "6:00 PM. The sharks check their watches, sigh, and pay full price."], ["jay", "Not bad. You can pour for me any time. Not the Caymus though."]] },
    { t: "scenario", name: "Day 4 · The S.S. Select Club", boss: "Karen the Kingfish (Table 12)",
      intro: [["note", "Vinny slides a set of keys across the oyster bar."], ["vinny", "Kid. You're gettin' a boat. It's called the S.S. Select Club. Don't scratch it."], ["note", "It's a 1987 shrimp boat in Kemah. It's held together with Mardi Gras beads and hope."], ["sal", "It's a loaner. You're the collateral."],
        ["note", "Out on the Gulf, a walkie-talkie crackles."], ["solomon", "Fisherman, you still out there? Table 12 has an allergy, a birthday and a split check. Handle it like we trained."], ["you", "Ask every guest. Tell the kitchen. Every time."]],
      win: [["solomon", "See? That's how you run a section. From a boat. Now come back, I need you Friday."]] },
    { t: "menu", name: "Day 5 · Kevin", boss: "Kevin the Grouper",
      intro: [["note", "Day 5. The Sous Chef pulls up next to your boat in a canoe. In the Gulf. Nobody asks how."], ["sous", "The menu. Top left first. Go. And don't say 'the potatoes.'"], ["you", "King Crab Fried Rice. The side that sells itself."], ["note", "A grouper in a chef hat nods from the canoe. His name is Kevin."], ["sous", "Kevin's been on the line 12 years. Kevin knows the menu."]],
      win: [["sous", "Not bad. Kevin respects you."], ["note", "Kevin is not real. Drink some water. Kevin waves goodbye."]] },
    { t: "service", name: "Day 6 · The Secret Shopper", boss: "The Seagull (Undercover)",
      intro: [["note", "The seagull that keeps stealing your bait lands on the boat. It's wearing a lanyard."], ["gull", "SKREEE. (Secret shopper. Corporate. I've been grading you since Table 32.)"], ["note", "It pulls out a tiny clipboard. Your score so far: 62."], ["vinny", "(on the radio) That's my bird. Don't mess this up, kid."], ["you", "LS. Celebrating anything? Ring it before you bring it. Keep tickets clean."], ["gull", "SKREE. (Go on.)"]],
      win: [["gull", "SKREEE! (100. Calling it in.)"], ["ryan", "(on the walkie) We just got a call from... a seagull? Anyway. You're on Sunday brunch."]] },
    { t: "all", name: "Day 7 · Table 32 Again", boss: "THE CRITIC (a catfish in a monocle)",
      intro: [["note", "Day 7. George calls you in off the boat."], ["george", "You're un-demoted. One table. Table 32."], ["note", "Table 32. Black card. Four suits. The man in the pinstripes smiles."], ["vinny", "Evenin'. No rush on the check."], ["george", "Every table. Every time. Prove it tonight and the boots go in your locker."]],
      win: [["you", "Before I drop this... are you a Landry's Select Club member?"], ["vinny", "...Kid. I been waitin' a WEEK for somebody to ask me that."], ["note", "He signs up. He tips 30%. Big Sal cries a little."], ["george", "Welcome back. Every table. Every time."], ["trey", "You smell like a bait shop. You're in section 4."], ["note", "Trey and George high-five. Two bald heads in one spotlight. You go temporarily blind. Worth it."], ["note", "YOU'RE A SERVER AGAIN. Vinny lets you keep the boat. You'll never skip LS again."]] }
  ];
  const OPEN = { t: "all", name: "Back on the Floor", boss: "A VIP with a black card", intro: [["george", "Just checkin' in. You offerin' LS at every table?"], ["you", "Every table, every time."]], win: [["george", "Good. Keep it up."]] };
  // Miss 3 in a row in story mode = one of these. Restart the day.
  const DEATHS = [
    ["CINDER BLOCK SHOES", "Vinny says you'll 'sleep with the fishes.' Honestly? Cooler than Houston in August."],
    ["THE GALVESTON TOUR", "Big Sal offers you a 'tour of Galveston Bay.' The water's brown, the tour is one-way, and the seagulls are in on it."],
    ["SHARK BAIT", "They chum the water with your apron still on. The Happy Hour Shark had happy hour."]
  ];
  // On the death screen one crew member reacts.
  const EULOGY = [["trey", "Didn't offer LS. Rest in peace."], ["george", "Take 'em off the schedule. ...Actually, leave 'em on. They'll be back."], ["jay", "Notes of salt water and poor decisions."], ["anthony", "Tell 'em their ticket's still on the rail."], ["ryan", "Cool. Who's covering their Sunday?"], ["solomon", "I told 'em. Every. Single. Table."], ["sous", "...Kevin's gonna miss 'em."]];
  // Crew surprises while you fish. fx: rush = double tips x3, tips = +$5, ask = +1 call to Solomon, steal = lose the cast.
  const CAMEOS = [
    ["A SEAGULL STOLE YOUR BAIT. IT'S FROM GALVESTON. THEY'RE LIKE THAT.", "steal"],
    ["TREY ON THE WALKIE: 'RING IT BEFORE YOU BRING IT!' DOUBLE TIPS x3", "rush"],
    ["THE SOMM FLOATS BY ON A POOL NOODLE: 'SOLOMON SAYS CALL HIM.' +1 CALL", "ask"],
    ["THE SOMM SWIRLS A WAVE: 'NOTES OF BRINE AND BAD DECISIONS.' +$5", "tips"],
    ["GEORGE ON THE WALKIE: 'PROUD OF YOU. DON'T MAKE IT WEIRD.' DOUBLE TIPS x3", "rush"],
    ["SUN BOUNCES OFF GEORGE'S HEAD ALL THE WAY FROM THE DINING ROOM. FISH ARE BLINDED. +$5", "tips"],
    ["THE SUN HITS TREY'S HEAD ON THE DOCK. A PASSING SHIP THINKS IT'S A LIGHTHOUSE. DOUBLE TIPS x3", "rush"],
    ["TREY LEANS OVER THE BOAT RAIL. THE GLARE OFF HIS HEAD SPOTS A SCHOOL OF FISH. +1 CALL", "ask"],
    ["CHEF ANTHONY, FROM NOWHERE: 'HANDS! I NEED HANDS!' YOU DROP YOUR BAIT.", "steal"],
    ["A BOTTLE FROM RYAN: 'CAN U PICK UP SUNDAY?' YOU SAY YES. +$5", "tips"],
    ["100% HUMIDITY. THE FISH ARE SWEATING TOO. +$5 FOR SUFFERING.", "tips"],
    ["A POTHOLE FROM THE 610 LOOP WASHED UP. YOUR BAIT FELL IN IT.", "steal"],
    ["A JET SKI ROLLS BY BLASTING SCREWED & CHOPPED. THE FISH SLOW DOWN. DOUBLE TIPS x3", "rush"],
    ["THE KATY FREEWAY IS 26 LANES AND STILL BACKED UP. YOU FEEL BETTER ABOUT YOUR DAY. +$5", "tips"],
    ["A BUC-EE'S BAG FLOATS BY. THERE'S A BRISKET SANDWICH IN IT. DOUBLE TIPS x3", "rush"],
    ["A HURRICANE FORMS, LOOKS AT HOUSTON, AND TURNS AROUND. RESPECT. +$5", "tips"],
    ["THE SOUS CHEF CANOES PAST: 'YOU GOOD?' HE LEAVES YOU SOLOMON'S NUMBER. +1 CALL", "ask"],
    ["A SALMON SWIMS UP AND ASKS WHICH WAY IS ALASKA. YOU POINT AT THE GALLERIA. +$5", "tips"],
    ["SOMEWHERE A VOICE SAYS: 'YOU'RE GONNA NEED A BIGGER COOLER.' +$5", "tips"],
    ["VINNY'S YACHT CRUISES BY. BIG SAL WAVES. IT'S NOT A FRIENDLY WAVE. +$5 HUSH MONEY", "tips"],
    ["BIG SAL LEANS OVER THE RAIL: 'MR. VINNY SAYS HI.' THE FISH SCATTER.", "steal"],
    ["A GOON IN A TRACKSUIT DROPS OFF A CANNOLI. 'FROM VINNY. NO HARD FEELINGS.' DOUBLE TIPS x3", "rush"]
  ];
  // Crew cards: clear story day N to unlock.
  const CREW = [
    { day: 1, who: "trey", move: "The Shine", line: "Knows you skipped Select Club before you do. Head polished to a mirror finish so he can see you coming." },
    { day: 2, who: "anthony", move: "Ticket Storm", line: "Reads a ticket from across the line. And your mind." },
    { day: 3, who: "jay", move: "The Swirl", line: "Can pair a wine with anything. Including bad news." },
    { day: 4, who: "solomon", move: "Section Saver", line: "Has handled every table you're scared of. Twice." },
    { day: 5, who: "sous", move: "Knife & Fire", line: "Knife skills, a canoe, and a pet grouper named Kevin (allegedly)." },
    { day: 6, who: "ryan", move: "The Schedule", line: "You're on Sunday brunch. You were always on Sunday brunch." },
    { day: 7, who: "george", move: "The Glare", line: "The GM. Brightest head in the Gulf. Visible from space. (Trey is a close second.)" }
  ];
  const TAUNT = ["THE TRASH PANDA CAME FROM MEMORIAL PARK. IT WANTS YOUR OYSTERS.", "BIG BERTHA HAS AN LS CARD. SHE'S BEEN WAITING.", "IT'S 5:59. THE HAPPY HOUR SHARK SMELLS A DISCOUNT.", "KAREN THE KINGFISH WANTS TO SPEAK TO THE CAPTAIN.", "KEVIN BROUGHT A FRIEND. THE FRIEND IS BIGGER.", "THE SEAGULL CLICKS ITS PEN. VINNY'S LISTENING ON THE RADIO.", "TABLE 32 IS WATCHING. BIG SAL IS CRACKING HIS KNUCKLES."];
  // Gear keeps forever (ids kept so old saves carry over). Bait and favors pack into your next day, then they're used up.
  const SHOP = [
    { id: "rod",    name: "Non-Slip Shoes",    say: "Stop sliding around the dock like it's the dish pit. +3 sec to answer.", base: 40, max: 3 },
    { id: "bell",   name: "Gold Crumber",      say: "Precision tool. Fish stay on the hook longer.", base: 30, max: 3 },
    { id: "lure",   name: "Fat Server Book",   say: "Looks like money, attracts money. +20% tips.", base: 60, max: 3 },
    { id: "rico",   name: "Solomon's Hotline", say: "+1 call to Solomon a day. He kills 2 wrong answers, then asks if you can pick up Friday.", base: 50, max: 3 },
    { id: "cooler", name: "Bus Tub Cooler",    say: "Carry more fish. +2 casts a day.", base: 80, max: 2 }
  ];
  const BAIT = [
    { id: "shrimp",   name: "Gulf Shrimp",        say: "Fish go nuts. Double tips on your first 3 catches.", price: 20 },
    { id: "meal",     name: "Shift Meal",         say: "Chef Anthony's leftovers. +4 sec on every question.", price: 25 },
    { id: "mocktail", name: "Shirley Temple", say: "The somm slides Solomon an extra call for you. Zero proof, full effort.", price: 15 },
    { id: "protect",  name: "Vinny's Protection", say: "Miss 3 in a row and Big Sal 'takes care of it.' Once. Don't ask how.", price: 45 }
  ];
  const cost = (it, lv) => it.base * (lv + 1) * (lv + 1);
  // One item is 30% off each day, and it changes every day you play.
  const dealId = (days) => [...SHOP, ...BAIT][days % (SHOP.length + BAIT.length)].id;
  const price = (base, id, days) => (id === dealId(days) ? Math.round(base * 0.7) : base);
  const WIN_LINES = ["Houston, we have a fish.", "Cleaner than a Galleria parking spot on a Tuesday.", "Even the humidity is impressed.", "Smooth like a 2 AM Whataburger order.", "The somm just put that fish on the reserve list.", "Trey wrote your name on the good board.", "That fish said 'my pleasure' back.", "Clean catch. George nodded at you. Once.", "That fish just joined Select Club.", "Rang it before you brought it.", "Chef Anthony almost smiled.", "Certainly. Absolutely. Right away.", "The somm would pair that with a Pinot.", "Crumber-level precision."];
  const MISS_LINES = ["That answer took longer than I-45 at 5 PM.", "Wrong. Like wearing a jacket in Houston in October.", "You flooded. Like Allen Parkway after a light drizzle.", "Houston, we have a problem.", "The fish said 'bless your heart.'", "Chef Anthony put your ticket on the 86 board.", "The seagull saw that. The seagull sees everything.", "So wrong the seagull laughed.", "You said 'no problem.' Somewhere, Trey felt it."
, "Trey just rubbed his head in disappointment. It squeaked.", "Trey and George just made eye contact over your answer. The glare off two heads blinded table 12.", "The fish asked for a manager. Solomon's on his way.", "That one's going on your feedback card.", "You guessed. The fish could tell.", "Even Kevin the grouper knew that one.", "Ryan just added you to Sunday brunch."];
  if (typeof module !== "undefined") { module.exports = { RARITY, FISH, rollFish, RODS, REELS, buildCards, pick, grade, mastery, TOPICS, GAPS, NIGHTS, SHOP, BAIT, dealId, price, cost, DEATHS, CAST, EULOGY, CAMEOS, CREW, TAUNT }; return; }

  // ================= the game (browser only) =================
  const KEY = "wg-fish-v1";
  const st = Object.assign({ cast: 0, c: {}, tips: 0, cash: 0, best: 0, bestCombo: 0, caught: {}, sound: true, night: 0, up: {} }, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const lv = (id) => st.up[id] || 0;
  const IMG = (n) => { const im = new Image(); im.src = `img/${n}.webp`; return im; };
  const FISHIMG = {}; for (const f of FISH) FISHIMG[f.id] = IMG("fish-" + f.id);
  const BOSSIMG = { menu: IMG("fish-marlin"), wine: IMG("fish-marlin"), service: IMG("fish-shark"), scenario: IMG("fish-shark"), all: IMG("fish-shark") };
  const REELIMG = REELS.map((_, i) => IMG("reel-" + i));
  const ready = (im) => im && im.complete && im.naturalWidth;
  const need = () => Math.ceil(casts() * 0.6);
  const cards = buildCards(window.STUDY_DECKS, window.FISH_EXTRA, window.FISH_WINES, Math.random, window.MENU_DATA);
  const $ = (id) => document.getElementById(id);
  const cv = $("sea"), g = cv.getContext("2d");
  let PW = 390, PH = 844, water, dockY;
  let want = 0, mode = "home", run = null, bob = null, t0 = performance.now(), topic = "all", gull = null, splash = [];
  const swimmers = [], rnd = (a, b) => a + Math.random() * (b - a), pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const TINTS = [null, "rgba(255,236,190,.10)", "rgba(110,80,200,.14)", "rgba(255,150,70,.12)", "rgba(255,230,40,.10)", "rgba(25,30,90,.28)", "rgba(255,130,170,.12)", null];

  // ---- sound ----
  let ac = null;
  function tone(f, dur = 0.1, type = "triangle", vol = 0.07, slide = 0, delay = 0) {
    if (!st.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime + delay;
      o.type = type; o.frequency.setValueAtTime(f, n); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, n + dur);
      v.gain.setValueAtTime(vol, n); v.gain.exponentialRampToValueAtTime(0.001, n + dur);
      o.connect(v).connect(ac.destination); o.start(n); o.stop(n + dur);
    } catch (e) { /* no audio: game still works */ }
  }
  const sfx = {
    blip: () => tone(660, 0.03, "triangle", 0.03),
    cast: () => tone(800, 0.2, "triangle", 0.05, 0.3),
    plop: () => tone(140, 0.15, "triangle", 0.2, 0.5),
    bite: () => { tone(988, 0.06); tone(1319, 0.08, "triangle", 0.07, 0, 0.08); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.1, "triangle", 0.06, 0, i * 0.07)),
    boss: () => [196, 185, 175, 165].forEach((f, i) => tone(f, 0.18, "sawtooth", 0.06, 0, i * 0.15)),
    lose: () => tone(330, 0.35, "sawtooth", 0.06, 0.4),
    coin: () => { tone(988, 0.05); tone(1319, 0.15, "triangle", 0.06, 0, 0.05); }
  };

  // Days 1-3 you fish the oyster bar tank; from Day 4 on you have the boat.
  const BGS = [IMG("bg-oysterbar"), IMG("bg-boat")];
  let dpr = 1, art = { ox: 0, oy: 0, w: 0, h: 0 };
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2.5); PW = innerWidth; PH = innerHeight;
    cv.width = Math.round(PW * dpr); cv.height = Math.round(PH * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // painting is 768x1344: cover the screen, keep the dock on the bottom edge
    const s = Math.max(PW / 768, PH / 1344); art = { w: 768 * s, h: 1344 * s, ox: (PW - 768 * s) / 2, oy: PH - 1344 * s };
    water = art.oy + art.h * 0.36; dockY = art.oy + art.h * 0.77;
  }
  function fish(x, y, dir, c, s, a) {
    g.save(); g.translate(x, y); g.scale(dir * s, s); g.globalAlpha = a; g.fillStyle = c;
    g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-11, 0); g.lineTo(-23, -8); g.lineTo(-20, 0); g.lineTo(-23, 8); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-2, -5); g.lineTo(4, -11); g.lineTo(7, -5); g.closePath(); g.fill();
    if (a > 0.8) {
      g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(2, -2, 9, 2.2, 0, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(8, -1.5, 2.2, 0, 7); g.fill(); g.fillStyle = "#111"; g.beginPath(); g.arc(8.7, -1.5, 1.1, 0, 7); g.fill();
    }
    g.restore();
  }
  // Your rod, first-person from the dock. Tier colors from RODS; it sways, bends toward a bite and shakes.
  function rod(T) {
    const tier = RODS[Math.min(lv("pole"), RODS.length - 1)], biting = bob && bob.state === "bite";
    const bx = PW * 0.96, by = PH - 28, pull = biting ? 1 : bob && bob.landed ? 0.3 : 0;
    const tipX = PW * 0.57 + (bob ? (bob.x - PW * 0.57) * 0.1 * pull : 0) + (biting ? Math.sin(T * 34) * 3 : Math.sin(T * 1.1) * 2);
    const tipY = dockY - PH * 0.3 + pull * 42 + Math.sin(T * 1.4) * 2;
    const cx = bx + (tipX - bx) * 0.55 + 6, cy = by + (tipY - by) * 0.42 + pull * 26;
    const at = (t) => [(1 - t) * (1 - t) * bx + 2 * t * (1 - t) * cx + t * t * tipX, (1 - t) * (1 - t) * by + 2 * t * (1 - t) * cy + t * t * tipY];
    g.lineCap = "round";
    const N = 28; // tapered blank: thick at the butt, thin at the tip
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, [x0, y0] = at(t0), [x1, y1] = at(t1);
      g.strokeStyle = t0 < 0.2 ? (i % 2 ? "#b88a5a" : "#c79a68") : t0 < 0.27 ? "#2a2a2e" : lv("pole") ? tier.c[0] : tier.c[i % 3 === 0 ? 1 : 0];
      g.lineWidth = 17 - t0 * 14; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    if (lv("pole")) { g.strokeStyle = tier.c[1]; g.lineWidth = 3; g.beginPath(); for (let t = 0.27; t <= 1; t += 0.02) { const [x, y] = at(t); t === 0.27 ? g.moveTo(x - 1, y) : g.lineTo(x - 1, y); } g.stroke(); } // glossy finish
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.3; g.beginPath(); for (let t = 0.27; t <= 1; t += 0.02) { const [x, y] = at(t); t === 0.27 ? g.moveTo(x - 2, y) : g.lineTo(x - 2, y); } g.stroke();
    for (const t of [0.4, 0.55, 0.68, 0.79, 0.88, 0.95]) { const [x, y] = at(t); g.strokeStyle = "#d8dde6"; g.lineWidth = 1.6; g.beginPath(); g.arc(x - 4, y + 2, 4.5 - t * 2.5, 0, 7); g.stroke(); }
    // the reel hangs under the seat; its handle spins while the line is out
    const [sx, sy] = at(0.23), [ax, ay] = at(0.3), ang = Math.atan2(ay - sy, ax - sx), im = REELIMG[Math.min(lv("reel"), REELIMG.length - 1)];
    g.save(); g.translate(sx, sy); g.rotate(ang + Math.PI); if (bob && !bob.landed) g.rotate(Math.sin(T * 40) * 0.04); // hangs under the rod, rattles while casting
    if (ready(im)) { const w = 96, h = (w * im.naturalHeight) / im.naturalWidth; g.drawImage(im, -w / 2 + 10, -6, w, h); }
    else { g.fillStyle = "#8a8f99"; g.beginPath(); g.arc(14, 18, 14, 0, 7); g.fill(); }
    g.restore();
    if (!bob) { g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1; g.beginPath(); g.moveTo(tipX, tipY); g.lineTo(tipX + Math.sin(T * 2) * 3, tipY + 34); g.stroke(); g.fillStyle = "#e63946"; g.beginPath(); g.arc(tipX + Math.sin(T * 2) * 3, tipY + 38, 4, 0, 7); g.fill(); }
    return { tipX, tipY };
  }
  function frame(now) {
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now; const T = now / 1000, depth = dockY - water;
    const bg = BGS[st.night < 3 ? 0 : 1]; if (bg.complete && bg.naturalWidth) g.drawImage(bg, art.ox, art.oy, art.w, art.h);
    else { const gr = g.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, "#f7a76c"); gr.addColorStop(0.36, "#ffd59a"); gr.addColorStop(0.37, "#2bb5c0"); gr.addColorStop(1, "#0d5f7a"); g.fillStyle = gr; g.fillRect(0, 0, PW, PH); }
    // each story day gets its own light
    const tint = TINTS[Math.min(st.night, TINTS.length - 1)]; if (tint) { g.fillStyle = tint; g.fillRect(0, 0, PW, PH); }
    // sun glints dancing on the water
    for (let i = 0; i < 14; i++) {
      const a = Math.max(0, Math.sin(T * 2.2 + i * 1.7)); if (a < 0.4) continue;
      const x = PW * 0.66 + Math.sin(i * 12.9) * PW * 0.22, y = water + ((i * 0.137) % 1) * depth * 0.8;
      g.fillStyle = `rgba(255,248,220,${(a - 0.4) * 1.4})`; g.fillRect(x - 3 * a, y, 6 * a, 1.4); g.fillRect(x - 0.7, y - 2 * a, 1.4, 4 * a);
    }
    if (swimmers.length < 7 && Math.random() < 0.035) {
      const k = rollFish(lv("pole")).id, dir = Math.random() < 0.5 ? 1 : -1;
      swimmers.push({ k, dir, x: dir > 0 ? -30 : PW + 30, y: rnd(water + depth * 0.12, dockY - 14), v: rnd(22, 60), jump: Math.random() < 0.18 ? rnd(PW * 0.15, PW * 0.85) : -1 });
    }
    for (let i = swimmers.length - 1; i >= 0; i--) {
      const f = swimmers[i]; f.x += f.dir * f.v * dt;
      if (f.x < -40 || f.x > PW + 40) { swimmers.splice(i, 1); continue; }
      const near = (f.y - water) / depth, s = 0.55 + near * 1.1; let y = f.y + Math.sin(T * 3 + i) * 2;
      const j = f.jump > 0 ? (f.x - f.jump) * f.dir : 99;
      if (j > -30 && j < 30) {
        const up = Math.sin(((j + 30) / 60) * Math.PI); y = f.y - up * 70 * s;
        if (!f.sp && j > -2) { f.sp = 1; splash.push({ x: f.x, y: f.y, t: T, s }); }
        g.save(); g.translate(f.x, y); g.rotate(-Math.cos(((j + 30) / 60) * Math.PI) * 0.7 * f.dir); const im = FISHIMG[f.k];
        if (ready(im)) { const w = 70 * s; g.scale(f.dir, 1); g.drawImage(im, -w / 2, -w * im.naturalHeight / im.naturalWidth / 2, w, w * im.naturalHeight / im.naturalWidth); }
        else fish(0, 0, f.dir, "#d9603b", s, 1);
        g.restore();
      } else fish(f.x, y, f.dir, "#06283a", s * 1.1, 0.42);
    }
    splash = splash.filter((p) => T - p.t < 0.9);
    for (const p of splash) {
      const k = (T - p.t) / 0.9; g.strokeStyle = `rgba(255,255,255,${1 - k})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(p.x, p.y, 10 + k * 40 * p.s, 3 + k * 10 * p.s, 0, 0, 7); g.stroke();
      g.fillStyle = `rgba(230,250,255,${1 - k})`; for (let d = -2; d <= 2; d++) { g.beginPath(); g.arc(p.x + d * 9 * k * 3, p.y - Math.sin(k * Math.PI) * (26 - Math.abs(d) * 6), 2, 0, 7); g.fill(); }
    }
    if (gull) {
      gull.x += 90 * dt; const w = Math.sin(T * 12) * 6, gx = gull.x, gy = gull.y;
      g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(gx - 16, gy + w); g.quadraticCurveTo(gx - 7, gy - 8, gx, gy); g.quadraticCurveTo(gx + 7, gy - 8, gx + 16, gy + w); g.stroke();
      if (gull.x > PW + 30) gull = null;
    }
    const { tipX, tipY } = rod(T);
    if (bob) {
      const p = Math.min((now - bob.at) / 500, 1), bx = tipX + (bob.x - tipX) * p, by = tipY + (bob.y - tipY) * p - Math.sin(p * Math.PI) * 90;
      let dy = 0;
      if (p === 1) {
        if (!bob.landed) { bob.landed = true; sfx.plop(); splash.push({ x: bob.x, y: bob.y, t: T, s: 0.5 }); }
        dy = bob.state === "bite" ? 4 + Math.sin(T * 32) * 4 : Math.sin(T * 3) * 1.5;
        if (isBoss()) { g.fillStyle = "rgba(4,24,36,.5)"; g.beginPath(); g.ellipse(bx + Math.cos(T) * 40, by + 22 + Math.sin(T) * 10, 70, 22, 0, 0, 7); g.fill(); }
        const rings = bob.state === "bite" ? 3 : 1;
        for (let r = 0; r < rings; r++) { const k = ((T * (bob.state === "bite" ? 2 : 0.6)) + r / rings) % 1; g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(bx, by + 4, 8 + k * 30, 3 + k * 9, 0, 0, 7); g.stroke(); }
      }
      g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1; g.beginPath(); g.moveTo(tipX, tipY); g.quadraticCurveTo((tipX + bx) / 2, Math.max(tipY, by) + 20, bx, by + dy); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(bx, by + dy, 7, 0, Math.PI); g.fill();
      g.fillStyle = "#e63946"; g.beginPath(); g.arc(bx, by + dy, 7, Math.PI, 0); g.fill();
      g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.arc(bx - 2.5, by + dy - 3, 2, 0, 7); g.fill();
    }
    requestAnimationFrame(frame);
  }

  // ---- screens ----
  const night = () => (st.night < NIGHTS.length ? NIGHTS[st.night] : OPEN);
  const casts = () => 8 + 2 * lv("cooler");
  const rank = () => { const n = Object.values(st.caught).reduce((a, b) => a + b, 0);
    return n >= 300 ? "Captain of the Pier" : n >= 150 ? "Big Fish Pro" : n >= 60 ? "Deckhand" : n >= 15 ? "Bait Runner" : "New on the dock"; };
  const bars = () => Object.entries(TOPICS).map(([k, v]) => { const m = mastery(cards, st, k);
    return `<div class="bar"><span>${v.label}</span><i><b style="width:${(100 * m.got) / m.of}%;background:${v.color}"></b></i><em>${m.got}/${m.of}</em></div>`; }).join("");
  function show(html) { const p = $("panel"); p.className = "panel show"; p.innerHTML = html; return p; }
  function hidePanel() { $("panel").className = "panel"; }
  function on(id, f) { const e = $(id); if (e) e.onclick = () => { sfx.blip(); f(); }; }

  function home() {
    mode = "home"; bob = null; $("hud").hidden = true; $("msg").textContent = ""; scene(null);
    const n = night();
    show(`<h1>FREE<br>WILLIE G'S</h1><p class="sub">demoted to fisherman. still offering LS.</p>
      <div class="stats"><div><b>$${st.cash}</b><span>tips to spend</span></div><div><b>${st.night < NIGHTS.length ? st.night + 1 + "/7" : "Rescued"}</b><span>day</span></div><div><b>${rank()}</b><span>rank</span></div></div>
      <button class="go" id="go">▶ ${st.night ? "CONTINUE" : "START"}: ${n.name}</button>
      <div class="row"><button class="btn" id="shop">TACKLE SHOP</button><button class="btn" id="prac">PRACTICE</button></div>
      <div class="row"><button class="btn" id="crew">CREW ${crewGot().length}/${CREW.length}</button><button class="btn" id="log">FISH LOG ${FISH.filter((f) => st.caught[f.id]).length}/${FISH.length}</button></div>
      <div class="bars">${bars()}</div>
      <button class="link" id="snd">SOUND: ${st.sound ? "ON" : "OFF"}</button>`);
    on("go", () => st.name ? talk(n.intro, () => start(n, false), n) : askName());
    on("crew", crew); on("log", fishLog);
    on("shop", shop); on("prac", practice);
    on("snd", () => { st.sound = !st.sound; save(); home(); });
  }
  function askName() {
    show(`<h1>WHO ARE YOU?</h1><p class="sub">Your name goes in the story.</p><input id="nm" maxlength="14" placeholder="first name" autocomplete="off"><button class="go" id="ok">THAT'S ME ▶</button>`);
    $("nm").focus();
    on("ok", () => { st.name = $("nm").value.trim().slice(0, 14) || "Rookie"; save(); home(); });
  }
  function fishLog() {
    show(`<h1>FISH LOG</h1><p class="sub">Everything here is on our menu. Rarer fish = pricier dish = bigger tips.</p><div class="log">${FISH.map((f) => { const n = st.caught[f.id] || 0, R = RARITY[f.r];
      return `<div class="fishcard${n ? "" : " unseen"}" style="border-color:${R.color}"><img src="img/fish-${f.id}.webp" alt=""><b>${n ? f.n : "???"}</b><i style="color:${R.color}">${R.label}</i><span>${n ? `×${n} · ${f.dish}` : "not caught yet"}</span></div>`; }).join("")}</div><button class="go" id="dock">◀ BACK</button>`);
    on("dock", home);
  }
  function crewGot() { return CREW.filter((c) => st.night >= c.day); }
  function crew() {
    show(`<h1>CREW CARDS</h1><p class="sub">Clear a story day to unlock a card.</p><div class="cards">${CREW.map((c) => st.night >= c.day
      ? `<div class="card"><b>${CAST[c.who]}</b><i>SPECIAL MOVE: ${c.move}</i><span>${c.line}</span></div>`
      : `<div class="card locked"><b>???</b><span>Clear Day ${c.day}</span></div>`).join("")}</div><button class="go" id="dock">◀ BACK</button>`);
    on("dock", home);
  }
  function practice() {
    show(`<h1>PRACTICE</h1><p class="sub">no story, no pressure. pick a pond.</p><div class="chips">${[["all", "Everything"], ...Object.entries(TOPICS).map(([k, v]) => [k, v.label])].map(([k, l]) =>
      `<button class="btn" data-t="${k}">${l}</button>`).join("")}</div><button class="link" id="back">◀ BACK</button>`);
    $("panel").querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { sfx.blip(); start({ ...OPEN, t: b.dataset.t, name: "Practice" }, true); });
    on("back", home);
  }
  function shop() {
    const d = st.days || 0, bag = st.bag || {};
    const gear = SHOP.map((it) => { const l = lv(it.id), maxed = l >= it.max, full = cost(it, l), c = price(full, it.id, d), deal = !maxed && c < full;
      return item(it.id, it.name + " " + "★".repeat(l) + "☆".repeat(it.max - l), it.say, maxed ? "MAXED" : "$" + c, maxed || st.cash < c, deal, deal && full, maxed); }).join("");
    const bait = BAIT.map((it) => { const has = bag[it.id], c = price(it.price, it.id, d), deal = !has && c < it.price;
      return item(it.id, it.name, it.say, has ? "PACKED" : "$" + c, has || st.cash < c, deal, deal && it.price, has); }).join("");
    const tierItem = (id, list, pic) => { const l = lv(id), nx = list[l + 1];
      if (!nx) return item(id, list[l].n, "Best there is. You did it.", "MAXED", true, false, false, true, pic(l));
      const c = price(nx.price, id, d), deal = c < nx.price;
      return item(id, nx.n, nx.say + ` (now: ${list[l].n})`, "$" + c, st.cash < c, deal, deal && nx.price, false, pic(l + 1)); };
    const rods = tierItem("pole", RODS, (i) => `<i class="rodpic" style="background:linear-gradient(90deg,#c79a68 0 22%,#2a2a2e 22% 28%,${RODS[i].c[0]} 28%,${RODS[i].c[1]})"></i>`)
      + tierItem("reel", REELS, (i) => `<img class="pic" src="img/reel-${i}.webp" alt="">`);
    show(`<h1>TACKLE SHOP</h1><p class="sub">The seagull runs it out of a cooler. No refunds. No receipts. No questions.</p><div class="wallet">$${st.cash}</div>
      <div class="shelf">Rods & reels · better rod = rarer fish, better reel = bigger tips</div><div class="shop">${rods}</div>
      <div class="shelf">Gear · yours forever</div><div class="shop">${gear}</div>
      <div class="shelf">Bait & favors · packed for your next day</div><div class="shop">${bait}</div><button class="link" id="back">◀ Back to the dock</button>`);
    $("panel").querySelectorAll("[data-i]").forEach((b) => b.onclick = () => buy(b.dataset.i));
    on("back", home);
  }
  function item(id, name, say, tag, off, deal, was, done, pic) {
    return `<button class="item${deal ? " deal" : ""}${done ? " maxed" : ""}${pic ? " haspic" : ""}" data-i="${id}" ${off ? "disabled" : ""}>${deal ? '<i class="flag">DEAL OF THE DAY</i>' : ""}${pic || ""}<b>${name}</b><span>${say}</span><em>${was ? `<s>$${was}</s>` : ""}${tag}</em></button>`;
  }
  function buy(id) {
    const d = st.days || 0, gear = SHOP.find((x) => x.id === id), bt = BAIT.find((x) => x.id === id), tier = { pole: RODS, reel: REELS }[id];
    const nx = tier && tier[lv(id) + 1]; if (tier && !nx) return;
    const c = tier ? price(nx.price, id, d) : gear ? price(cost(gear, lv(id)), id, d) : price(bt.price, id, d);
    if (st.cash < c) return; st.cash -= c;
    if (gear || tier) st.up[id] = lv(id) + 1; else st.bag = Object.assign({}, st.bag, { [id]: 1 });
    save(); sfx.coin(); shop();
  }
  // Full-screen story pictures. A line whose text matches a cue swaps the picture first; "ko" = you get hit, black out, wake up.
  const CUES = [
    [/Friday night\. Table 32/, "sc-table"], [/Mr\. Vinny would like a word/, "sc-goons"], [/Everything goes dark/, "ko", "sc-boots"],
    [/on a bar stool|man in the pinstripes/, "sc-vinny"], [/fills up with sharks|sharks check/, "sc-sharks"],
    [/slides a set of keys|1987 shrimp boat/, "sc-shrimpboat"], [/canoe/, "sc-canoe"], [/lanyard/, "sc-gull"],
    [/calls you in off the boat/, "sc-back"], [/He signs up/, "sc-yacht"]
  ];
  const DEATH_ART = { "CINDER BLOCK SHOES": "dead-blocks", "THE GALVESTON TOUR": "dead-galveston", "SHARK BAIT": "dead-shark" };
  function scene(name, how) {
    const s = $("scene");
    if (!name) { s.className = ""; return; }
    s.style.backgroundImage = `url(img/${name}.webp)`; s.className = "on" + (how ? " " + how : "");
  }
  function ko() {
    const s = $("scene"); tone(70, 0.5, "sine", 0.4, 0.4); tone(1800, 1.2, "sine", 0.03, 1, 0.3); // thud, then the ringing
    if (navigator.vibrate) navigator.vibrate([90, 40, 220]);
    s.className = "on hit";
  }
  // Story box: types each line, tap to skip/advance.
  // Catch juice: screen jolt (and a phone buzz) plus a burst of sparks in the fish's rarity color.
  function jolt(kind) { const c = document.body.classList; c.remove("jolt", "big", "oops"); void document.body.offsetWidth; c.add(...kind.split(" ")); if (navigator.vibrate) navigator.vibrate(kind === "oops" ? [40, 30, 40] : kind.includes("big") ? [30, 30, 60] : 25); }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
      const e = document.createElement("i"), a = Math.random() * 6.283, d = 50 + Math.random() * 110;
      e.className = "spark"; e.style.cssText = `left:${x}px;top:${y}px;background:${i % 3 ? col : "#fff"};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 30}px`;
      document.body.appendChild(e); setTimeout(() => e.remove(), 900);
    }
  }
  // Speaker badge: an icon + a color per character (icons only, no faces).
  const FACE = { george: ["👔", "#ffcf4a"], trey: ["📋", "#9df0ff"], solomon: ["📞", "#7dffb0"], ryan: ["📅", "#c9a7ff"], jay: ["🍷", "#ff8fa8"], anthony: ["👨‍🍳", "#ffffff"], sous: ["🔪", "#ffb37a"], chief: ["🥥", "#d9b07a"], willie: ["🐋", "#6fd3ff"], gull: ["🐦", "#e6f2f8"], you: ["🎣", "#ffcf4a"] };
  // Day title card before a story day: big day number, its name and the boss. Tap or wait to go on.
  function titleCard(n, then) {
    const t = $("title"), [a, b] = n.name.includes(" · ") ? n.name.split(" · ") : ["OPEN SHIFT", n.name];
    t.innerHTML = `<small>${a}</small><b>${b}</b><em>TONIGHT'S BOSS</em><i>${n.boss}</i>`; t.className = "on";
    tone(160, 0.6, "sawtooth", 0.04, 3); tone(523, 0.5, "triangle", 0.05, 1, 0.45); tone(784, 0.7, "triangle", 0.05, 1, 0.6);
    let gone = false; const go = () => { if (gone) return; gone = true; clearTimeout(w); t.onclick = null; t.className = "out"; setTimeout(() => { t.className = ""; then(); }, 350); };
    const w = setTimeout(go, 2800); t.onclick = go;
  }
  function talk(lines, done, title) {
    let i = 0, timer = null, over = false;
    document.body.classList.add("cine");
    const p = show(`<div class="spk"><span class="face" id="face"></span><span class="who" id="who"></span></div><div class="say" id="say"></div><div class="tap">TAP ▼</div>`);
    p.classList.add("talk");
    const end = () => { if (over) return; over = true; clearInterval(timer); p.onclick = null; $("skip").onclick = null; document.body.classList.remove("cine"); scene(null); done(); };
    $("skip").onclick = (e) => { e.stopPropagation(); sfx.blip(); end(); };
    const next = () => {
      if (over) return;
      if (i >= lines.length) return end();
      const [who, text] = lines[i];
      const cue = CUES.find(([re]) => re.test(text));
      if (cue && !p.cued) {
        p.cued = true; const [, a, b] = cue;
        if (a === "ko") { p.onclick = null; $("say").textContent = ""; $("who").textContent = ""; $("face").textContent = ""; ko(); return setTimeout(() => { if (!over) { scene(b, "wake"); next(); } }, 1300); }
        if (a === "shake") { scene(b, "shake"); tone(55, 0.8, "sawtooth", 0.08, 0.6); } else scene(a);
      }
      p.cued = false; i++; $("who").textContent = who === "you" && st.name ? st.name.toUpperCase() : who in CAST ? CAST[who] : who; let k = 0;
      const [ic, col] = FACE[who] || ["", "#ffcf4a"], fc = $("face");
      p.classList.toggle("note", who === "note"); p.classList.toggle("me", who === "you"); p.style.setProperty("--spk", col);
      if (fc.textContent !== ic || p.dataset.who !== who) { fc.textContent = ic; fc.classList.remove("pop"); void fc.offsetWidth; fc.classList.add("pop"); }
      p.dataset.who = who;
      clearInterval(timer); timer = setInterval(() => { $("say").textContent = text.slice(0, ++k); if (k % 3 === 0) tone(440 + (k % 5) * 40, 0.02, "triangle", 0.02); if (k >= text.length) clearInterval(timer); }, 22);
      p.onclick = () => { if ($("say").textContent.length < text.length) { clearInterval(timer); $("say").textContent = text; } else next(); };
    };
    if (title) { p.classList.remove("show"); titleCard(title, () => { if (!over) { p.classList.add("show"); next(); } }); } else next();
  }

  function start(n, practiceMode) {
    topic = n.t; swimmers.length = 0; const day = NIGHTS.indexOf(n); want = practiceMode ? 0 : day < 0 || day >= 6 ? 3 : day >= 4 ? 2 : 1;
    run = { n: n, practice: practiceMode, i: 0, tips: 0, combo: 0, best: 0, right: 0, rush: 0, missRow: 0, rico: 1 + lv("rico") };
    if (!practiceMode) { const b = st.bag || {}; if (b.shrimp) run.rush = 3; if (b.mocktail) run.rico++; run.meal = !!b.meal; run.protect = !!b.protect; st.bag = {}; save(); }
    mode = "cast"; hidePanel(); $("hud").hidden = false; hud(`FILL THE ICE CHEST: ${need()} FISH = DINNER TONIGHT. TAP THE WATER TO CAST.`);
  }
  function hud(msg) {
    $("hud").innerHTML = `<span>${run.i + 1 > casts() ? casts() : run.i + 1}/${casts()}</span><span>$${run.tips}</span><span>${run.rush ? "RUSH x2" : run.combo > 1 ? "x" + run.combo : ""}</span>
      <div class="cooler${run.right >= need() ? " full" : ""}" id="cooler"><img src="img/cooler.webp" alt=""><div class="meter"><i style="width:${Math.min(100, (run.right / need()) * 100)}%"></i></div><b>${run.right}/${need()}</b><small>${run.right >= need() ? "DINNER ✓" : "DINNER"}</small></div>`;
    $("msg").textContent = msg || "";
  }
  const isBoss = () => !run.practice && run.i === casts() - 1;

  function cast(x, y) {
    // random dock events keep it lively
    if (!isBoss() && Math.random() < 0.18) {
      const [say, fx] = pickOne(CAMEOS);
      if (fx === "steal") { if (say.startsWith("A SEAGULL")) gull = { x: -8, y: water - 30 }; sfx.lose(); return hud(say); }
      if (fx === "rush") run.rush = 3; else if (fx === "tips") run.tips += 5; else run.rico++;
      sfx.coin(); $("msg").textContent = say;
    }
    mode = "wait"; sfx.cast();
    bob = { x, y: Math.max(y, water + 6), at: performance.now(), state: "wait", next: pick(cards, st, topic, Math.random, want, isBoss() && run.n.boss) };
    if (isBoss()) { $("msg").textContent = TAUNT[NIGHTS.indexOf(run.n)] || "SOMETHING HUGE IS CIRCLING..."; sfx.boss(); }
    setTimeout(() => {
      if (mode !== "wait") return;
      bob.state = "bite"; mode = "bite"; sfx.bite();
      bob.fish = isBoss() ? null : rollFish(lv("pole"), bob.next.golden ? 1 : 0);
      const r = bob.fish ? bob.fish.r : 4;
      $("msg").textContent = isBoss() ? "BITE! IT'S THE BOSS! TAP!" : r ? `BITE! ${RARITY[r].label} ON THE LINE! TAP!` : "BITE! TAP!";
      if (navigator.vibrate) navigator.vibrate(r >= 3 ? [60, 40, 120] : 60);
      bob.timer = setTimeout(() => { if (mode === "bite") { $("msg").textContent = "IT GOT AWAY. CAST AGAIN."; bob = null; mode = "cast"; } }, 1500 + 500 * lv("bell"));
    }, rnd(900, 2400));
  }

  function ask() {
    clearTimeout(bob.timer); mode = "ask";
    const boss = isBoss(), { card, golden } = bob.next, tp = TOPICS[card.t], fishy = bob.fish, R = fishy && RARITY[fishy.r];
    const limit = (boss ? 10000 : 14000) + 3000 * lv("rod") + (run.meal ? 4000 : 0);
    const tag = boss ? "BOSS: " + run.n.boss : (golden ? "★ IT'S BACK · " : "") + R.label + " ON THE LINE · " + tp.label.toUpperCase();
    const p = show(`<div class="tag${boss ? " boss" : ""}"${boss ? "" : ` style="background:${R.color}33;color:${R.color}"`}>${tag}</div><div class="tension"><b id="ten"></b></div>${card.pic ? `<img class="dish" src="${card.pic}" alt="" onerror="this.remove()">` : ""}<h2 id="q"></h2><div class="opts" id="opts"></div>
      ${run.rico ? `<button class="link" id="rico">📞 CALL SOLOMON (${run.rico})</button>` : ""}`);
    $("q").textContent = card.q;
    const started = performance.now(), ten = $("ten");
    ten.style.transition = `width ${limit}ms linear`; requestAnimationFrame(() => requestAnimationFrame(() => (ten.style.width = "0%")));
    const tm = setTimeout(() => answer(null), limit);
    shuffle([card.a, ...card.o]).forEach((o) => { const b = document.createElement("button"); b.className = "opt"; b.textContent = o; b.onclick = () => answer(o); $("opts").appendChild(b); });
    on("rico", () => { run.rico--; let k = 0; $("opts").querySelectorAll(".opt").forEach((b) => { if (b.textContent !== card.a && k < 2) { b.disabled = true; k++; } }); $("rico").remove(); });
    function answer(o) {
      if (mode !== "ask") return; mode = "result"; clearTimeout(tm); ten.style.transition = "none";
      const ok = o === card.a, secs = (performance.now() - started) / 1000;
      $("opts").querySelectorAll(".opt").forEach((b) => { if (b.textContent === card.a) b.classList.add("right"); else if (b.textContent === o) b.classList.add("wrong"); b.disabled = true; });
      grade(st, card.id, ok); st.cast++; run.i++;
      let line;
      if (ok) {
        run.missRow = 0; run.combo++; run.right++; run.best = Math.max(run.best, run.combo);
        const heavy = (1 + 0.25 * lv("reel")) * (golden ? 1.3 : 1), lb = boss ? rnd(90, 300) : rnd(...fishy.lb) * heavy;
        const tip = Math.round((5 + (secs < 5 ? 5 : 0)) * Math.min(1 + (run.combo - 1) * 0.25, 3) * (golden ? 2 : 1) * (boss ? 3 : R.x) * (run.rush ? 2 : 1) * (1 + 0.2 * lv("lure")) * (1 + 0.15 * lv("reel")));
        const id = boss ? "boss" : fishy.id, first = !st.caught[id];
        run.tips += tip; st.caught[id] = (st.caught[id] || 0) + 1;
        line = `${boss ? "BOSS DOWN! " : ""}${lb < 10 ? lb.toFixed(1) : Math.round(lb)} LB ${boss ? run.n.boss.toUpperCase() : fishy.n.toUpperCase()}! +$${tip}`;
        run.note = boss ? pickOne(WIN_LINES) : (first ? "NEW IN THE FISH LOG! " : "") + (first || Math.random() < 0.5 ? fishy.from : pickOne(WIN_LINES));
        run.menu = boss ? "" : "On our menu: " + fishy.dish; sfx.win();
      } else {
        run.combo = 0; run.missRow++; sfx.lose();
        line = (fishy && fishy.r >= 2 ? `THE ${fishy.n.toUpperCase()} GOT AWAY. ` : "") + (o === null ? "LINE WENT SLACK. " : "SNAPPED THE LINE! ") + pickOne(MISS_LINES);
      }
      if (run.rush) run.rush--;
      let dying = !run.practice && run.missRow >= 3;
      if (dying && run.protect) { run.protect = false; run.missRow = 0; dying = false; line += " ...Big Sal steps in. 'He's with us.' Protection used."; }
      save();
      const r = document.createElement("div"); r.className = "res " + (ok ? "ok" : "no"); r.textContent = line; p.appendChild(r);
      if (ok) r.insertAdjacentHTML("beforeend", `${R ? `<i class="rar" style="background:${R.color}">${R.label}</i>` : ""}<small>${run.note}</small>${run.menu ? `<em>${run.menu}</em>` : ""}`);
      // The "why": one line that teaches the fact, right or wrong (the right choice is already lit green).
      if (card.w) { const y = document.createElement("small"); y.className = "why"; y.textContent = "💡 " + card.w; r.appendChild(y); }
      const im = ok && (boss ? BOSSIMG[run.n.t] : FISHIMG[fishy.id]);
      jolt(ok ? (boss || (R && R.x > 1) ? "jolt big" : "jolt") : "oops");
      if (ready(im)) {
        const col = boss ? "#ff4f6d" : R ? R.color : "#ffcf4a", rays = boss || (R && R.x > 1);
        r.insertAdjacentHTML("afterbegin", `<div class="reveal${rays ? " rays" : ""}" style="--rc:${col}"><img class="catchimg${R && R.label === "LEGENDARY" ? " legend" : ""}" src="${im.src}" alt=""></div>`);
        requestAnimationFrame(() => { const b = r.querySelector(".reveal").getBoundingClientRect(); burst(b.left + b.width / 2, b.top + b.height / 2, col, rays ? 26 : 14); });
        const fl = document.createElement("img"); fl.className = "fly"; fl.src = im.src; fl.alt = ""; document.body.appendChild(fl);
        requestAnimationFrame(() => requestAnimationFrame(() => fl.classList.add("go"))); setTimeout(() => fl.remove(), 1000);
      }
      const nb = document.createElement("button"); nb.className = "go"; 
      nb.textContent = dying ? "UH OH..." : run.i >= casts() ? "END OF DAY" : "CAST AGAIN ▶";
      nb.onclick = () => { sfx.blip(); if (dying) die(); else if (run.i >= casts()) end(); else { hidePanel(); bob = null; mode = "cast"; hud("TAP THE WATER TO CAST"); } };
      p.appendChild(nb); hud(""); r.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function die() {
    mode = "home"; bob = null; $("hud").hidden = true; $("msg").textContent = ""; sfx.boss();
    const [title, text] = pickOne(DEATHS); scene(DEATH_ART[title], "shake");
    show(`<h1 class="dead">YOU GOT WHACKED</h1><p class="sub">3 misses in a row</p><div class="big dead">${title}</div><p class="say">${text}</p><p class="sub">${(([w, l]) => CAST[w] + ": \"" + l + "\"")(pickOne(EULOGY))}</p>
      <p class="sub">The day starts over. Lost today's tips.</p><button class="go" id="again">TRY ${run.n.name.split(" ·")[0].toUpperCase()} AGAIN</button><button class="link" id="dock">◀ TITLE</button>`);
    on("again", () => start(run.n, false)); on("dock", home);
  }
  function end() {
    mode = "home"; bob = null; $("hud").hidden = true; $("msg").textContent = "";
    const passed = run.right >= Math.ceil(casts() * 0.6), story = !run.practice && st.night < NIGHTS.length;
    st.days = (st.days || 0) + 1; st.tips += run.tips; st.cash += run.tips; st.best = Math.max(st.best, run.tips); st.bestCombo = Math.max(st.bestCombo, run.best);
    if (story && passed) st.night++;
    save();
    const summary = () => {
      show(`<h1>${run.practice ? "PRACTICE DONE" : passed ? "SHIFT CLEARED" : "ROUGH NIGHT"}</h1><p class="sub">${run.right}/${casts()} landed · best streak ${run.best}</p>${story && passed ? CREW.filter((c) => c.day === st.night).map((c) => `<p class="newcard">NEW CREW CARD: ${CAST[c.who]}</p>`).join("") : ""}
        <div class="big">$${run.tips}</div><p class="sub">${run.tips >= st.best ? "NEW BEST SHIFT!" : "best shift: $" + st.best} · $${st.cash} to spend</p>
        <div class="bars">${bars()}</div><div class="row"><button class="btn" id="shop">TACKLE SHOP</button><button class="go" id="dock">CONTINUE ▶</button></div>`);
      on("shop", shop); on("dock", home);
    };
    if (run.practice) return summary();
    talk(passed ? run.n.win : [["note", `The ice chest has ${run.right} fish. You needed ${need()}. You eat bait for dinner. Again.`], ["sal", "(from the bar) Mr. Vinny is disappointed. Do the day over."], ["you", "Certainly. Right away."]], summary);
  }

  cv.addEventListener("pointerdown", (e) => {
    const x = (e.clientX * PW) / innerWidth, y = (e.clientY * PH) / innerHeight;
    if (mode === "cast" && y > water && y < dockY) cast(x, y);
    else if (mode === "bite") ask();
  });
  addEventListener("resize", resize);
  resize(); home(); requestAnimationFrame(frame);
})();
