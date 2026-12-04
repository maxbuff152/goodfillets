// Goodfillets: a fishing game that drills the Willie G's deck. Smart repeat: a missed card comes back 2 casts later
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
  const lead = (s) => trimParts(s.split(/\s*[,·]\s*/).filter(Boolean));
  // Whole-word ingredient line: up to 4 parts, but stop adding parts once the line passes ~58 chars (min 2), so choices stay near each other in length.
  const trimParts = (parts) => { let out = []; for (const p of parts.slice(0, 4)) { if (out.length >= 2 && (out.concat(p)).join(", ").length > 58) break; out.push(p); } return out.join(", "); };
  // Wine regions: the same place under two names (Burgundy = Bourgogne, Napa = Napa Valley) or a place inside another
  // (Chablis in Burgundy, Sancerre in the Loire) can't be offered as a wrong answer to each other.
  const REGION_SYN = { bourgogne: "burgundy", napa: "napa valley" };
  const REGION_PARENT = { chablis: "burgundy", "côte de beaune": "burgundy", "côte de nuits": "burgundy", "côte chalonnaise": "burgundy", mâconnais: "burgundy", beaujolais: "burgundy",
    médoc: "bordeaux", "saint-émilion": "bordeaux", pomerol: "bordeaux", graves: "bordeaux", sauternes: "bordeaux", sancerre: "loire", vouvray: "loire", muscadet: "loire", chinon: "loire",
    "côtes de provence": "provence", provence: "mediterranean", "russian river valley": "sonoma", sonoma: "california", "napa valley": "california", "santa lucia highlands": "monterey", monterey: "california" };
  function regionChain(r) { const [h, ...rest] = r.toLowerCase().split(", "); let c = REGION_SYN[h] || h; const out = [c]; while (REGION_PARENT[c]) out.push((c = REGION_PARENT[c])); return out.concat(rest); }
  const regionClash = (a, b) => { const A = regionChain(a), B = regionChain(b); return A.includes(B[0]) || B.includes(A[0]); };
  function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // cand: wrong choices best-first. Returns 3 whose lengths (with the right answer) stay within 1.6x, best-ranked such triple; if none, the tightest.
  function fitLen(a, cand) {
    if (cand.length <= 3) return cand;
    let best = null, bs = Infinity;
    for (let i = 0; i < cand.length; i++) for (let j = i + 1; j < cand.length; j++) for (let k = j + 1; k < cand.length; k++) {
      const L = [a, cand[i], cand[j], cand[k]].map((x) => x.length), r = Math.max(...L) / Math.min(...L);
      const sc = (Math.max(...L) > 40 && r > 1.6 ? 1000 + r * 10 : 0) + (Math.max(cand[i].length, cand[j].length, cand[k].length) < a.length ? 3 : 0) + i + j + k; if (sc < bs) { bs = sc; best = [cand[i], cand[j], cand[k]]; } }
    return best;
  }
  // Length tell: when every wrong is shorter than the right answer, swap the shortest for the first longer candidate that still fits (ok(c, others)).
  function lean(a, pick, rest, ok) {
    if (pick.length < 3 || pick.some((x) => x.length >= a.length)) return pick;
    // check the swap-in against every kept answer, not just ones longer than the shortest (two same-length picks let a clash through)
    const sh = pick.reduce((m, x) => (x.length < m.length ? x : m)), c = rest.find((x) => !pick.includes(x) && x.length >= a.length && ok(x, pick.filter((y) => y !== sh)));
    return c ? pick.map((x) => (x === sh ? c : x)) : pick;
  }
  function wrongs(right, pool, rnd) { return shuffle(uniq(pool.filter((x) => x && x !== right)), rnd).slice(0, 3); }

  // Dishes whose photo file has a slightly different name (checked by hand).
  // Dishes with no photo yet: their questions show no picture (fishing.test.js fails if one of these photos appears or a listed photo goes missing).
  const NO_PHOTO = new Set(["seafood-martini", "shucked-oysters", "french-quarter-oysters", "bourbon-street-oysters", "rockefeller-oysters", "orleans-oysters", "hamachi-crudo", "wicked-tuna-poke", "sashimi-trio", "spider-roll", "alaskan-king-crab-legs", "lobster", "west-african-salt-prawns", "ribeye-16-oz", "oven-roasted-chicken", "creme-de-la-creme-brulee", "banana-foster-french-toast", "flap-jacks", "american-breakfast", "grillades-grits", "chicken-beignets", "garden-crab-toast", "steak-and-eggs", "traditional-benedict", "crawfish-benedict", "denver-omelette", "post-oak-omelette", "healthy-choice-omelette", "lobster-crab-omelette", "g-s-famous-monkey-bread", "hh-1-2-dz-gulf-oysters", "hh-dynamite-shrimp-3", "hh-cheeseburger-sliders-2", "hh-roasted-oysters-sampler", "hh-crab-cake-egg-rolls", "hh-short-rib-bao-buns", "hh-crispy-alligator", "hh-crispy-fish-sliders", "hh-nigiri-trio"]);
  const PICS = { "Lobster & Crab Rolls": "crab-lobster-roll", "Bang Bang Shrimp & Shishitos": "bang-bang-rock-shrimp-shishitos", "New Orleans BBQ Shrimp": "new-orleans-bbq-gulf-shrimp",
    "Crab Cakes": "crab-cake", "The \"Daily\" Fish Sandwich": "daily-crispy-fish-sandwich", "Seared Salmon": "pan-seared-salmon", "Scallops": "blackened-seared-scallops",
    "Jumbo Fried Gulf Shrimp": "gulf-shrimp-8", "Snapper Melissa": "gulf-snapper-melissa", "Filet 8 oz": "filet-6-oz-8-oz", "Grilled or Blackened Chicken Breast": "grilled-or-blackened-chicken", "HH: ½ lb Boiled Shrimp": "boiled-shrimp" };
  // menu = { HOOKS, CORE } from menu-data.js: must-know dishes come first, and each selling line becomes a question.
  function buildCards(decks, extra, wines, rnd = Math.random, menu = { HOOKS: {}, CORE: [] }) {
    const d = decks[0], cards = [];
    // A trailing period only on the right answer gave it away ("21." vs "18"), so choices end bare.
    const bare = (s) => s.replace(/\.$/, "");
    // more: { pic, core, w: the one-line "why" shown after answering, lvl: 1 basics · 2 next level · 3 hardest }
    // A card whose whole answer is already spelled out in its question ("Which part of the list is Sake Ono on?" -> Sake) asks nothing.
    const toks = (t) => (t.toLowerCase().match(/[a-zà-ÿ0-9']+/g) || []).filter((w) => w.length >= 3), given = (q, a) => { const w = toks(a), qw = toks(q); return w.length > 0 && w.every((x) => qw.includes(x)); };
    const add = (id, t, q, a, o, more) => { if (o.length === 3 && (/^(x|fact):/.test(id) || !given(q, a))) cards.push(Object.assign({ id, t, q, a: bare(a), o: o.map(bare), lvl: 2, key: keyOf(id), kind: id.split(":")[0] }, more)); };
    // The fuller fact text as the "why", cut at a sentence so it fits a phone (~140 chars).
    const brief = (s) => s.split(/(?<=[.!?])\s+/).reduce((acc, x) => (!acc || (acc + " " + x).length <= 140 ? (acc ? acc + " " : "") + x : acc), "");
    // "What's in the Bacon Wrapped Shrimp?": name words show up only in the right answer, so hide them in every choice.
    const dishes = d.dishes;
    // same file names as the menu page uses for dish photos
    const slug = (n) => n.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    // "Which dish is this pitch?": the selling line is the clue (its own name words hidden), dish names are the choices.
    // No photo on these: the photo would give the answer away.
    const blank = (n, t) => n.split(/[^A-Za-z]+/).filter((w) => w.length > 3).reduce((a, w) => a.replace(new RegExp(w, "gi"), "___"), t);
    const hooked = Object.keys(menu.HOOKS), sec = (n) => (dishes.find((y) => y.n === n) || {}).s;
    // Wrong dishes look like the right one: same section and protein family first, then the same family from the neighbor section
    // or anywhere (a boiled shrimp is never offered "salmon, ahi, yellowtail"), then the same section, then anything.
    const NEAR = { "Hot Rocks": "Sushi", Towers: "Raw Bar", Shellfish: "Steaks", Steaks: "Shellfish", Chicken: "Classics", "Gumbo & Bisque": "Salads", "Raw Bar": "Towers" };
    const FAM = [["shell", /shrimp|prawn|crab|lobster|oyster|scallop|crawfish|crayfish|mussel|clam|calamari|squid|seafood/i],
      ["fish", /tuna|salmon|snapper|bass|hamachi|yellowtail|tilapia|catfish|crudo|sashimi|nigiri|poke|\bfish/i],
      ["meat", /chicken|beef|steak|filet|ribeye|strip|burger|wagyu|tenderloin|short rib|alligator|pork|sausage|turf|ham\b|brisket/i]];
    const famOf = (n) => { const y = dishes.find((z) => z.n === n) || { n, d: "" }, hit = FAM.find(([, r]) => r.test(y.n));
      if (hit) return hit[0]; const at = FAM.map(([f, r]) => [f, y.d.search(r)]).filter(([, i]) => i >= 0).sort((p, q) => p[1] - q[1]); return at.length ? at[0][0] : "other"; };
    // names: candidate dish names (never n itself). Returns them best-first as tiers.
    const tiers = (n, names) => { const s = sec(n), f = famOf(n), nr = NEAR[s], ok = names.filter((m) => m !== n);
      return [ok.filter((m) => sec(m) === s && famOf(m) === f), ok.filter((m) => sec(m) === nr && famOf(m) === f), ok.filter((m) => famOf(m) === f), ok.filter((m) => sec(m) === s), ok]; };
    // 3 distinct wrong answers, best tier first (random within a tier); same text never twice.
    // With a (the right answer's text), long choices must be near it in length: the best-tier triple whose longest is within 1.6x of its shortest.
    const choose = (n, names, show = (m) => m, avoid = [], a = "") => { const out = [], seen = new Set([...avoid]);
      for (const t of tiers(n, names)) for (const m of shuffle(t, rnd)) { const v = show(m); if (v && !seen.has(v) && out.length < (a ? 24 : 3)) { seen.add(v); out.push(v); } }
      return a ? fitLen(a, out) : out; };
    // Question text: no leading "The", no stray quotes ("What's in the The Moscow Mule?"); pitch choices drop counts and (tags).
    // A word of a dish's or drink's name in only one choice gives the answer away: stems of the name's words (5 letters) and a test for text that has one.
    const nameStems = (y) => y.n.split(/[^A-Za-z]+/).filter((w) => w.length > 3).map((w) => w.toLowerCase().slice(0, 5)), hasStem = (t, st) => (t.toLowerCase().match(/[a-zà-ÿ]+/g) || []).some((w) => st.includes(w.slice(0, 5)));
    const qn = (n) => n.replace(/^the\s+/i, "").replace(/["\u201c\u201d]/g, "").trim();
    const plain = (n) => n.replace(/\s*\([^)]*\)/g, "").trim();
    // One key per dish/wine so cards about the same thing never come back to back.
    const keyOf = (id) => id.replace(/^[a-z]+:/, "").replace(/^HH:\s*/i, "").replace(/\s*\([^)]*\)/g, "").toLowerCase().trim();
    // "What's in it?": only the parts that don't say the dish's own name ("1 lb jumbo king crab" is dropped, not blanked), first 4.
    const SPLIT = /\s*[,·]\s*(?![^()]*\))/, nkey = (t) => t.toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, " ").trim();
    // Words that tie two parts together ("chipotle maple glaze" + "chipotle maple syrup"): a line never says one twice.
    const cw = (t) => (t.toLowerCase().match(/[a-zà-ÿ]{4,}/g) || []).map((w) => w.replace(/s$/, "")), rep = (parts) => { const seen = new Set(); return parts.some((p) => { const ws = new Set(cw(p)); const hit = [...ws].some((w) => seen.has(w)); ws.forEach((w) => seen.add(w)); return hit; }); };
    // "What's in it?": the dish's own ingredient line, parts in menu order. Only a part that IS the dish's whole name is skipped ("Lobster" in
    // Lobster); a part that merely shares a word with the name stays (the watermelon in the Watermelon Crush Collins is what makes it that drink).
    // Never a cooking method or a prep phrase ("fried", "dusted with seasoned flour"), a price, or a part that repeats a word of one already taken.
    // Same size for every dish: the first 3 parts (2 if 3 are too long for a phone); a wrong line has the same count and the same kind of part.
    const METHOD = /^(dusted|tossed|finished|marinated|served|topped|stuffed|battered|split)\b|(battered|fried|grilled|seared|blackened|roasted|broiled|golden)$/i;
    const parts0 = (y) => y.d.split(SPLIT).map((p) => p.replace(/^(?:or )?[^:,()]{1,60}:\s*/i, "").replace(/^with\s+/i, "").trim()).filter((p) => p && !/\$|[()]/.test(p) && !METHOD.test(p) && !GENERIC.test(p) && nkey(p) !== nkey(y.n) && nkey(p) !== nkey(qn(y.n)));
    const own = (y, strict) => { const out = []; for (const p of parts0(y)) if (!rep(out.concat(p)) && !(strict && hasStem(p, nameStems(y)))) out.push(p);
      for (const N of [3, 2]) { const line = out.slice(0, N).join(", "); if (out.length >= N && N >= 2 && line.length <= 70 && line.split(" ").length >= 3) return line; } return ""; };
    // "What's in it?" wrongs are a mix of parts from 2+ other dishes of the same kind, never another dish's own ingredient line
    // (Boiled Shrimp was offered the Ocean Side Tower's whole list: recognizable, so a giveaway). Parts that are in this dish's menu line are out.
    // Each wrong keeps 1+ real parts of the right answer and swaps 1-2 for parts from dishes of the same section/protein family
    // (desserts only borrow from desserts), so every choice looks right at a glance. Parts that are in this dish's own menu line are never swapped in.
    const SWEET = /syrup|cinnamon|sugar|berries|cream|pancake|pineapple|coconut|caramel|ganache|crust|meringue|custard|streusel|pretzel|cake|apple/i, GENERIC = /^(marinated|fried|grilled|blackened|split|chargrilled|roasted|broiled|seared|fried crispy|famous .*|side of .*)$/i;
    const mixWrongs = (x, a) => {
      const A = a.split(", "), k = A.length, xd = x.d.toLowerCase(), real = new Set(dishes.map((y) => own(y))), sweet = SWEET.test(x.s === "Dessert" ? "cake" : x.s === "Brunch" ? own(x) : "");
      const parts = (y) => { const o = own(y); return o ? o.split(", ").filter((p) => !hasStem(p, nameStems(x)) && !/[()]/.test(p) && !/^\d/.test(p) && p.length >= 6 && !GENERIC.test(p) && !xd.includes(p.toLowerCase()) && !A.includes(p)) : []; };
      // sweet dishes (desserts, sweet brunch) borrow only from sweet dishes; savory dishes never borrow a dessert part
      const names = dishes.filter((y) => !/ \d+ oz$/.test(y.n) && y.n !== x.n && parts(y).length >= 1 && (y.s === "Dessert" ? sweet : (y.s === "Brunch" ? SWEET.test(own(y)) === sweet : !sweet))).map((y) => y.n);
      const src = sweet ? shuffle(names.filter((m) => sec(m) === "Dessert" || sec(m) === x.s), rnd).map((m) => [m, 0]) : tiers(x.n, names).slice(0, 4).flatMap((t, i) => shuffle(t, rnd).map((m) => [m, i]));
      const L = [], seenP = new Set();
      for (const [m, ti] of src) { for (const p of parts(dishes.find((z) => z.n === m))) if (!seenP.has(p)) { seenP.add(p); L.push([p, ti]); } if (L.length >= 12) break; }
      if (L.length < 2 || k < 2) return null;
      const out = [];
      for (let j = 0; j < 400; j++) { const sw = k >= 3 && j % 3 === 2 ? 2 : 1, idx = shuffle(A.map((_, i) => i), rnd).slice(0, sw), line = A.slice(), used = [];
        for (const i of idx) { const c = L.filter(([p]) => !used.includes(p)).sort((u, v) => (u[1] - v[1]) * 14 + Math.abs(u[0].length - A[i].length) - Math.abs(v[0].length - A[i].length)); if (!c.length) break; const p = c[Math.floor(rnd() * Math.min(5, c.length))][0]; used.push(p); line[i] = p; }
        const t = line.join(", "); if (used.length === sw && t.length <= 70 && t !== a && !real.has(t) && !out.includes(t) && !rep(line) && t.split(" ").length >= 3) out.push(t); }
      const pick3 = out.length >= 3 ? fitLen(a, out) : null, Ls = pick3 ? [a, ...pick3].map((z) => z.length) : [];
      return pick3 && !(Math.max(...Ls) > 40 && Math.max(...Ls) / Math.min(...Ls) > 1.6) ? pick3 : null; };
    for (const n of hooked) {
      const core = menu.CORE.includes(n);
      { const o = choose(n, hooked, plain, [plain(n)]), sib = hooked.find((m) => o.includes(plain(m))), first = (t) => { const c = t.split(/(?<=[.:])\s+|\s[+·]\s/)[0].replace(/[.:]$/, ""); return c.length > 70 ? c.slice(0, 70).replace(/\s\S*$/, "") : c; };
      add("sell:" + n, "menu", `Which dish is this pitch? "${blank(n, menu.HOOKS[n])}"`, plain(n), o, { core, lvl: core ? 1 : 2, w: sec(n) ? `On the ${sec(n)} list.${sib ? ` Easy to mix up with ${plain(sib)} (${first(menu.HOOKS[sib])}).` : ""}` : "" }); } }
    for (const x of dishes) {
      if (/ \d+ oz$/.test(x.n)) continue; // "Ribeye 16 oz" describes the cut, not ingredients; the steak facts ask "which cut is…" instead
      const same = dishes.filter((y) => y.s === x.s && y !== x), a = own(x, true) || own(x);
      const names = dishes.filter((y) => !/ \d+ oz$/.test(y.n) && own(y)).map((y) => y.n);
      const core = menu.CORE.includes(x.n);
      // The why is the answer line itself, so it can't name an ingredient the answer left out.
      const aP = a.split(", "), rest = parts0(x).filter((p) => !aP.includes(p) && !/^\d/.test(p)).slice(0, 2).join(", "), alg = (x.a || []).map((k) => d.allergens[k]).filter(Boolean).join(", "),
        fl = (x.x || []).map((k) => ({ pork: "has pork", alc: "cooked with alcohol", raw: "served raw" })[k]).filter(Boolean).join(", ");
      let why = [`${x.s}.`, rest && `Also: ${rest}.`, fl && `${fl[0].toUpperCase()}${fl.slice(1)}.`, alg && `Contains: ${alg}.`].filter(Boolean); while (why.join(" ").length > 150 && why.length > 1) why.pop();
      // A wrong line sharing 2+ parts with this dish's own menu line is arguably right too, so it's out.
      const fair = (m) => { const o = own(dishes.find((y) => y.n === m)); return o && o.split(", ").length === a.split(", ").length && o.split(", ").filter((p) => x.d.includes(p)).length < 2 ? o : ""; };
      why = why.join(" "); const gone = x.d.split(SPLIT).filter((p) => hasStem(p, nameStems(x)) && !aP.includes(p) && !/\$/.test(p)).map((p) => p.replace(/^(?:\w+: )?(?:marinated|pan seared|grilled|roasted|fried)\s+/i, "").replace(/^[\d½¼¾\/-]+\s*(lb|oz|hour)?\s*/i, "").split(/ (?:in|pan|tossed|and|bites)\b/)[0]).slice(0, 2).join(" + "), nameIn = aP.some((p) => hasStem(p, nameStems(x)));
      if (a) add("in:" + x.n, "menu", !nameIn && gone ? `Besides the ${gone}, what's in the ${qn(x.n)}?` : `What's in the ${qn(x.n)}?`, a, mixWrongs(x, a) || choose(x.n, names, fair, [a], a), { pic: NO_PHOTO.has(PICS[x.n] || slug(x.n)) ? "" : "img/" + (PICS[x.n] || slug(x.n)) + ".jpg", core, lvl: core ? 1 : 2, w: why });
      if (false) add("which:" + x.n, "menu", `Which dish? "${short(x.d, 90)}"`, x.n, wrongs(x.n, (same.length >= 3 ? same : dishes).map((y) => y.n), rnd));
      if (false) {
        const names = (a) => a.map((k) => d.allergens[k]).join(" + ");
        const right = names(x.a);
        add("alg:" + x.n, "scenario", `Allergy check: the ${x.n} has…`, right, wrongs(right, dishes.filter((y) => y.a && y.a.length).map((y) => names(y.a)).concat(["No common allergens"]), rnd));
      }
    }
    // Drinks: name words are dropped like dishes, not blanked: a "___" only in the right answer gave it away. Wrongs that say this
    // drink's name ("Hardhide Peach Whiskey" for the Peach Bellini) are out. A leading "aged 20 days…:" label goes.
    // The whole ingredient line, nothing dropped or cut (a leading "aged 20 days…:" label and an "(ask the bar)" note go): the answer lists every
    // ingredient the menu line has, and the why says the same words.
    const dl = (y) => y.d.replace(/\([^)]*:[^)]*\)/g, "").split(SPLIT).flatMap((p) => p.split(" + ")).map((p) => p.replace(/^(?:or )?[^:,()]{1,60}:\s*/i, "").trim()).filter(Boolean).join(", ");
    // A drink's name gives away its own ingredient (Watermelon Crush Collins, Peachy Sidecar, Hibiscus Margarita): that part is out of every
    // choice and the question names it ("Besides the watermelon purée, what's in…"), so no option can be picked by matching a name word.
    const dparts = (y) => dl(y).split(", "), dkeep = (y) => dparts(y).filter((p) => !hasStem(p, nameStems(y))), dgone = (y) => dparts(y).filter((p) => hasStem(p, nameStems(y)));
    const zero = (y) => y.s === "Zero proof";
    // zero-proof wrongs: the same pieces (spirit, citrus, herb) recombined, so the choices are all zero-proof
    const zp = d.drinks.filter(zero).flatMap(dkeep), zSpirit = uniq(zp.filter((p) => /zero-proof/.test(p))), zCit = uniq(zp.filter((p) => /^fresh /.test(p))), zOther = uniq(zp.filter((p) => !/zero-proof|^fresh /.test(p)));
    for (const x of d.drinks) {
      const keep = dkeep(x), a = keep.join(", "), gone = dgone(x).join(" + "), nm = nameStems(x), ap = keep;
      // wrongs: other drinks' lines (their own name part out too); not one that says this drink's name, and not one sharing 2+ parts (arguably right too)
      const ok = (o) => o && o !== a && !hasStem(o, nm) && o.split(", ").filter((p) => ap.includes(p)).length < 2;
      const pool = zero(x) ? shuffle(zSpirit.flatMap((sp) => zCit.flatMap((ci) => [[sp, ci], ...zOther.map((o) => [sp, ci, o])])).map((l) => l.join(", ")).filter(ok), rnd).slice(0, 24)
        : shuffle(uniq(d.drinks.filter((y) => y.n !== x.n && !zero(y)).map((y) => dkeep(y).join(", ")).filter(ok)), rnd).slice(0, 24);
      const sib = x.base && !a.toLowerCase().includes(x.base.toLowerCase()) ? ` ${x.base} base.` : "";
      const w = `${x.s}.${sib}${gone ? ` The ${gone} gives it its name.` : ""}`;
      if (a && a.length <= 100) add("drink:" + x.n, "wine", gone ? `Besides the ${gone}, what's in the ${qn(x.n)}?` : `What's in the ${qn(x.n)}?`, a, fitLen(a, pool), { w });
    }
    const topicOf = { place: "menu", service: "service", steak: "menu", bar: "wine", allergy: "scenario", tabc: "scenario" };
    const lvlOf = { place: 1, service: 1, steak: 1, bar: 2, tabc: 2, allergy: 3 };
    // Happy hour, cocktails and the sommelier are bar facts; the rest of "place" (owner, opening, loyalty club, what comes with a dish) is house/menu knowledge.
    const BAR_Q = /happy hour|cocktail|sommelier/i;
    // Staff names and opening dates are trivia, not menu basics: hardest level, never in a shift's first 3 casts.
    const TRIVIA = /General Manager|Sommelier's name|open at The Post Oak|setting the standard since/i;
    for (const f of d.facts) if (f.o && topicOf[f.c]) add("fact:" + f.q, f.c === "place" && BAR_Q.test(f.q) ? "wine" : topicOf[f.c], f.q, f.ma || f.a, f.o.slice(0, 3), TRIVIA.test(f.q) ? { lvl: 3, late: true, w: f.w || brief(f.a) } : { lvl: lvlOf[f.c], w: f.w || brief(f.a) });
    for (const x of extra) add("x:" + x.q, x.t, x.q, x.a, x.o.slice(0, 3), { lvl: x.lvl, w: x.w, boss: x.boss, say: x.say, fresh: x.fresh });
    // Wrong grapes come from the same style (a Cab against reds, not ice wine), never one that shares a word with the
    // answer (Chardonnay vs "Chablis (Chardonnay)"). Name words stay visible: blanking "Sake Ono" turned the answer into "___ sake".
    const kind = (w) => w.k || { Red: "red", Sparkling: "bubbles", Dessert: "dessert", Sake: "sake" }[w.s] || "white";
    const words = (t) => t.toLowerCase().split(/[^a-zà-ÿ]+/).filter((x) => x.length > 3 && x !== "blanc");
    const clash = (a, b) => words(a).some((x) => words(b).includes(x));
    // Only 3 dessert wines on the list, so real dessert styles we don't pour fill the gap.
    // A guest confuses like with like: a place-named wine ("Sancerre (Sauvignon Blanc)") is mixed up with other place-named wines, a plain
    // grape with plain grapes of the same colour (no rosé among the whites unless rosé is the answer), dessert with dessert.
    const extraWrong = { dessert: ["Madeira", "Tokaji", "Cream Sherry", "Vin Santo"], appWhite: ["Muscadet (Melon de Bourgogne)", "Pouilly-Fumé (Sauvignon Blanc)", "Saumur (Chenin Blanc)"], appRed: ["Chianti (Sangiovese)", "Barolo (Nebbiolo)", "Rioja (Tempranillo)"] };
    const app = (g) => /\(.+\)/.test(g), style = (y) => (app(y.g) ? "app" : y.g === "Rosé" ? "rose" : "plain");
    const grapeWrongs = (w) => { const k = kind(w), st0 = style(w), same = wines.filter((y) => kind(y) === k && (st0 === "app" ? app(y.g) : st0 === "rose" ? style(y) !== "app" : style(y) === "plain"));
      const all = shuffle(uniq(same.map((y) => y.g).concat(extraWrong[k] || [], st0 === "app" ? extraWrong[k === "red" ? "appRed" : "appWhite"] || [] : [])), rnd), okG = (g, o) => ![w.g, ...o].some((x) => clash(x, g));
      return lean(w.g, all.reduce((o, g) => (o.length < 3 && okG(g, o) ? o.concat(g) : o), []), all, okG); };
    for (const w of wines) {
      const from = w.ask === "from", a = from ? w.r : w.g;
      add("grape:" + w.n, "wine", from ? `${w.n}: where's it from?` : `${w.n}: what's in the glass?`, a, w.o || grapeWrongs(w), { lvl: w.s === "On tap" ? 1 : w.s === "Red" || w.s.startsWith("White") || w.s === "Sparkling" ? 2 : 3, w: from ? `${w.g}, on the ${w.s} list.` : `From ${w.r}, on the ${w.s} list.` });
      // Same wine, two more angles (so a wine night isn't one question type): where it's from, and which part of the list it sits on.
      if (!from) { const ctry = (r) => r.split(", ").pop(), bare = (r) => !r.includes(", "), head = (r) => r.split(", ")[0];
        // sake only mixes with sake origins (none other on our list: no card), and a wine is never offered a sake origin
        const regs = uniq(wines.filter((y) => (kind(y) === "sake") === (kind(w) === "sake")).map((y) => y.r)).filter((r) => r !== w.r && !clash(head(r), head(w.r)) && !regionClash(r, w.r) && (bare(w.r) || !bare(r)));
        const near = bare(w.r) ? [] : shuffle(regs.filter((r) => ctry(r) === ctry(w.r) && !bare(r)), rnd);
        const far = shuffle(regs.filter((r) => ctry(r) !== ctry(w.r)), rnd), okR = (r, l) => !l.some((x) => clash(head(x), head(r)) || regionClash(x, r)), pool = near.concat(far), o = lean(w.r, pool.reduce((l, r) => (l.length < 3 && okR(r, l) ? l.concat(r) : l), []), pool, okR);
        add("region:" + w.n, "wine", `${w.n}: where's it from?`, w.r, o, { lvl: w.s === "On tap" ? 1 : 2, w: `${w.g}, on the ${w.s} list.` }); }
      // The list sections; a red or white on tap would also fit "Red" / "White & Rosé", and a Moscato "Dessert", a sparkling rosé "White & Rosé", a Sauternes or port "White & Rosé" / "Red", so those are never wrong choices for them.
      if (!/tap/i.test(w.n)) { const secs = ["On tap", "Sparkling", "White & Rosé", "Red", "Dessert", "Sake"], no = w.s === "On tap" ? [{ white: "White & Rosé", red: "Red" }[kind(w)]] : w.s === "Sparkling" ? ["White & Rosé"].concat(/Moscato/.test(w.g) ? ["Dessert"] : []) : w.s === "Dessert" ? [/port|tawny|madeira|sherry/i.test(w.g) ? "Red" : "White & Rosé"] : [];
        add("list:" + w.n, "wine", `Which part of the wine list is the ${qn(w.n)} on?`, w.s, shuffle(secs.filter((x) => x !== w.s && !no.includes(x) && (x !== "Sake" || w.s === "Sake")), rnd).slice(0, 3), { lvl: w.s === "On tap" ? 1 : 2, w: `${w.g}, from ${w.r}.` }); }
      if (false) add("from:" + w.n, "wine", `${w.n} (${w.g}): where's it from?`, w.r, wrongs(w.r, wines.map((y) => y.r), rnd));
    }
    // Real difficulty: level 1 is basics a new hire can answer cold. A pitch with 2+ blanks, a counted/measured ingredient line and a wine-origin lookup are next level.
    for (const c of cards) if (c.lvl === 1 && !c.late && (/___[\s\S]*___/.test(c.q) || (/^(in|region)$/.test(c.kind) && (/\d/.test(c.a) || c.kind === "region")))) c.lvl = 2;
    // A why must add something: never the answer itself, never a piece of it.
    const nz = (t) => String(t || "").toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, " ").trim();
    for (const c of cards) if (c.w && (nz(c.a).includes(nz(c.w)) || nz(c.w) === nz(c.a))) delete c.w;
    return cards;
  }

  // Next card: overdue misses first (golden), then due cards, then new ones, then the weakest.
  // want (story days only): 1 basics on days 1-4, 2 on days 5-6, 3 hardest on day 7. New cards nearest that level come first.
  // boss: during a boss fight, draw only that boss's final-exam cards; other story casts skip boss cards.
  // shown (one shift): question -> times asked. No repeats in a shift, except one golden retry of a card missed tonight.
  // Question types for the per-shift cap: the three wine-list lookups (glass, origin, list section) are one type.
  const typeOf = (c) => (/^(grape|region|list)$/.test(c.kind) ? "winelist" : c.kind), ROTE = new Set(["winelist", "drink", "in", "sell"]), stemOf = (c) => (c.kind === "list" ? "list" : "");
  // Practice ponds cut across topics: today's fresh fish sheet, the cocktail list, the wines by the glass.
  const PONDS = { fresh: (c) => c.fresh, cocktails: (c) => c.kind === "drink", glass: (c) => /^(grape|region|list)$/.test(c.kind) };
  function pick(cards, st, topic, rnd = Math.random, want = 0, boss = "", shown = null) {
    // A missed card comes back at most ONCE a shift (a golden retry) and never sooner than 4 casts later; anything else is asked once.
    const hist = shown ? shown["\0h"] || (shown["\0h"] = []) : [], now = st.cast, golden = (c) => { const z = st.c[c.id] || {}; return z.b === 0 && z.miss > 0 && z.due <= now; };
    const lastAt = (c) => hist.map((h) => h.id).lastIndexOf(c.id), retryOk = (c) => (st.c[c.id] || {}).b === 0 && hist.length - lastAt(c) >= 4;
    const fresh = (c) => !shown || !shown[c.q] || (shown[c.q] === 1 && retryOk(c));
    // The first 3 casts of a shift are real menu/service basics: staff-name and opening-date trivia waits.
    const opening = (c) => !(c.late && hist.length < 3);
    const bossPool = boss ? cards.filter((c) => c.boss === boss) : [], topicPool = cards.filter((c) => (topic === "all" || c.t === topic || (PONDS[topic] && PONDS[topic](c))) && !(want && c.boss));
    // The menu-only public build has no service/scenario cards, so an empty pool falls back instead of crashing.
    const base = bossPool.length ? bossPool : topicPool.length ? topicPool : cards, base0 = base.some(opening) ? base.filter(opening) : base;
    const pool0 = base0.some(fresh) ? base0.filter(fresh) : (cards.some((c) => opening(c) && fresh(c) && !c.boss) && !bossPool.length ? cards.filter((c) => opening(c) && fresh(c) && !c.boss) : base0);
    // Spacing (one shift): no card, and no other card about the same dish or wine, within 5 casts (a pitch right after "what's in it" gives
    // the answer away); only a missed card's own golden retry may come back sooner. Then mix question types: not the same type as the last 2.
    const recent = hist.slice(-5);
    // Cross-shift memory (st.recent: the last 8 card ids, saved with the game): a new shift's first 4 casts skip a card just seen last shift (a golden retry may still return).
    const lastShift = hist.length < 4 && st.recent ? st.recent : [];
    const spaced0 = pool0.filter((c) => !recent.some((h) => h.key === c.key && !(h.id === c.id && retryOk(c)))), spaced1 = spaced0.filter((c) => golden(c) || !lastShift.includes(c.id)), spaced = spaced1.length ? spaced1 : spaced0, pool1 = spaced.length ? spaced : pool0;
    // Caps (one shift): a rote kind (wine-list lookups, "what's in it", pitches, cocktails) at most twice, and no answer text more than twice
    // ("On tap" four times in one shift). Soft: if every card is capped out, the cap gives way. Applied before the type mixing so mixing can't undo it.
    const tc = shown ? shown["\0t"] || (shown["\0t"] = {}) : {}, ac = shown ? shown["\0a"] || (shown["\0a"] = {}) : {}, sc = shown ? shown["\0s"] || (shown["\0s"] = {}) : {};
    // Near-identical stems ("Which part of the wine list is X on?"): at most one a shift.
    const capped = pool1.filter((c) => golden(c) || (!(ROTE.has(typeOf(c)) && (tc[typeOf(c)] || 0) >= 2) && (ac[c.a] || 0) < 2 && !(stemOf(c) && sc[stemOf(c)]))), pool2 = capped.length ? capped : pool1;
    const types = hist.slice(-2).map((h) => h.kind), mixed = pool2.filter((c) => golden(c) || !types.includes(c.kind)), pool = mixed.length ? mixed : pool2;
    const rank = (c) => {
      const s = st.c[c.id];
      if (!s) return want ? 2 + Math.abs(c.lvl - want) + rnd() * 0.9 : (c.core ? 2 : 3) + rnd(); // new; must-know dishes first
      if (s.due <= now) return (s.b === 0 ? 0 : 1) + rnd() * 0.5 + s.b * 0.1; // due; misses first
      return 5 + s.b + (s.due - now) * 0.01 + rnd();
    };
    let best = null, bestR = Infinity;
    for (const c of pool) { const r = rank(c); if (r < bestR) { bestR = r; best = c; } }
    const s = st.c[best.id];
    if (shown) { shown[best.q] = (shown[best.q] || 0) + 1; hist.push({ id: best.id, key: best.key, kind: best.kind }); tc[typeOf(best)] = (tc[typeOf(best)] || 0) + 1; ac[best.a] = (ac[best.a] || 0) + 1; if (stemOf(best)) sc[stemOf(best)] = 1; }
    st.recent = (st.recent || []).concat(best.id).slice(-8);
    return { card: best, golden: !!(s && s.b === 0 && s.miss > 0) };
  }

  // Practice is for learning, not farming the shop: it pays nothing. Story nights and Back on the Floor pay normally.
  const payout = (run) => (run.practice ? 0 : run.tips);
  // Reel bar stakes: 3 perfects in a row = hot streak (next question +2 s); a clear miss = the fish fights (next question -2 s). Returns the new state.
  const REEL_FX = { hot: 3, ms: 2000 };
  // Where a reel tap landed (k = 0..1 along the 1.1 s sweep). Green is drawn at 52-74%; ~30 ms grace each side for phone lag. Only a wild tap is a fight.
  const reelJudge = (k) => ({ perfect: k >= 0.49 && k <= 0.77, clear: k < 0.35 || k > 0.9 });
  function reelResult(r, perfect, clear) {
    let streak = r.streak || 0, adj = r.adj || 0, hot = false, fight = false;
    if (perfect) { streak++; if (streak >= REEL_FX.hot) { adj += REEL_FX.ms; streak = 0; hot = true; } }
    else if (clear) { streak = 0; adj -= REEL_FX.ms; fight = true; }
    else streak = 0;
    return { streak, adj, hot, fight };
  }
  function grade(st, id, ok) {
    const s = st.c[id] || (st.c[id] = { b: 0, miss: 0 });
    if (ok) { s.b = Math.min(s.b + 1, GAPS.length - 1); s.ever = 1; } else { s.b = 0; s.miss++; }
    s.due = st.cast + GAPS[ok ? s.b : 0];
    return s.b;
  }

  // End-of-night "Study these": tonight's misses (each card once, newest kept, max 5) with the right answer + why.
  function noteMiss(list, card, ok) { if (!ok && !list.some((c) => c.id === card.id)) list.push(card); return list; }
  function studyList(list) {
    const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"), nzs = (t) => String(t).toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, " ").trim();
    return list.length ? `<div class="res no">STUDY THESE${list.slice(-5).map((c) => `<small>${esc(c.q)}${c.a.includes("___") || (c.w && nzs(c.w).includes(nzs(c.a))) ? "" : `<br>✔ ${esc(c.a)}`}${c.w ? `<br>💡 ${esc(c.w)}` : ""}</small>`).join("")}</div>` : "";
  }

  // Landed = answered right at least once and not missed since (box >= 1).
  function mastery(cards, st, topic) {
    const pool = cards.filter((c) => c.t === topic);
    const z = (c) => st.c[c.id] || { b: 0 };
    return { got: pool.filter((c) => z(c).b >= 1).length, learned: pool.filter((c) => z(c).b >= 1 || z(c).ever).length, of: pool.length };
  }
  // Daily goal + streak: pure date math on local YYYY-MM-DD keys.
  const GOAL = 5;
  const dayKey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const prevDay = (k) => { const [y, m, d] = k.split("-").map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
  const bumpStreak = (s, today) => !s || !s.last ? { last: today, n: 1 } : s.last === today ? s : { last: today, n: s.last === prevDay(today) ? s.n + 1 : 1 };
  const streakNow = (s, today) => s && (s.last === today || s.last === prevDay(today)) ? s.n : 0;
  const goalNow = (g, today) => g && g.d === today ? Math.min(g.n, GOAL) : 0;
  const pips = (n) => `<span class="pips">${Array.from({ length: GOAL }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;



  // ---- what's on the line: seafood off our menu. Pricier on the menu = rarer = bigger tips. w = how often it bites.
  const RARITY = [
    { label: "COMMON", color: "#b9d6e6", w: 50, x: 1, joke: "Common. Like a 2-top that orders waters." },
    { label: "UNCOMMON", color: "#59e39b", w: 27, x: 1.5, joke: "Uncommon. Like a guest who reads the specials board." },
    { label: "RARE", color: "#4fb3ff", w: 14, x: 2.5, joke: "Rare. Like a 4-top that leaves before close." },
    { label: "EPIC", color: "#c08bff", w: 7, x: 3, joke: "Epic. Like 20% on a seven-way split check." },
    { label: "LEGENDARY", color: "#ffcf4a", w: 2, x: 5, joke: "Legendary. Like a Friday where the ticket printer never jams." }
  ];
  const FISH = [
    { id: "shrimp", n: "Gulf Shrimp", r: 0, lb: [0.1, 0.3], dish: "Jumbo Fried Gulf Shrimp", taste: "Sweet and clean, with a firm snap.", from: "Local. Grew up off Kemah. Has a cousin in the gumbo." },
    { id: "catfish", n: "Catfish", r: 0, lb: [2, 9], dish: "Po-Boy", taste: "Mild and a little sweet. Moist, tender flakes.", from: "Came down Buffalo Bayou. He's seen things. Mostly shopping carts." },
    { id: "tilapia", n: "Tilapia", r: 0, lb: [1, 3], dish: "Broiled Seafood Platter", taste: "Very mild and lean. Light, delicate flakes; takes on whatever it's cooked with.", from: "Nobody knows where tilapia comes from. Including the tilapia." },
    { id: "oyster", n: "Gulf Oyster", r: 0, lb: [0.2, 0.5], dish: "Shucked Oysters", taste: "Gulf: big, mild and meaty, with a light brine.", from: "From Galveston Bay. Tastes like the Gulf and a little regret." },
    { id: "redfish", n: "Redfish", r: 1, lb: [4, 20], dish: "the Market Menu", taste: "Small flake, light flavor, clean sweet finish. Texas, sustainably raised.", from: "Texas born. Wears a little spot on his tail like a belt buckle." },
    { id: "snapper", n: "Red Snapper", r: 1, lb: [4, 15], dish: "Snapper Melissa", taste: "Sweet and nutty. Lean, firm texture. Gulf of Mexico.", from: "Gulf royalty. Snapper Melissa is his cousin. He doesn't talk about it." },
    { id: "bluecrab", n: "Blue Crab", r: 1, lb: [0.3, 1], dish: "Crab Cakes", taste: "Sweet and delicate. Tender, flaky meat.", from: "From Bolivar. Took the ferry. Pinched you for fun." },
    { id: "scallop", n: "Sea Scallop", r: 1, lb: [0.1, 0.3], dish: "Scallops", taste: "Sweet and buttery. Tender, almost melts.", from: "Came down from Massachusetts. Calls 60 degrees 'a cold front' now." },
    { id: "salmon", n: "Atlantic Salmon", r: 2, lb: [6, 14], dish: "Seared Salmon", taste: "Rich and buttery. Flaky and silky (Wild Isle, Scotland).", from: "A salmon. In the Gulf. Says he took I-10 and missed his exit." },
    { id: "yellowtail", n: "Yellowtail", r: 2, lb: [8, 20], dish: "Post Oak Roll", taste: "Rich and buttery, clean finish. Silky raw.", from: "Flew in from Japan. Jet-lagged. Still bowed." },
    { id: "ahi", n: "Ahi Tuna", r: 2, lb: [40, 120], dish: "Ahi Tuna (Hot Rock)", taste: "Clean in flavor and texture, brilliant color (Yellowfin, Pacific).", from: "All the way from Hawaii. Asked where the poke place is. It's in the Heights." },
    { id: "seabass", n: "Chilean Sea Bass", r: 3, lb: [10, 30], dish: "Miso Glazed Sea Bass", taste: "Complex and delicate. Snow-white flesh, broad scalloping flakes (Patagonia).", from: "Swam up from Antarctica. Asked if we validate parking." },
    { id: "kingcrab", n: "Alaskan King Crab", r: 3, lb: [6, 12], dish: "Alaskan King Crab Legs", taste: "Sweet and rich. Big, meaty leg pieces.", from: "Walked here from Alaska. Took a year. Says Houston is 'kinda muggy.'" },
    { id: "lobster", n: "Maine Lobster", r: 4, lb: [1.5, 4], dish: "Lobster", taste: "Sweet and rich. Firm, tender tail meat.", from: "All the way from Maine. Asked if 'y'all' is one word. It is now." }
  ];
  // Real photos from Wikimedia Commons (free licenses, credited in the fish log): img/photo-<id>.jpg.
  const PHOTOS = {"shrimp": {"by": "Eric A. Lazo-Wasem", "lic": "CC0", "url": "https://commons.wikimedia.org/wiki/File:Litopenaeus_setiferus_(YPM_IZ_043961).jpeg"}, "catfish": {"by": "USFWS Mountain Prairie", "lic": "Public domain", "url": "https://commons.wikimedia.org/wiki/File:Channel_Catfish_(Ictalurus_punctatus)_white_background.jpg"}, "tilapia": {"by": "Bjørn Christian Tørrissen", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Oreochromis-niloticus-Nairobi.JPG"}, "oyster": {"by": "Pelagic", "lic": "CC BY-SA 4.0", "url": "https://commons.wikimedia.org/wiki/File:Sydney_rock_oyster_on_half_shell_with_two_empty_shells.jpg"}, "redfish": {"by": "Geeklikepi", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Red_Drum_(Sciaenops_ocellatus).jpg"}, "snapper": {"by": "Geeklikepi", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Red_Snapper.jpg"}, "bluecrab": {"by": "see file page", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Blue_crab_(black_background).jpg"}, "scallop": {"by": "H. Zell", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Argopecten_irradians_04.jpg"}, "salmon": {"by": "Hans-Petter Fjeld", "lic": "CC BY-SA 2.5", "url": "https://commons.wikimedia.org/wiki/File:Salmo_salar-Atlantic_Salmon-Atlanterhavsparken_Norway_(cropped).JPG"}, "yellowtail": {"by": "E-190's", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Seriola_quinqueradiata_(200810).jpg"}, "ahi": {"by": "Hugues Evano (IFREMER, Délégation océan Indien (DOI), Département Ressources Bio", "lic": "CC BY 4.0", "url": "https://commons.wikimedia.org/wiki/File:Thon_albacore_(Thunnus_albacares)_(Ifremer_00764-87616).jpg"}, "seabass": {"by": "see file page", "lic": "Public domain", "url": "https://commons.wikimedia.org/wiki/File:Toothfish.jpg"}, "kingcrab": {"by": "Erin Fedewa/NOAA Fisheries", "lic": "Public domain", "url": "https://commons.wikimedia.org/wiki/File:Red_king_crab_on_deck_of_research_vessel.png"}, "lobster": {"by": "Derek Keats from Johannesburg, South Africa", "lic": "CC BY 2.0", "url": "https://commons.wikimedia.org/wiki/File:American_lobster,_Homarus_americanus_in_Newfoundland,_Canada_(20563012093).jpg"}, "flounder": {"by": "SEFSC Pascagoula Laboratory; Collection of Brandi Noble, NOAA/NMFS/SEFSC", "lic": "Public domain", "url": "https://commons.wikimedia.org/wiki/File:Paralichthys_lethostigma.jpg"}, "trout": {"by": "JYEXP", "lic": "CC BY 4.0", "url": "https://commons.wikimedia.org/wiki/File:Rainbow_Trout_(Oncorhynchus_mykiss)_Caught_in_Idaho_by_Fishing,_1_August_2025.jpg"}, "pompano": {"by": "Smithsonian Environmental Research Center", "lic": "CC BY 2.0", "url": "https://commons.wikimedia.org/wiki/File:Trachinotus_carolinus_(S0970)_(12591792133).jpg"}, "stripedbass": {"by": "Raver Duane, U.S. Fish and Wildlife Service", "lic": "Public domain", "url": "https://commons.wikimedia.org/wiki/File:Striped_bass_morone_saxatilis_fish.jpg"}, "branzino": {"by": "Bjoertvedt", "lic": "CC BY-SA 4.0", "url": "https://commons.wikimedia.org/wiki/File:Dicentrarchus_labrax_LoroParqueTenerife_seabass_IMG_4959.JPG"}, "amberjack": {"by": "מינוזיג", "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/File:Seriola_dumerili-_Greater_amberjack.png"}, "stonecrab": {"by": "James St. John", "lic": "CC BY 2.0", "url": "https://commons.wikimedia.org/wiki/File:Menippe_mercenaria_(Florida_stone_crab_claw)_(Sanibel_Island,_Florida,_USA)_3_(49762359333).jpg"}};
  // The fresh fish sheet's fish, by the sheet's own names, so the log teaches what each one looks like.
  const SHEET_FISH = [["snapper", "Gulf Red Snapper"], ["redfish", "TX Redfish"], ["flounder", "Flounder"], ["trout", "Rainbow Trout"], ["pompano", "Pompano"], ["stripedbass", "TX Striped Bass"], ["ahi", "Yellowfin Tuna"], ["salmon", "Wild Isle Salmon"], ["seabass", "Chilean Sea Bass"], ["branzino", "Branzino"], ["amberjack", "Amberjack"], ["stonecrab", "Jumbo Stone Crab"]];
  // Big boss fish you can eat get a flavor note too; the trash panda, seagull and VIP are not food, so none.
  const BOSS_TASTE = [[/Snapper/, "Sweet and nutty. Lean, firm texture. Gulf of Mexico."], [/Shark/, "Mild and meaty. Firm and dense, like a steak."],
    [/catfish/i, "Mild and a little sweet. Moist, tender flakes."], [/Grouper/, "Mild and sweet. Firm, big chunky flakes."], [/Swordfish/, "Mild and meaty. Firm, steak-like, best grilled."]];
  const bossTaste = (name) => (BOSS_TASTE.find(([re]) => re.test(name)) || [])[1] || "";
  // luck = rod tier: each tier shifts the odds toward rarer fish. bump = golden/boss casts step up a rarity.
  // lvl (the question's level 1-3): harder cards pull rarer fish. LVL_PULL scales each rarity's odds per level; the weights sum so the overall mix stays near RARITY.w.
  const LVL_PULL = { 1: [1.4, 1.3, 0.8, 0.3, 0], 2: [0.8, 0.9, 1.2, 1.2, 0.8], 3: [0.1, 0.3, 0.8, 2.2, 5] };
  function rollFish(luck, bump = 0, rnd = Math.random, lvl = 0) {
    const w = RARITY.map((r, i) => r.w * Math.pow(1 + 0.45 * luck, i) * (LVL_PULL[lvl] ? LVL_PULL[lvl][i] : 1));
    let x = rnd() * w.reduce((a, b) => a + b), r = 0;
    while (r < w.length - 1 && x >= w[r]) x -= w[r++];
    r = Math.min(r + bump, RARITY.length - 1);
    const pool = FISH.filter((f) => f.r === r); return pool[Math.floor(rnd() * pool.length)];
  }
  // Rods = luck (rarer fish). Reels = heavier fish and bigger tips. Buy them in order.
  const RODS = [
    { n: "Broom Handle & Floss", c: ["#6b4320", "#b07a45"], say: "Free. Smells like the dish pit." },
    { n: "Academy Special", c: ["#15151a", "#4a5060"], price: 60, say: "On sale off the Katy Freeway. Rare fish start biting." },
    { n: "Bass Pro Graphite", c: ["#5e0c18", "#e0404f"], price: 160, say: "Light, fast, red. A Ferrari that smells like bait. Rare fish notice." },
    { n: "Charter Captain", c: ["#0a2f58", "#46a0f0"], price: 380, say: "The Galveston charter guys swear by it. Epic fish bite more." },
    { n: "George's Gold Rod", c: ["#7a5a08", "#ffe07a"], price: 800, say: "Gold from tip to reel. Legendary fish can't look away." }
  ];
  const REELS = [
    { n: "Rusty Zebco", say: "It clicks. It squeaks. It's yours." },
    { n: "Black Spinner", price: 50, say: "Smooth, like a ticket rung in right the first time. +15% tips." },
    { n: "Red Graphite", price: 140, say: "Heavier again. Like the bus tub at close. +30% tips." },
    { n: "The Gold Saltwater", price: 340, say: "The Rolex of reels. Hauls in monsters. +45% tips." }
  ];

  // ---- story: 7 nights that follow the real training schedule (Orientation → Mock), then open shifts ----
  const CAST = { george: "GEORGE (GM)", trey: "TREY (Manager)", solomon: "SOLOMON (Manager)", ryan: "RYAN (Manager)", jay: "THE SOMM", anthony: "CHEF ANTHONY", sous: "THE SOUS CHEF", vinny: "VINNY (\"Corporate\")", sal: "BIG SAL", you: "YOU", gull: "A SEAGULL", note: "" };
  // The premise: skip LSC (Landry's Select Club) at Table 32, the mob knocks you out, and you get demoted to fisherman.
  // Days 1-3 you fish off the pier. Day 4 the mob "lends" you a boat. Day 7 you get Table 32 back.
  // Each night: intro = hook, mid = twist shown at the halfway cast, win = payoff that sets up the next night.
  const NIGHTS = [
    { t: "menu", name: "Day 1 · Table 32", boss: "The Oyster Bar Trash Panda",
      intro: [["note", "Friday night. Table 32. Four suits. One black card. Zero patience. You drop the check and never offer Landry's Select Club."], ["trey", "...Did you offer LSC on 32?"], ["you", "They looked like they already had it?"], ["trey", "That's Vinny. He tells people he's 'Corporate.' He is NOT Corporate."], ["vinny", "Kid. Landry's Select Club. Every table. Every time. It's on the POSTER."], ["sal", "Mr. Vinny would like a word. With the back of your head."], ["note", "Everything goes dark."],
        ["note", "You wake up behind the oyster bar in rubber boots. Somebody wrote FISHERMAN on your name tag, in Sharpie. Beside you sits a cannoli from Vinny. Nobody touches it."], ["george", "Good news: you still work here. Bad news: you're the fisherman now. Fill the ice chest. Tap the water to cast. When it says BITE, tap. Answer right, keep the fish."]],
      fx: "rush", mid: "TABLE 9 ASKS IF THE OYSTERS ARE FRESH. ONE WINKS BACK. EVERYBODY ORDERS A DOZEN.",
      win: [["you", "Is this about my survey scores?"], ["sal", "Leave the cannoli. Or eat it. We'll see what kind of fisherman you are."], ["you", "We have a fisherman?"], ["george", "We do now."], ["anthony", "Ice chest full on day one. Tomorrow, do it faster. And wipe those boots before they touch my line."], ["note", "Day 1 as the fisherman. You smell like the fisherman."], ["note", "Trey radios down: 'Is the fisherman clocked in?' Nobody has ever clocked in a fisherman."], ["george", "Put him on the schedule. Section: the dock. Hours: the tide."], ["note", "Behind you, somebody cracks a crab leg. Slowly. You know who it is."]] },
    { t: "service", name: "Day 2 · The Bar Stool", boss: "Big Bertha the LSC Snapper",
      intro: [["note", "Day 2. Vinny is on a bar stool at the oyster bar."], ["note", "He's cracking crab legs with his bare hands. Looking at you."], ["vinny", "Kid. Steps of service. From the top."], ["you", "Good evening, welcome to Willie G's. My name is [name], and I'll be taking care of you this evening. First time with us, or celebrating anything tonight?"], ["vinny", "...Keep goin'."], ["you", "Drinks. Specials. Ring it in before you bring it."], ["sal", "Ay, he's learnin'. Somebody write that down."], ["vinny", "And at the check?"], ["you", "Landry's Select Club. One-time $25, no annual fee. $25 back if they sign up online in 24 hours."], ["vinny", "Now do it for every table. In order. Go."], ["note", "It's 91 degrees in December. The AC quit at lunch and left no note."], ["sal", "See that cannoli? It's for whoever skips a step. Nobody's eaten it yet."], ["trey", "(from the host stand) Ring it before you bring it. I see everything. I have a clipboard and a sharpened pencil."]],
      fx: "timer", mid: "A 4-TOP HAS NURSED ONE APP FOR TWO HOURS. VINNY SAYS 'RESPECT.' YOU'RE ON THE CLOCK.",
      win: [["note", "Big Sal tips you one (1) shrimp. It's a great honor."], ["solomon", "Okay, fisherman. That's how you talk to a table."], ["vinny", "Leave the crab. Keep the steps in order."], ["trey", "Steps of service, in order, from a bar stool. I'm putting it in the binder."], ["sal", "Ay, the cannoli's still there. Nobody skipped a step. I'm almost proud."], ["vinny", "Tomorrow, 5:59. The sharks come in. Don't let 'em drink cheap."], ["note", "Big Sal pats the cannoli like a loyal dog. It is not a dog."]] },
    { t: "wine", name: "Day 3 · The Happy Hour Shark", boss: "The 5:59 PM Happy Hour Shark",
      intro: [["note", "5:59 PM. The bar fills up with sharks. In suits. Looking for a discount."], ["trey", "Happy Hour ends at six. Not six-oh-one. Six."], ["trey", "I've stared at that clock since 4:45. Ask me how many seconds are left."], ["jay", "Know the bar cold and they can't get you. Know the wine list and they'll tip you."], ["vinny", "And the Caymus. Anybody asks about the Caymus, you know the Caymus."], ["you", "Clear the bar before six. Got it."], ["note", "Westheimer is a parking lot. The sharks arrive sweaty, late and thirsty."], ["note", "Big Sal sits at the end of the bar polishing one glass. Since 5:00. It's a threat."], ["vinny", "Sharks think they run this bar. They don't. Clear 'em by six. Politely. Capisce?"], ["jay", "And if one of them says 'surprise me,' take that as a threat too."]],
      fx: "shuffle", mid: "A SHARK IN A TINY TIE WANTS 'DRY, BUT NOT TOO DRY.' THE WINE LIST JUST GOT LONGER.",
      win: [["note", "6:00 PM. The sharks check their watches, sigh, and pay full price."], ["jay", "Not bad. You can pour for me any time. Not the Caymus though."], ["vinny", "Kid, you did good. Tomorrow you go out further. Bring a jacket."], ["you", "It's 84 degrees. It's December."], ["vinny", "It's Houston. Bring a jacket AND shorts."]] },
    { t: "scenario", name: "Day 4 · The S.S. Select Club", boss: "The Split-Check Swordfish (Table 12)",
      intro: [["note", "Vinny slides a set of keys across the oyster bar."], ["vinny", "Kid. You're gettin' a boat. The S.S. Select Club. Don't scratch it."], ["note", "It's a 1987 shrimp boat in Kemah. Held together with Mardi Gras beads and hope."], ["sal", "It's a loaner. You're the collateral."],
        ["note", "Out on the Gulf, a walkie-talkie crackles."], ["solomon", "Fisherman, you there? Table 12: an allergy, a birthday and a split check."], ["solomon", "Handle it like we trained."], ["you", "Ask every guest. Tell the kitchen. Every time."]],
      fx: "vip", mid: "A VIP IN A PINSTRIPE LIFE VEST WATCHES FROM THE DOCK. THE BAILING BUCKET IS ALSO A BREAD BASKET.",
      win: [["solomon", "See? That's how you run a section. From a boat. Now come back, I need you Friday."], ["sal", "(on the radio) Mr. Vinny booked Table 32. Saturday. Just so you know."], ["note", "At sunset, something paddles toward your boat. In a canoe. In the Gulf."]] },
    { t: "menu", name: "Day 5 · The Grouper Trooper", boss: "The Grouper Trooper",
      intro: [["note", "Day 5. The Sous Chef pulls up in the canoe. In the Gulf. Nobody asks how."], ["note", "Big Sal jet-skis past. Points at you. Points at his watch. Saturday."], ["sous", "The menu. Top left first. Go. And don't say 'the potatoes.'"], ["you", "King Crab Fried Rice. The side that sells itself."], ["note", "A grouper in a chef hat nods from the canoe. They call him the Grouper Trooper."], ["sous", "The Trooper's been on the line 12 years. The Trooper knows the menu."]],
      fx: "silent", mid: "THE TICKET PRINTER WON'T STOP. THE TROOPER IS CALLING EXPO. EXPO GOES QUIET. NOBODY EXPLAINS ANYTHING.",
      win: [["sous", "Not bad. The Trooper respects you."], ["note", "The Grouper Trooper is not real. Drink some water. He salutes goodbye."], ["note", "Up on the mast, the seagull is staring at you. It hasn't blinked since Table 32."]] },
    { t: "service", name: "Day 6 · The Secret Shopper", boss: "The Seagull (Undercover)",
      intro: [["note", "The seagull that keeps stealing your bait lands on the boat. It's wearing a lanyard."], ["gull", "SKREEE. (Secret shopper. Corporate. Grading you since Table 32.)"], ["note", "It pulls out a tiny clipboard. Your score so far: 62."], ["vinny", "(on the radio) That's Corporate's bird. Even I don't mess with that bird."], ["you", "Good evening, welcome to Willie G's. My name is [name]. First time with us, or celebrating anything tonight?"], ["gull", "SKREE. (Go on.)"]],
      fx: "triple", mid: "THE SEAGULL SCRIBBLES. YOU HEAR 'AFFIRMATIONS.' THE WHOLE SHIFT IS NOW A TRAINING VIDEO. IT'S A GOOD ONE.",
      win: [["gull", "SKREEE! (100. Corporate is tough. Corporate is fair. Calling it in.)"], ["ryan", "(on the walkie) We just got a call from... a seagull? Anyway. You're on Sunday brunch."], ["george", "(on the radio) Fisherman. Come in. Table 32 asked for you. By name."]] },
    { t: "all", name: "Day 7 · Table 32 Again", boss: "THE CRITIC (a catfish in a monocle)",
      intro: [["note", "Day 7. George calls you in off the boat."], ["george", "You're un-demoted. One table. Table 32."], ["note", "Table 32. Black card. Four suits. The man in the pinstripes smiles."], ["vinny", "Evenin'. No rush on the check."], ["note", "Big Sal holds the check presenter like a brick."], ["note", "At Table 33, a catfish in a monocle opens a notebook."], ["george", "Every table. Every time. Prove it tonight and the boots go in your locker."]],
      fx: "crunch", mid: "VINNY ORDERS ANOTHER ROUND. THE CATFISH IS WRITING. DON'T LOOK AT THE CATFISH. YOU ARE LOOKING AT THE CATFISH.",
      win: [["note", "You greet the table. Drinks. Specials. Rung in before you bring it. The catfish nods. Your hand doesn't shake. Much."], ["you", "Before I drop this... are you a Landry's Select Club member?"], ["vinny", "...Kid. I been waitin' a WEEK for somebody to ask me that."], ["note", "He signs up. He tips 30%. Big Sal cries a little."], ["note", "The catfish closes his notebook. Five stars. The monocle falls out."], ["george", "Welcome back. Every table. Every time."], ["trey", "You smell like a bait shop. You're in section 4."], ["note", "Trey and George high-five. Two bald heads in one spotlight. You go blind. Worth it."], ["anthony", "Saved you a shift meal. It's fish. You caught it."], ["note", "YOU'RE A SERVER AGAIN. Vinny lets you keep the boat. You'll never skip LSC again."]] }
  ];
  const OPEN = { t: "all", floor: true, name: "Back on the Floor", boss: "A VIP with a black card", taunt: "THE VIP TAKES TABLE 32'S OLD SEAT. BLACK CARD ALREADY OUT.", intro: [["george", "Just checkin' in. You offerin' LSC at every table?"], ["you", "Every table, every time."]], win: [["george", "Good. Keep it up. Don't make it weird."]],
    // Floor wording: each cast is a table, each catch a ticket. Pre-shift is the one scene with no fishing in it.
    pre: [["george", "Pre-shift. Section 4 is yours. Tables seat fast, so smile faster."], ["trey", "Every ticket in on time. I have a stopwatch. And a backup stopwatch."], ["george", "Table 32's old seat is open. Somebody important is coming. Don't make it weird."]],
    lab: { hud: "TURN {n} TABLES TO CALL THE SHIFT DONE. TAP THE FLOOR TO TAKE A TABLE.", bite: "TABLE {t} IS SEATED! TAP!", boss: "THE VIP IS SEATED! TAP!", away: "TABLE WALKED. TAP TO TAKE THE NEXT.", win: "TICKET IN! ", bwin: "VIP HANDLED! ", check: "TABLE CHECK", next: "NEXT TABLE ▶", wait: "WAIT FOR THE NEXT TABLE", rail: "TABLES", railDone: "SERVICE ✓", tag: "TABLE {t} · SERVICE" } };
  // After the story: each endless shift gets its own little scene (same boss, so its quiz set stays).
  const SHIFTS = [
    { taunt: "IT'S 9:59. TWELVE PEOPLE JUST WALKED IN. THEY'RE 'NOT IN A HURRY.'",
      intro: [["trey", "Kitchen closes at ten. It's 9:58. Look at the door."], ["note", "The door opens. You count heads. You stop at twelve."]], fx: "timer", mid: "TABLE OF 12 WANTS SEPARATE CHECKS. AND THE SPECIALS. AGAIN. THE KITCHEN IS TIMING YOU.",
      win: [["trey", "Twelve checks, zero mistakes. I'd hug you, but you smell like gumbo."]] },
    { taunt: "FIRST VISIT. ORDERS 'THE USUAL.' STARES AT YOU.",
      intro: [["solomon", "Table 8 wants 'the usual.'"], ["you", "It's their first time here."], ["solomon", "Yep. Good luck."]], fx: "shuffle", mid: "TABLE 8 SAYS THE USUAL IS 'THE CRAB THING.' THERE ARE NINE CRAB THINGS. PICK ONE.",
      win: [["solomon", "You read their mind. Do mine. Am I giving you Friday off?"], ["you", "...No?"], ["solomon", "Correct."]] },
    { taunt: "VINNY'S BACK AT TABLE 32. HE 'FORGOT' IF HE'S IN LSC.",
      intro: [["ryan", "Uh. Table 32 asked for you. The guy in the pinstripes."], ["vinny", "Kid. Just checkin' you still ask. Every table."]], fx: "rush", mid: "BIG SAL CRACKS HIS KNUCKLES. FRIENDLY. MOSTLY. EVERY TIP FEELS LIKE A TIP-OFF.",
      win: [["vinny", "Still got it. The boat misses you."], ["ryan", "He tipped in shrimp. Is that... Sunday brunch money?"]] },
    { taunt: "THE CATFISH IS BACK. NEW MONOCLE. SAME NOTES.",
      intro: [["george", "The catfish with the monocle made a reservation. Under 'The Critic.'"], ["george", "Every table. Every time. Including fish."]], fx: "timer", mid: "THE CRITIC TAPS HIS MONOCLE AND ASKS ABOUT THE 'MINERALITY.' NOBODY KNOWS WHAT IS COMING.",
      win: [["george", "Five stars from a catfish. Framing that."], ["note", "Trey stands next to the frame and reads it out loud. Twice. For pre-shift."]] }
  ];
  // Miss 3 in a row in story mode = one of these. Restart the day.
  const DEATHS = [
    ["CINDER BLOCK SHOES", "Vinny says you'll 'sleep with the fishes.' Still cooler than Houston in August."],
    ["THE GALVESTON TOUR", "Big Sal offers a 'tour of Galveston Bay.' It's one-way. The seagulls are in on it."],
    ["SHARK BAIT", "They chum the water with your apron on. The Happy Hour Shark had happy hour."]
  ];
  // On the death screen one crew member reacts.
  const EULOGY = [["trey", "Didn't offer LSC. Rest in peace."], ["george", "Take 'em off the schedule. ...Actually, leave 'em on. They'll be back."], ["jay", "Pour one out for 'em. Not the Caymus."], ["anthony", "Tell 'em their ticket's still on the rail."], ["ryan", "Cool. Who's covering their Sunday?"], ["solomon", "I told 'em. Every. Single. Table."], ["sous", "...The Trooper's gonna miss 'em."]];
  // Crew surprises while you fish. fx: rush = double tips x3, tips = +$5, ask = +1 call to Solomon, steal = lose the cast.
  const CAMEOS = [
    ["A SEAGULL STOLE YOUR BAIT. IT'S FROM GALVESTON.", "steal"],
    ["TREY ON THE WALKIE: 'RING IT BEFORE YOU BRING IT!' (HE SAYS IT AGAIN. AND AGAIN.) DOUBLE TIPS x3", "rush"],
    ["BIG SAL SENDS A CANNOLI BY JET SKI. 'FROM VINNY. EAT IT SLOW.' +1 CALL", "ask"],
    ["THE SOMM IN YOUR EAR: 'NAME THE WINE LIKE YOU MEANT IT. GUESTS TIP ON CONFIDENCE.' +$5", "tips"],
    ["GEORGE ON THE WALKIE: 'PROUD OF YOU. DON'T MAKE IT WEIRD.' DOUBLE TIPS x3", "rush"],
    ["GEORGE RADIOS: 'EVERYBODY SMILE, I'M WALKING THE FLOOR WITH A CLIPBOARD.' THE FISH SIT UP STRAIGHT. +$5", "tips"],
    ["THE SUN HITS TREY'S HEAD ON THE DOCK. A PASSING SHIP THINKS IT'S A LIGHTHOUSE. DOUBLE TIPS x3", "rush"],
    ["TREY CLIPBOARD-CHECKS THE WALK-IN FROM THE BOAT. ALL 14 SHELVES ARE ALIGNED. HE'S SO PROUD. +1 CALL", "ask"],
    ["CHEF ANTHONY, FROM NOWHERE: 'HANDS! I NEED HANDS!' YOU DROP YOUR BAIT.", "steal"],
    ["A MESSAGE IN A BOTTLE FROM RYAN: 'CAN U PICK UP SUNDAY?' YOU SAY YES. +$5", "tips"],
    ["100% HUMIDITY. THE FISH ARE SWEATING TOO. +$5 FOR SUFFERING.", "tips"],
    ["A POTHOLE FROM THE 610 LOOP WASHED UP. YOUR BAIT FELL IN IT.", "steal"],
    ["A JET SKI ROLLS BY BLASTING SCREWED & CHOPPED. THE FISH SLOW DOWN. DOUBLE TIPS x3", "rush"],
    ["THE KATY FREEWAY IS 26 LANES AND STILL BACKED UP. YOU FEEL BETTER ABOUT YOUR DAY. +$5", "tips"],
    ["A BUC-EE'S BAG FLOATS BY. THERE'S A BRISKET SANDWICH IN IT. DOUBLE TIPS x3", "rush"],
    ["A HURRICANE FORMS, LOOKS AT HOUSTON, AND TURNS AROUND. RESPECT. +$5", "tips"],
    ["THE SOUS CHEF CANOES PAST: 'YOU GOOD?' HE LEAVES YOU SOLOMON'S NUMBER. +1 CALL", "ask"],
    ["A SALMON SWIMS UP AND ASKS WHICH WAY IS ALASKA. YOU POINT AT THE GALLERIA. +$5", "tips"],
    ["A TABLE OF 12 WALKS INTO THE GULF. NO RESERVATION. SOLOMON: 'WE'LL FIT THEM.' DOUBLE TIPS x3", "rush"],
    ["VINNY'S YACHT CRUISES BY. BIG SAL WAVES. IT'S NOT A FRIENDLY WAVE. +$5 HUSH MONEY", "tips"],
    ["BIG SAL LEANS OVER THE RAIL: 'MR. VINNY SAYS HI.' THE FISH SCATTER.", "steal"],
    ["A GOON IN A TRACKSUIT DROPS OFF A CANNOLI. 'FROM VINNY. NO HARD FEELINGS.' DOUBLE TIPS x3", "rush"]
  ];
  // What a night's halfway twist does to the rest of the shift.
  const TWIST_FX = { rush: "DOUBLE TIPS FOR 3 CASTS.", timer: "NEXT 3 QUESTIONS: 4 SECONDS LESS TO ANSWER.", shuffle: "REST OF THE NIGHT: ANY TOPIC.", vip: "VIP WATCHING: PERFECT REEL = +$5, NEXT 3 CASTS.", silent: "SILENT EXPO: NO WHY LINE FOR 3 CASTS. STUDY LIST STILL HAS IT.", triple: "TRIPLE TIPS FOR 2 CASTS.", crunch: "LAST CALL: 2 QUESTIONS, 6 SECONDS LESS, DOUBLE TIPS." };
 const TWIST_RUN = { rush: (r) => { r.rush = 3; }, timer: (r) => { r.hurry = 3; }, vip: (r) => { r.vip = 3; }, silent: (r) => { r.silent = 3; }, triple: (r) => { r.triple = 2; }, crunch: (r) => { r.hurry = 2; r.hurryMs = 6000; r.rush = 2; } };
  // 1 in 20 casts: a secret cameo.
  const SECRETS = [
    ["SECRET: THE GROUPER TROOPER SALUTES FROM A CANOE. HE'S DOING GREAT. +$5", "tips"],
    ["SECRET: THE TICKET PRINTER IS SILENT. FOR ONE BEAUTIFUL SECOND. +$5", "tips"],
    ["SECRET: A 4-TOP LEAVES ON TIME. NOBODY WILL BELIEVE YOU. +1 CALL", "ask"],
    ["SECRET: IT'S 72 AND DRY IN HOUSTON. THE FISH THINK IT'S A TRAP. DOUBLE TIPS x3", "rush"],
    ["SECRET: VINNY'S YACHT DROPS AN LSC CARD WITH YOUR NAME ON IT. DOUBLE TIPS x3", "rush"],
    ["SECRET: GEORGE AND TREY STAND BACK TO BACK ON THE DOCK. THE SUN BLINKS FIRST. +$5", "tips"]
  ];
  // Crew cameos that unlock as the fish log fills (number of kinds caught).
  const UNLOCKS = [
    { at: 3, c: ["SOLOMON ON THE WALKIE: 'THREE KINDS OF FISH? I'M TELLING CORPORATE. GOOD NEWS.' +1 CALL", "ask"] },
    { at: 6, c: ["CHEF ANTHONY TASTES SIX KINDS WITH ONE SPOON, THEN HANDS IT TO YOU. 'YOU WANT A STATION?' DOUBLE TIPS x3", "rush"] },
    { at: 9, c: ["THE SOMM: 'NINE KINDS OF FISH. I'VE GOT A WINE FOR EVERY ONE.' +$5", "tips"] },
    { at: 12, c: ["RYAN TAKES YOU OFF SUNDAY BRUNCH. ...JUST KIDDING. THE SCHEDULE JUST UPDATED ITSELF. +$5", "tips"] },
    { at: 14, c: ["ALL 14 FISH. GEORGE AND TREY SALUTE FROM THE DOCK. THE SALUTE IS VISIBLE FROM GALVESTON. DOUBLE TIPS x3", "rush"] }
  ];
  const kinds = () => Object.keys(st.caught).filter((k) => k !== "boss").length;
  // Back on the Floor: a different special each day you play.
  const SPECIALS = [
    { name: "Wine Wednesday", t: "wine", line: "TONIGHT: Wine Wednesday. The somm opened the good bottles. Expect wine." },
    { name: "Menu Monday", t: "menu", line: "TONIGHT: Menu Monday. Chef changed one thing on the menu. He won't say what." },
    { name: "Brunch Panic", t: "service", line: "TONIGHT: Sunday brunch. Ryan scheduled you. Of course Ryan scheduled you." },
    { name: "Allergy Friday", t: "scenario", line: "TONIGHT: Friday. Every table has an allergy, a birthday or both. Solomon is stretching." },
    { name: "Rodeo Week", t: "all", line: "TONIGHT: Rodeo week. Everybody's in boots. For once, so are you." }
  ];
  // Crew cards: clear story day N to unlock.
  const CREW = [
    { day: 1, who: "trey", move: "The Shine", line: "Knows you skipped Select Club before you do. Walks the floor with a clipboard and a squint. Has never once said 'quick' about a pre-shift." },
    { day: 2, who: "anthony", move: "Ticket Storm", line: "Reads a ticket from across the line. And your mind. Tastes everything with one spoon. Hands it to you when he's done." },
    { day: 3, who: "jay", move: "The Swirl", line: "Can pair a wine with anything. Always has the right bottle." },
    { day: 4, who: "solomon", move: "Section Saver", line: "Has handled every table you're scared of. Twice." },
    { day: 5, who: "sous", move: "Knife & Fire", line: "Knife skills, a canoe, and a pet grouper called the Trooper (allegedly)." },
    { day: 6, who: "ryan", move: "The Schedule", line: "You're on Sunday brunch. You were always on Sunday brunch." },
    { day: 7, who: "vinny", move: "Story Complete", line: "Signed up for LSC. Tipped 30%. Let you keep the boat. You're a server again." },
    { day: 7, who: "george", move: "The Glare", line: "The GM. Brightest head in the Gulf. Visible from space. Signs off every pre-shift with 'Don't make it weird.'" }
  ];
  const FACE = { george: ["👔", "#ffcf4a"], trey: ["📋", "#9df0ff"], solomon: ["📞", "#7dffb0"], ryan: ["📅", "#c9a7ff"], jay: ["🍷", "#ff8fa8"], vinny: ["🕴️", "#ff6f6f"], anthony: ["👨‍🍳", "#ffffff"], sous: ["🔪", "#ffb37a"], chief: ["🥥", "#d9b07a"], willie: ["🐋", "#6fd3ff"], gull: ["🐦", "#e6f2f8"], you: ["🎣", "#ffcf4a"] };
  const CARD_R = { trey: 1, anthony: 1, jay: 2, solomon: 2, sous: 3, ryan: 3, vinny: 4, george: 4 }; // card frame color = a rarity color, rising with the story day
  const TAUNT = ["THE TRASH PANDA SHOWED UP IN A TUX. WANTS TABLE 32, A VIEW AND NO QUESTIONS.", "BIG BERTHA HAS AN LSC CARD. NOBODY ASKED HER EITHER.", "5:59. ONE MINUTE LEFT. THE HAPPY HOUR SHARK SMELLS A DISCOUNT.", "THE SPLIT-CHECK SWORDFISH WANTS SEVEN CHECKS. AND THE CAPTAIN.", "THE GROUPER TROOPER SALUTES. THEN THE TICKET. THEN YOU. IN THAT ORDER.", "THE SEAGULL CLICKS ITS PEN. VINNY'S LISTENING ON THE RADIO.", "THE CRITIC LOWERS HIS MONOCLE. VINNY STOPS CHEWING."];
  // Gear keeps forever (ids kept so old saves carry over). Bait and favors pack into your next day, then they're used up.
  const SHOP = [
    { id: "rod",    name: "Non-Slip Shoes",    say: "Stop sliding around the dock like it's the dish pit. +3 sec to answer.", base: 40, max: 3 },
    { id: "bell",   name: "Gold Crumber",      say: "The fanciest thing you own. Fish stay on the hook longer.", base: 30, max: 3 },
    { id: "lure",   name: "Fat Server Book",   say: "Thicker than the wine list. Looks like money, attracts money. +20% tips.", base: 60, max: 3 },
    { id: "rico",   name: "Solomon's Hotline", say: "+1 call to Solomon a day. He kills 2 wrong answers, then asks if you can pick up Friday.", base: 50, max: 3 },
    { id: "cooler", name: "Bus Tub Cooler",    say: "Smells like ranch and regret. Holds more fish. +2 casts a day.", base: 80, max: 2 }
  ];
  const BAIT = [
    { id: "shrimp",   name: "Gulf Shrimp",        say: "Fresh off a Kemah dock. Fish go nuts. Double tips on your first 3 catches.", price: 20 },
    { id: "meal",     name: "Shift Meal",         say: "Chef Anthony's leftovers. Eaten standing up, like a pro. +4 sec on every question.", price: 25 },
    { id: "mocktail", name: "Shirley Temple", say: "The somm slides Solomon an extra call for you. Zero proof, full effort.", price: 15 },
    { id: "protect",  name: "Vinny's Protection", say: "Miss 3 in a row and Big Sal 'takes care of it.' Once. Don't ask how.", price: 45 }
  ];
  const cost = (it, lv) => it.base * (lv + 1) * (lv + 1);
  // One item is 30% off each day, and it changes every day you play.
  const dealId = (days) => [...SHOP, ...BAIT][days % (SHOP.length + BAIT.length)].id;
  const price = (base, id, days) => (id === dealId(days) ? Math.round(base * 0.7) : base);
  const WIN_LINES = ["Landed. Vinny checks the fish for a wire.", "Cleaner than a Galleria parking spot on a Tuesday.", "Cleaner than the expo window after Trey wipes it with his sleeve.", "Smooth like a 2 AM Whataburger order. Taquito, extra salsa, no regrets.", "The somm just put that fish on the reserve list.", "Trey wrote your name on the good board.", "That fish said 'my pleasure' back.", "Clean catch. George nodded once and said 'Don't make it weird.' That's love.", "That fish just joined Select Club.", "Rang it in before you brought it. Expo called 'Heard!' and meant it.", "Chef Anthony almost smiled. He tasted it with the spoon instead.", "That fish tipped 20% on the pre-tax total. Respect.", ["Landed in one pull. Even Solomon had no notes. (He's still looking.)", 1], "Table 32 would call that 'respectful.' Big Sal nods like a bouncer.", "Trey checked his stopwatch. Then the backup stopwatch. Both said 'nice.'", "George nodded. The glare off his head nodded with him.", "Chef Anthony pointed at the ticket, then at you. That's a standing ovation.", ["Solomon high-fived you with his calm face. It's the only one he has.",1], "Vinny whispered 'Respect' into a cannoli.", "Big Sal slid you a tip in a cannoli box. Don't ask. Don't count it.", "Smoother than a 6 PM pour on a Saturday at the oyster bar.", "That fish ordered the five-star. Skipped the reviews.", "Houston humidity couldn't touch that answer. Neither could Trey.", "Clean as the expo window after Trey wipes it. Again. With his sleeve.", "Landed so clean the Galveston ferry honked.", "Like a Buc-ee's brisket sandwich: simple, perfect, worth the trip.", ["The Sous Chef ran a knife under that fish and nodded. Highest praise.",4], ["Ryan texted: 'Great catch. You're off Sunday.' Then: 'Kidding.'",5], "Corporate would call that 'consistent.' Landry's loves consistent.", "Trey held the clipboard up to grade it. The sun off his head did the rest."];
  const WIN_BY = {"wine":["Perfect pour. Trey stopped squinting for one full second. Historic.","The somm swirled that answer, sniffed it, nodded. Reserve list.","Nailed the wine. The whole bar went 'ooh' in a very quiet voice.","Pairs like a 6 PM Cab and a ribeye. George approves."],"menu":["Chef Anthony tasted that answer with the spoon. Approved.","You knew the dish cold. The ticket printer gave you a little hum.","That menu answer is on the pass, hot. No notes from expo.","Menu knowledge like that gets you a tasting at Chef's station."],"service":["Steps in order. Vinny stirred his drink clockwise. That's respect.","Greeted, drinks, specials, rung in. Trey wept into his stopwatch.","Textbook service. Solomon wrote it down. Solomon never writes it down.","That's how you run a section. Even the seagull stood up straight."],"scenario":["Table 12 signed the allergy card. First time in the history of Table 12.","Handled it like Solomon would. Calm face and everything.","Tough table, clean save. George just wrote 'don't make it weird' on your review.","Split check, birthday and allergy. You're basically a diplomat."]};
  const MISS_LINES = ["That answer took longer than Trey's 'quick' pre-shift. Three bullet points. Eleven minutes.", "Wrong. Like wearing a jacket in Houston in October.", "You flooded. Like Allen Parkway after a light drizzle. Everybody just sat there.", ["You just said 'the potatoes.' The Sous Chef heard it from the canoe.", 4], "The fish said 'bless your heart.' In the voice. You know the voice.", "Chef Anthony read your answer to the line. The line said 'oof' together.", "The seagull saw that. It wrote it on a tiny clipboard.", "So wrong the ticket printer jammed out of respect.", "You said 'no problem.' Somewhere, Trey felt it.", "Trey wrote that down on the clipboard. Underlined it. Twice.", "George read your answer off the clipboard. His eyebrow did the 'don't make it weird' thing.", ["The fish asked for a manager. Solomon's on his way, wearing his calm face.", 1], "That's going in pre-shift. With your name. Spelled wrong.", "You guessed. The fish could tell. The 4-top on 22 could tell.", ["Even the Grouper Trooper knew that one.", 4], "Wrong. Like pitching Select Club to a guest who's been a member since 2015.", "Trey held the clipboard up to read that miss. The glare off his head blinded a ship.", "George tapped his watch. Your answer arrived yesterday.", ["Solomon sighed so hard the walkie crackled. 'Okay. Okay. Okay.'",1], ["Ryan just put you on Sunday brunch. He says it's unrelated. It's related.",5], "Chef Anthony pointed at the ticket, then at you, then at the ticket. No words.", ["The Sous Chef whispered 'oof' in two languages. Vinny heard both.",4], "Big Sal cracked a knuckle. Not a threat. Just a knuckle. Probably.", "Vinny: 'Kid, I seen better aim at the bottom of a Galveston pier.'", "Wrong, like saying 'we're slammed' at 4 PM on a Tuesday.", "That miss is going on the pre-shift whiteboard. In red. Underlined by Trey.", "Somewhere on Post Oak, a Maserati honked. It was a pity honk.", "You answered like a 4-top that's 'not in a hurry' at 9:58 PM.", "The Gulf went quiet. Even the shrimp boats stopped to say 'oh no.'", "A pelican landed, read your answer, and left. Respectfully.", "I-59 at 5 PM moves faster than that answer.", "The cannoli fell off the dock. That's a Vinny problem now. So are you.", "George stared at that answer like a ticket with no table number.", "Corporate called. Landry's wants a word. A gentle word. They're fair."];
  const MISS_BY = {"wine":["Wrong wine. The somm lowered the bottle slowly. Nobody spoke.","You said 'red or white' like it was a trick question. George heard it.","Wrong glass, wrong vintage, right confidence. Solomon gave a pity thumbs-up.","Trey wrote 'wine' on the clipboard. Then circled it. Then squinted."],"menu":["That's not in the dish. Chef Anthony checked. Twice. With the spoon.","You called King Crab Fried Rice a 'side.' King Crab heard that.","The ticket said one dish. Your answer ordered a different one.",["The Sous Chef read your menu answer and put the knife down. Slowly.",4]],"service":["Steps of service, out of order. Vinny rearranged his bar stool in protest.","You forgot to ring it in. Trey's eye twitched. Then the other one.","Not how you greet a table. Even the seagull knows hello.","Skipped Select Club on that one. Somewhere, Vinny felt a draft."],"scenario":["Table 12 got a fourth guest and your wrong answer. Solomon's on it.","That table needed a manager. Solomon's coming. Calm face engaged.","An allergy, a birthday and a bad answer. George looked at the ceiling.","That table needed an 'I'll check with the kitchen.' You gave a shrug."]};
  // A line is a string, or [string, minNight]: gated lines only show once that story day has started (night is 0-based; past the story = all lines).
  const lineFor = (pool, by, t) => pickOne(playable(by[t] && Math.random() < 0.45 ? by[t] : pool, st.night));
  const playable = (a, night) => a.filter((l) => typeof l === "string" || night >= l[1]).map((l) => (typeof l === "string" ? l : l[0]));
  // Dock rank: restaurant-flavored, climbs with days cleared (12 pts each) + fish landed.
  const RANKS = [[0, "New on the dock"], [6, "Bait Runner"], [16, "Dockhand with a Sharpie Name Tag"], [32, "Select Club Closer"], [55, "Vinny's Favorite Fisherman"], [90, "Captain of the S.S. Select Club"], [140, "Table 32 Legend"]];
  const rankFor = (days, fish) => { const sc = days * 12 + fish; let r = RANKS[0][1]; for (const [at, n] of RANKS) if (sc >= at) r = n; return r; };
  // Save code: the whole save as text he can text to himself and load on any phone (iPhones wipe a site's saved data after ~7 days unused).
  const saveCode = (o) => { let b = ""; for (const x of new TextEncoder().encode(JSON.stringify(o))) b += String.fromCharCode(x); return "GOODFILLETS-SAVE:" + btoa(b); };
  const readCode = (t) => { try { const m = String(t).replace(/\s+/g, "").match(/^GOODFILLETS-SAVE:([A-Za-z0-9+/=]+)$/); if (!m) return null;
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0))));
    return o && typeof o === "object" && !Array.isArray(o) && typeof o.night === "number" && o.c && typeof o.c === "object" ? o : null; } catch (e) { return null; } };
  if (typeof module !== "undefined") { module.exports = { PHOTOS, SHEET_FISH, saveCode, readCode, bossTaste, reelJudge, OPEN, playable, MISS_LINES, WIN_LINES, MISS_BY, WIN_BY, TWIST_FX, SHIFTS, RARITY, FISH, rollFish, RODS, REELS, buildCards, pick, grade, mastery, TOPICS, GAPS, NIGHTS, SHOP, BAIT, dealId, price, cost, DEATHS, CAST, EULOGY, CAMEOS, CREW, FACE, CARD_R, TAUNT, NO_PHOTO, noteMiss, studyList, SECRETS, UNLOCKS, SPECIALS, payout, regionClash, LVL_PULL, rankFor, RANKS, reelResult, REEL_FX, GOAL, dayKey, prevDay, bumpStreak, streakNow, goalNow }; return; }

  // ================= the game (browser only) =================
  const KEY = "wg-fish-v1";
  const st = Object.assign({ cast: 0, c: {}, tips: 0, cash: 0, best: 0, bestCombo: 0, caught: {}, sound: true, music: true, night: 0, up: {} }, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const lv = (id) => st.up[id] || 0;
  const IMG = (n) => { const im = new Image(); im.src = `img/${n}.webp`; return im; };
  const FISHIMG = {}; for (const f of FISH) FISHIMG[f.id] = IMG("fish-" + f.id);
  // One painted boss per story day (open shifts rotate through them).
  const BOSSART = [1, 2, 3, 4, 5, 6, 7].map((i) => IMG("boss-" + i)), VIPART = IMG("boss-8");
  const bossArt = () => { const d = NIGHTS.indexOf(run.n); return d < 0 && run.n.name.startsWith(OPEN.name) ? VIPART : BOSSART[d >= 0 ? d : (st.days || 0) % BOSSART.length]; };
  // Boss warning splash: full-screen art, warning tape, the name slams in. Tap (or wait) to fight.
  function bossIntro(then) {
    const el = $("boss"), d = NIGHTS.indexOf(run.n), tape = "⚠ BOSS FIGHT ⚠ ".repeat(8);
    el.innerHTML = `<div class="art" style="background-image:url(${bossArt().src})"></div><div class="tape t1"><span>${tape}</span></div><div class="tape t2"><span>${tape}</span></div>
      <div class="txt"><small>LAST CAST OF THE DAY</small><b${run.n.boss.length > 28 ? ' style="font-size:26px"' : run.n.boss.length > 20 ? ' style="font-size:32px"' : ""}>${run.n.boss}</b><p>${run.n.taunt || TAUNT[d] || "SOMETHING HUGE IS CIRCLING..."}</p><em>TAP TO FIGHT</em></div>`;
    el.className = "on"; sfx.boss(); sfx.knuckle(); tone(48, 1.4, "sawtooth", 0.09, 0.5); if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 240]);
    let gone = false; const go = () => { if (gone) return; gone = true; clearTimeout(w); el.onclick = null; el.className = "out"; setTimeout(() => { el.className = ""; then(); }, 320); };
    const w = setTimeout(go, 4500); setTimeout(() => { if (!gone) el.onclick = go; }, 600);
  }
  const BOSSIMG = { menu: IMG("fish-marlin"), wine: IMG("fish-marlin"), service: IMG("fish-shark"), scenario: IMG("fish-shark"), all: IMG("fish-shark") };
  const REELIMG = REELS.map((_, i) => IMG("reel-" + i));
  const ready = (im) => im && im.complete && im.naturalWidth;
  const need = () => 10; // Maxwell 2026-12-04: 10 fish to clear a day
  const cards = buildCards(window.STUDY_DECKS, window.FISH_EXTRA, window.FISH_WINES, Math.random, window.MENU_DATA);
  const $ = (id) => document.getElementById(id);
  const cv = $("sea"), g = cv.getContext("2d");
  let PW = 390, PH = 844, water, dockY, zone = { x0: 0, x1: 390, y0: 0, y1: 0 };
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
    coin: () => { tone(988, 0.05); tone(1319, 0.15, "triangle", 0.06, 0, 0.05); },
    cash: () => clip("register", 0.55, sfx.coin), splash: () => clip("splash", 0.7, sfx.plop),
    bell: () => clip("bell", 0.5, sfx.win), gull: () => clip("gull", 0.6, sfx.lose),
    coins: () => clip("coins", 0.5, sfx.coin), punch: () => clip("punch", 0.8), knuckle: () => clip("knuckle", 0.8),
    // Mob stingers made in code: a getaway car (tire screech, door slam) and a cartoon tommy-gun burst.
    screech: () => { tone(1500, 0.7, "sawtooth", 0.025, 0.75); tone(1530, 0.7, "square", 0.015, 0.72); noise(0.7, 0.05, 0, 3000); noise(0.12, 0.5, 0.85, 400); tone(65, 0.25, "sine", 0.35, 0.5, 0.85); },
    tommy: () => { for (let i = 0; i < 12; i++) { noise(0.05, 0.35, i * 0.075, 1800); tone(110, 0.05, "square", 0.08, 0.5, i * 0.075); } }
  };
  function noise(dur, vol, delay = 0, freq = 1000) {
    if (!st.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const n = ac.currentTime + delay, b = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = freq;
      v.gain.setValueAtTime(vol, n); v.gain.exponentialRampToValueAtTime(0.001, n + dur); s.connect(f).connect(v).connect(ac.destination); s.start(n);
    } catch (e) { /* no audio */ }
  }
  // Recorded clips in snd/ (credits on the title screen). Decoded once on the first tap; the beep above plays until a clip is ready.
  const CLIPS = {};
  function clip(name, vol, fallback) {
    if (!st.sound) return; const b = CLIPS[name];
    if (!b || !ac) return fallback && fallback();
    try { const s = ac.createBufferSource(), v = ac.createGain(); v.gain.value = vol; s.buffer = b; s.connect(v).connect(ac.destination); s.start(); } catch (e) { /* no audio */ }
  }
  // Music: one looping track at a time, faded through a gain node (iOS ignores audio.volume). Its own switch so the floor can mute music and keep the bite sounds.
  const MUS = new Audio(); MUS.loop = true; MUS.preload = "none"; let musG = null, musOn = "";
  function warm() { // first tap: browsers only allow audio after one
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      if (!musG) { musG = ac.createGain(); musG.gain.value = 0; ac.createMediaElementSource(MUS).connect(musG).connect(ac.destination); }
      for (const n of ["splash", "register", "bell", "gull", "coins", "punch", "knuckle"]) if (!(n in CLIPS)) { CLIPS[n] = null; fetch(`snd/sfx-${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => ac.decodeAudioData(a)).then((d) => (CLIPS[n] = d)).catch(() => {}); }
    } catch (e) { /* no audio: game still works */ }
    if (gf.on && !gf.live) gfLoud();
  }
  // Each place has its own song: story scenes, the boss, the floor, the boat days, the pier.
  const musWant = () => !st.sound || !st.music || gf.live ? "" : document.body.classList.contains("cine") ? "story" : mode !== "home" && run && run.n ? (isBoss() ? "boss" : run.n.floor ? "lounge" : bgKey() === "boat" ? "boat" : "tarantella") : "tarantella";
  // The Godfather theme plays from the title screen through the story until you reach the dock: André Rieu's official video (the label blocks its own
  // uploads off YouTube) in a hidden YouTube player (Maxwell 2026-12-04: no button, no card). Starts muted (phones allow that), unmutes on the first tap; the game's song steps aside while it plays.
  const GF_SRC = "https://www.youtube-nocookie.com/embed/qSxxQcVd2MU?start=5&autoplay=1&mute=1&loop=1&playlist=qSxxQcVd2MU&playsinline=1&rel=0&enablejsapi=1";
  const gf = { on: false, live: false, state: -1, muted: true };
  const gfSay = (func, args = []) => { const f = $("gfp"); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*"); };
  const gfLoud = () => { gfSay("unMute"); gfSay("setVolume", [80]); gfSay("playVideo"); };
  addEventListener("message", (e) => {
    if (!/youtube/.test(e.origin)) return; let d; try { d = JSON.parse(e.data); } catch (x) { return; }
    const i = d && d.info; if (!i || typeof i !== "object") return;
    if (i.playerState !== undefined) gf.state = i.playerState; if (i.muted !== undefined) gf.muted = i.muted;
    gf.live = gf.on && gf.state === 1 && !gf.muted;
    if (gf.state === 1 && !gf.on) gfSay("pauseVideo"); else if (gf.state === 1 && gf.muted && ac) gfLoud(); // after any tap, no second tap needed
  });
  function gfMount() {
    if ($("gfp")) return; const f = document.createElement("iframe");
    Object.assign(f, { id: "gfp", src: GF_SRC, title: "The Godfather theme, André Rieu (official video)", allow: "autoplay; encrypted-media", tabIndex: -1 }); f.setAttribute("aria-hidden", "true");
    f.addEventListener("load", () => f.contentWindow.postMessage(JSON.stringify({ event: "listening", id: "gf" }), "*")); document.body.append(f);
  }
  function music() {
    const gfWant = !!(st.sound && st.music) && (mode === "home" || document.body.classList.contains("cine"));
    if (gfWant !== gf.on) { gf.on = gfWant; if (gfWant) { gfMount(); if (ac) gfLoud(); } else { gfSay("pauseVideo"); gf.live = false; } }
    const want = musWant(); if (!musG || want === musOn) return; musOn = want; document.body.dataset.mus = want || "none"; const t = ac.currentTime;
    musG.gain.cancelScheduledValues(t); musG.gain.setValueAtTime(musG.gain.value, t); musG.gain.linearRampToValueAtTime(0, t + 0.6);
    setTimeout(() => { if (musOn !== want) return; if (!want) return MUS.pause();
      MUS.src = `snd/mus-${want}.mp3`; MUS.play().catch(() => {}); const n = ac.currentTime; musG.gain.setValueAtTime(0, n); musG.gain.linearRampToValueAtTime(0.32, n + 1.2); }, 620);
  }

  // Days 1-2 the pier out back, Day 3 happy hour, Day 4-6 the boat, Day 7 Table 32.
  // One backdrop per story day. ZONES = the water (window glass, sea) where the bobber may land, as fractions of the 768x1344 painting: [left, top, right, bottom].
  const BGS = { bar: IMG("bg-oysterbar"), happy: IMG("bg-happyhour"), boat: IMG("bg-boat"), table: IMG("bg-table32"), floor: IMG("bg-floor") };
  const ZONES = { bar: [0, 0.3, 1, 0.77], happy: [0.08, 0.44, 0.98, 0.56], boat: [0, 0.36, 1, 0.77], table: [0.05, 0.43, 0.97, 0.52], floor: [0, 0.36, 1, 0.77] };
  const bgKey = () => onFloor() ? "floor" : st.night >= NIGHTS.length ? "bar" : ["bar", "bar", "happy", "boat", "boat", "boat", "table"][st.night];
  const onFloor = () => mode !== "home" && run && run.n && run.n.floor;
  let dpr = 1, art = { ox: 0, oy: 0, w: 0, h: 0 };
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2.5); PW = innerWidth; PH = innerHeight;
    cv.width = Math.round(PW * dpr); cv.height = Math.round(PH * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // painting is 768x1344: cover the screen, keep the dock on the bottom edge
    const s = Math.max(PW / 768, PH / 1344); art = { w: 768 * s, h: 1344 * s, ox: (PW - 768 * s) / 2, oy: PH - 1344 * s };
    dockY = art.oy + art.h * 0.77; setZone();
  }
  function setZone() { const z = ZONES[bgKey()]; zone = { x0: art.ox + art.w * z[0], y0: art.oy + art.h * z[1], x1: art.ox + art.w * z[2], y1: art.oy + art.h * z[3] }; zone.x0 = Math.max(zone.x0, 0); zone.x1 = Math.min(zone.x1, PW); water = zone.y0; }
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
    const N = 28; // tapered blank: thick at the butt, thin at the tip; a dark outline pass first keeps it cartoon-clean
    g.strokeStyle = "rgba(48,26,14,.9)";
    for (let i = 0; i < N; i++) { const [x0, y0] = at(i / N), [x1, y1] = at((i + 1) / N); g.lineWidth = 21 - (i / N) * 15; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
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
    if (ready(im)) { const w = 88, h = (w * im.naturalHeight) / im.naturalWidth; g.drawImage(im, -w / 2 + 6, -4, w, h); }
    else { g.fillStyle = "#8a8f99"; g.beginPath(); g.arc(14, 18, 14, 0, 7); g.fill(); }
    g.restore();
    if (!bob) { g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1; g.beginPath(); g.moveTo(tipX, tipY); g.lineTo(tipX + Math.sin(T * 2) * 3, tipY + 34); g.stroke(); g.fillStyle = "#e63946"; g.beginPath(); g.arc(tipX + Math.sin(T * 2) * 3, tipY + 38, 4, 0, 7); g.fill(); }
    return { tipX, tipY };
  }
  // Back on the Floor: no rod, line or fish. The "cast" is a ticket slip that slides onto the table; it flutters while the guest waits.
  function ticket(now, T) {
    if (!bob) return;
    const k = Math.min((now - bob.at) / 450, 1), e = 1 - (1 - k) * (1 - k), w = Math.min(190, PW * 0.5), h = 78, bite = bob.state === "bite";
    const x = PW * 0.5, y = dockY - PH * 0.2 + (1 - e) * -PH * 0.35 + (bite ? Math.sin(T * 34) * 2 : Math.sin(T * 2) * 1.5);
    if (k === 1 && !bob.landed) { bob.landed = true; sfx.splash(); }
    g.save(); g.translate(x, y); g.rotate((1 - e) * 0.5 - 0.04 + (bite ? Math.sin(T * 30) * 0.03 : 0)); g.globalAlpha = Math.min(1, k * 2);
    g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = "#fbf5e3"; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = "transparent";
    g.fillStyle = bite ? "#e63946" : "#b9a77a"; g.fillRect(-w / 2, -h / 2, w, 14);
    g.fillStyle = "#3a1d00"; g.font = "700 13px Fredoka, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText("TABLE " + (41 + run.i), 0, -h / 2 + 7);
    g.strokeStyle = "rgba(60,40,10,.35)"; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-w / 2 + 14, -h / 2 + 28 + i * 14); g.lineTo(w / 2 - 14 - (i === 2 ? 40 : 0), -h / 2 + 28 + i * 14); g.stroke(); }
    if (bite) { g.fillStyle = "#e63946"; g.font = "700 30px Fredoka, sans-serif"; g.fillText("!", w / 2 - 14, -h / 2 + 30); }
    g.restore();
  }
  // Weather per story day: Day 4 (first night on the boat, the leaking one) storms; Day 7 glows sunset gold.
  const drops = [], motes = []; let flash = 0, nextBolt = 0;
  function weather(dt, now) {
    const d = mode === "home" ? -1 : st.night;
    if (d === 3) {
      const sk = g.createLinearGradient(0, 0, 0, PH); sk.addColorStop(0, "rgba(14,18,34,.78)"); sk.addColorStop(0.35, "rgba(20,30,52,.55)"); sk.addColorStop(1, "rgba(6,14,30,.42)"); g.fillStyle = sk; g.fillRect(0, 0, PW, PH);
      while (drops.length < 90) drops.push({ x: rnd(-40, PW + 40), y: rnd(-PH, 0), v: rnd(700, 1000) });
      g.strokeStyle = "rgba(200,225,255,.45)"; g.lineWidth = 1.2; g.beginPath();
      for (const r of drops) { r.y += r.v * dt; r.x -= r.v * 0.25 * dt; if (r.y > PH) { r.y = rnd(-80, 0); r.x = rnd(0, PW + 60); } g.moveTo(r.x, r.y); g.lineTo(r.x + 5, r.y - 20); }
      g.stroke();
      if (now > nextBolt) { flash = 1; nextBolt = now + rnd(5000, 11000); tone(45, 1.6, "sawtooth", 0.05, 0.6, 0.25); }
      if (flash > 0) { g.fillStyle = `rgba(235,240,255,${flash * 0.55})`; g.fillRect(0, 0, PW, PH); flash = Math.max(0, flash - dt * 2.8); }
    } else if (d === 6) {
      const gr = g.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, "rgba(255,150,50,.36)"); gr.addColorStop(0.5, "rgba(255,200,90,.12)"); gr.addColorStop(1, "rgba(120,40,10,.18)");
      g.fillStyle = gr; g.fillRect(0, 0, PW, PH);
      const sun = g.createRadialGradient(PW * 0.5, water, 0, PW * 0.5, water, PW * 0.75); sun.addColorStop(0, "rgba(255,210,110,.55)"); sun.addColorStop(0.4, "rgba(255,170,70,.18)"); sun.addColorStop(1, "rgba(255,150,50,0)"); g.fillStyle = sun; g.fillRect(0, 0, PW, PH);
      while (motes.length < 26) motes.push({ x: rnd(0, PW), y: rnd(0, PH), v: rnd(8, 22), p: rnd(0, 6) });
      for (const m of motes) { m.y -= m.v * dt; if (m.y < -10) { m.y = PH + 10; m.x = rnd(0, PW); } const a = 0.35 + 0.35 * Math.sin(now / 600 + m.p); g.fillStyle = `rgba(255,225,140,${a})`; g.beginPath(); g.arc(m.x + Math.sin(now / 900 + m.p) * 8, m.y, 2.2, 0, 7); g.fill(); }
    }
  }
  function frame(now) {
    music();
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now; const T = now / 1000; setZone(); const depth = zone.y1 - zone.y0;
    const fl = onFloor(), bg = BGS[bgKey()]; if (bg.complete && bg.naturalWidth) g.drawImage(bg, art.ox, art.oy, art.w, art.h);
    else { const gr = g.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, "#f7a76c"); gr.addColorStop(0.36, "#ffd59a"); gr.addColorStop(0.37, "#2bb5c0"); gr.addColorStop(1, "#0d5f7a"); g.fillStyle = gr; g.fillRect(0, 0, PW, PH); }
    // each story day gets its own light
    const tint = TINTS[Math.min(st.night, TINTS.length - 1)]; if (tint) { g.fillStyle = tint; g.fillRect(0, 0, PW, PH); }
    weather(dt, now);
    // sun glints dancing on the water
    for (let i = 0; i < (fl ? 0 : 14); i++) {
      const a = Math.max(0, Math.sin(T * 2.2 + i * 1.7)); if (a < 0.4) continue;
      const x = zone.x0 + (zone.x1 - zone.x0) * (0.62 + Math.sin(i * 12.9) * 0.3), y = water + ((i * 0.137) % 1) * depth * 0.8;
      g.fillStyle = `rgba(255,248,220,${(a - 0.4) * 1.4})`; g.fillRect(x - 3 * a, y, 6 * a, 1.4); g.fillRect(x - 0.7, y - 2 * a, 1.4, 4 * a);
    }
    if (!fl && swimmers.length < 7 && Math.random() < 0.035) {
      const k = rollFish(lv("pole")).id, dir = Math.random() < 0.5 ? 1 : -1;
      swimmers.push({ k, dir, x: dir > 0 ? zone.x0 - 30 : zone.x1 + 30, y: rnd(water + depth * 0.12, zone.y1 - 14), v: rnd(22, 60), jump: Math.random() < 0.18 ? rnd(PW * 0.15, PW * 0.85) : -1 });
    }
    g.save(); g.beginPath(); const up = zone.x0 > 5 ? 0 : 80; g.rect(zone.x0, zone.y0 - up, zone.x1 - zone.x0, zone.y1 - zone.y0 + up); g.clip(); // fish live in the water, never on the counter
    for (let i = swimmers.length - 1; i >= 0; i--) {
      const f = swimmers[i]; f.x += f.dir * f.v * dt;
      if (f.x < zone.x0 - 40 || f.x > zone.x1 + 40) { swimmers.splice(i, 1); continue; }
      const near = (f.y - water) / depth, s = (0.55 + near * 1.1) * Math.min(1, 0.45 + depth / (PH * 0.5)); let y = f.y + Math.sin(T * 3 + i) * 2;
      const j = f.jump > 0 ? (f.x - f.jump) * f.dir : 99;
      if (j > -30 && j < 30) {
        const up = Math.sin(((j + 30) / 60) * Math.PI); y = f.y - up * 70 * s;
        if (!f.sp && j > -2) { f.sp = 1; splash.push({ x: f.x, y: f.y, t: T, s }); }
        g.save(); g.translate(f.x, y); g.rotate(-Math.cos(((j + 30) / 60) * Math.PI) * 0.7 * f.dir); const im = FISHIMG[f.k];
        if (ready(im)) { const w = 70 * s; g.scale(f.dir, 1); g.drawImage(im, -w / 2, -w * im.naturalHeight / im.naturalWidth / 2, w, w * im.naturalHeight / im.naturalWidth); }
        else fish(0, 0, f.dir, "#d9603b", s, 1);
        g.restore();
      } else { const im = FISHIMG[f.k];
        if (ready(im)) { const w = 52 * s, h = w * im.naturalHeight / im.naturalWidth; g.save(); g.translate(f.x, y); g.scale(f.dir, 1); g.rotate(Math.sin(T * 4 + i) * 0.06);
          g.globalAlpha = 0.5 + near * 0.35; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); }
        else fish(f.x, y, f.dir, "#3fa7c9", s * 1.1, 0.6); }
    }
    g.restore();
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
    if (fl) { ticket(now, T); requestAnimationFrame(frame); return; }
    const { tipX, tipY } = rod(T);
    if (bob) {
      const p = Math.min((now - bob.at) / 500, 1), rk = bob.reelAt ? Math.min((now - bob.reelAt) / 750, 1) : 0, ease = rk * rk * (3 - 2 * rk);
      const bx = tipX + (bob.x - tipX) * p + (tipX - bob.x) * ease * 0.28 + (rk ? Math.sin(T * 60) * 2 : 0), by = tipY + (bob.y - tipY) * p - Math.sin(p * Math.PI) * 90 + (tipY - bob.y) * ease * 0.12;
      let dy = 0;
      if (p === 1) {
        if (!bob.landed) { bob.landed = true; sfx.splash(); splash.push({ x: bob.x, y: bob.y, t: T, s: 0.5 }); }
        dy = bob.state === "bite" ? 4 + Math.sin(T * 32) * 4 : Math.sin(T * 3) * 1.5;
        if (bob.biteAt && !bob.reelAt) { // the bite: bobber dunks, a splash ring, a "!" pops over it
          const k = (now - bob.biteAt) / 1000; if (k < 0.35) dy += 14 * Math.sin((k / 0.35) * Math.PI);
          if (!bob.bsp) { bob.bsp = 1; splash.push({ x: bx, y: by, t: T, s: 0.9 }); }
          const sc = k < 0.18 ? (k / 0.18) * 1.3 : 1 + 0.3 * Math.max(0, 1 - (k - 0.18) * 6) * Math.cos((k - 0.18) * 30), py = by - 46 - Math.sin(T * 6) * 3;
          g.save(); g.translate(bx, py); g.scale(sc, sc); g.fillStyle = "#ffcf4a"; g.strokeStyle = "#3a1d00"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.stroke();
          g.fillStyle = "#3a1d00"; g.font = "700 24px Fredoka, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 0, 1); g.restore();
        }
        if (isBoss()) { g.fillStyle = "rgba(4,24,36,.5)"; g.beginPath(); g.ellipse(bx + Math.cos(T) * 40, by + 22 + Math.sin(T) * 10, 70, 22, 0, 0, 7); g.fill(); }
        const rings = bob.state === "bite" ? 3 : 1;
        for (let r = 0; r < rings; r++) { const k = ((T * (bob.state === "bite" ? 2 : 0.6)) + r / rings) % 1; g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(bx, by + 4, 8 + k * 30, 3 + k * 9, 0, 0, 7); g.stroke(); }
      }
      g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1; g.beginPath(); g.moveTo(tipX, tipY); g.quadraticCurveTo((tipX + bx) / 2, Math.max(tipY, by) + 20, bx, by + dy); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(bx, by + dy, 7, 0, Math.PI); g.fill();
      g.fillStyle = "#e63946"; g.beginPath(); g.arc(bx, by + dy, 7, Math.PI, 0); g.fill();
      g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.arc(bx - 2.5, by + dy - 3, 2, 0, 7); g.fill();
      if (rk) { // reel-in beat: splash on the hook, the line snaps taut, a gold ring closes on the bobber
        if (!bob.rsp) { bob.rsp = 1; splash.push({ x: bx, y: by, t: T, s: 1.2 }); }
        g.strokeStyle = `rgba(255,207,74,${0.9 - rk * 0.5})`; g.lineWidth = 4 - rk * 2; g.beginPath(); g.arc(bx, by + dy, 46 - rk * 34, 0, 7); g.stroke();
        g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tipX, tipY); g.lineTo(bx, by + dy); g.stroke();
      }
    }
    requestAnimationFrame(frame);
  }

  // ---- screens ----
  const night = () => (st.night < NIGHTS.length ? NIGHTS[st.night] : openShift());
  const openShift = () => { const sh = pickOne(SHIFTS), sp = SPECIALS[(st.days || 0) % SPECIALS.length];
    return { ...OPEN, ...sh, t: "all", name: OPEN.name + " · " + sp.name, intro: [["note", sp.line], ...OPEN.pre, ...sh.intro] }; };
  const casts = () => 13 + 2 * lv("cooler"); // room for 3 misses; each cooler adds 2
  const rank = () => rankFor(st.night, Object.values(st.caught).reduce((a, b) => a + b, 0));
  const learnedAll = () => Object.keys(TOPICS).reduce((a, k) => a + mastery(cards, st, k).learned, 0);
  const goalHtml = (extra) => { const t = dayKey(); return `<div class="goal"><span>TODAY'S GOAL: LEARN ${GOAL} NEW CARDS</span>${pips(goalNow(st.goal, t))}<em>${streakNow(st.streak, t) ? "🔥 " + streakNow(st.streak, t) + "-day streak" : "Start a streak"} · Learned ${learnedAll()}/${cards.length}</em>${extra || ""}</div>`; };
  const bars = () => Object.entries(TOPICS).map(([k, v]) => { const m = mastery(cards, st, k);
    return `<div class="bar"><span>${v.label}</span><i><b style="width:${(100 * m.learned) / m.of}%;background:${v.color}"></b></i><em>${m.learned}/${m.of}</em></div>`; }).join("");
  function show(html) { document.body.classList.remove("home"); const p = $("panel"); p.className = "panel show"; p.innerHTML = html; p.scrollTop = 0; return p; }
  function hidePanel() { $("panel").className = "panel"; }
  function on(id, f) { const e = $(id); if (e) e.onclick = () => { sfx.blip(); f(); }; }

  function home() {
    mode = "home"; bob = null; $("hud").hidden = true; $("msg").textContent = ""; scene(null);
    const n = night();
    show(`<h1 class="inpanel">GOOD<br>FILLETS</h1><p class="sub inpanel">${st.night >= NIGHTS.length ? "Back on the floor. Every table, every time." : !st.cast && !st.night ? "Catch fish. Answer menu questions. Win your server job back." : "demoted to fisherman. still offering LSC."}</p>
      <div class="stats"><div><b>$${st.cash}</b><span>tips to spend</span></div><div><b>${st.night < NIGHTS.length ? st.night + 1 + "/7" : "Done ★"}</b><span>day</span></div><div><b>${rank()}</b><span>rank</span></div></div>
      <button class="go" id="go">▶ ${st.night ? "CONTINUE" : "START"}: ${n.name}</button>
      <div class="row four"><button class="btn" id="shop">SHOP</button><button class="btn" id="prac">PRACTICE</button><button class="btn" id="crew">CREW ${crewGot().length}/${CREW.length}</button><button class="btn" id="log">LOG ${FISH.filter((f) => st.caught[f.id]).length}/${FISH.length}</button></div>
      ${goalHtml()}<div class="bars">${bars()}</div>
      <div class="row sndrow"><button class="link" id="snd">SOUND: ${st.sound ? "ON" : "OFF"}</button><button class="link" id="mus">MUSIC: ${st.music ? "ON" : "OFF"}</button><button class="link gfbtn" id="sv">💾 SAVE GAME</button></div>
      <p class="credits">Music: Kevin MacLeod (incompetech.com), CC BY 4.0 · Gull: Tony Phillips, CC BY 3.0 · Punch, coins: Gravity Sound, CC BY 4.0 · other sounds public domain</p>`);
    $("panel").classList.add("compact"); document.body.classList.add("home"); $("hero").querySelector("p").textContent = $("panel").querySelector(".sub").textContent; // tagline stays owned by the story text
    on("go", () => st.name ? talk(n.intro, () => start(n, false), n) : askName());
    on("crew", crew); on("log", fishLog);
    on("shop", shop); on("prac", practice);
    on("snd", () => { st.sound = !st.sound; save(); home(); });
    on("mus", () => { st.music = !st.music; save(); home(); });
    on("sv", saveGame);
    const hero = $("hero"); if (hero) document.body.style.setProperty("--heroB", Math.round(hero.getBoundingClientRect().bottom) + "px"); // the panel stops under the logo; the song card scrolls
  }
  function saveGame() {
    const code = saveCode(st);
    show(`<h1>SAVE GAME</h1><p class="sub">Your progress saves on this phone by itself. This code is your backup: text it to yourself, then load it on any phone or after the phone clears it.</p>
      <textarea id="code" class="code" readonly>${code}</textarea><button class="go" id="send">📤 SEND MY SAVE CODE</button>
      <p class="sub">Have a code? Paste it here to load it. It replaces this phone's progress.</p><textarea id="paste" class="code" placeholder="Paste a save code"></textarea>
      <button class="btn" id="load">LOAD THIS CODE</button><p class="res no" id="bad" hidden>That code didn't work. Copy the whole thing and try again.</p><button class="link" id="back">◀ BACK</button>`);
    on("send", async () => { try { if (navigator.share) return await navigator.share({ title: "Goodfillets save", text: code }); await navigator.clipboard.writeText(code); $("send").textContent = "✅ COPIED"; } catch (e) { $("code").select(); } });
    on("load", () => { const o = readCode($("paste").value); if (!o) { $("bad").hidden = false; return; }
      for (const k of Object.keys(st)) delete st[k]; Object.assign(st, { cast: 0, c: {}, tips: 0, cash: 0, best: 0, bestCombo: 0, caught: {}, sound: true, music: true, night: 0, up: {} }, o); save(); sfx.win(); home(); });
    on("back", home);
  }
  function askName() {
    show(`<h1>WHO ARE YOU?</h1><p class="sub">Your name goes in the story.</p><input id="nm" maxlength="14" placeholder="first name" autocomplete="off"><button class="go" id="ok">THAT'S ME ▶</button>`);
    $("nm").focus();
    on("ok", () => { st.name = $("nm").value.trim().slice(0, 14) || "Rookie"; save(); home(); });
  }
  function fishLog() {
    show(`<h1>FISH LOG</h1><p class="sub">Everything here is on our menu. Rarer fish = pricier dish = bigger tips.</p><div class="log">${FISH.map((f) => { const n = st.caught[f.id] || 0, R = RARITY[f.r];
      return `<div class="fishcard${n ? "" : " unseen"}" style="border-color:${R.color}">${n && PHOTOS[f.id] ? `<img class="photo" src="img/photo-${f.id}.jpg" alt="Photo of a real ${f.n}" loading="lazy">` : `<img src="img/fish-${f.id}.webp" alt="">`}<b>${n ? f.n : "???"}</b><i style="color:${R.color}">${R.label}</i><span>${n ? `×${n} · ${f.dish}` : "not caught yet"}</span></div>`; }).join("")}</div><h2 class="logh">📸 On the fresh fish sheet</h2><div class="log">${SHEET_FISH.map(([id, name]) => `<div class="fishcard"><img class="photo" src="img/photo-${id}.jpg" alt="Photo of ${name}" loading="lazy"><b>${name}</b></div>`).join("")}</div><details class="credits"><summary>Photo credits</summary>${Object.entries(PHOTOS).map(([id, p]) => `<a href="${p.url}" target="_blank" rel="noopener">${id}</a>: ${p.by}, ${p.lic}`).join("<br>")}</details><button class="go stick" id="dock">◀ BACK</button>`);
    on("dock", home);
  }
  function crewGot() { return CREW.filter((c) => st.night >= c.day); }
  function crew() {
    show(`<h1>CREW CARDS</h1><p class="sub">Clear a story day to unlock a card.</p><div class="cards">${CREW.map((c) => { const cr = RARITY[CARD_R[c.who]] || RARITY[1], fc = FACE[c.who] || ["🎣"]; return st.night >= c.day
      ? `<div class="card${c.day > (st.crewSeen || 0) ? " fresh" : ""}" style="--rc:${cr.color}"><div class="badge"><img src="img/crew-${c.who}.webp" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${fc[0]}'}))"></div><em class="rk">${cr.label}</em><b>${CAST[c.who]}</b><i>SPECIAL MOVE: ${c.move}</i><span>${c.line}</span></div>`
      : `<div class="card locked"><div class="badge"><span>❓</span></div><b>???</b><span>Clear Day ${c.day}</span></div>`; }).join("")}</div><button class="go stick" id="dock">◀ BACK</button>`);
    if (crewGot().some((c) => c.day > (st.crewSeen || 0))) { sfx.win(); st.crewSeen = st.night; save(); }
    on("dock", home);
  }
  function practice() {
    show(`<h1>PRACTICE</h1><p class="sub">no story, no pressure, no tips. pick a pond.</p><div class="chips ponds">${[["fresh", "🐟 Fresh fish sheet"], ["cocktails", "🍸 Cocktails"], ["glass", "🍷 By the glass"], ["all", "Everything"], ...Object.entries(TOPICS).map(([k, v]) => [k, v.label])].map(([k, l]) =>
      `<button class="btn" data-t="${k}">${l}</button>`).join("")}</div><button class="link" id="back">◀ BACK</button>`);
    $("panel").querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { sfx.blip(); start({ ...OPEN, floor: false, lab: null, t: b.dataset.t, name: "Practice" }, true); });
    on("back", home);
  }
  function shop() {
    const d = st.days || 0, bag = st.bag || {};
    const PIC = { rod: "icon-rod", bell: "icon-bell", lure: "icon-lure", rico: "icon-rico", cooler: "cooler", shrimp: "fish-shrimp", meal: "icon-meal", mocktail: "icon-mocktail", protect: "icon-protect" }, ICON = Object.fromEntries(Object.entries(PIC).map(([k, v]) => [k, `<img class="ic" src="img/${v}.webp" alt="">`])); // every shop icon is a painted mascot picture, no emoji
    const gear = SHOP.map((it) => { const l = lv(it.id), maxed = l >= it.max, full = cost(it, l), c = price(full, it.id, d), deal = !maxed && c < full;
      return item(it.id, it.name + " " + "★".repeat(l) + "☆".repeat(it.max - l), it.say, maxed ? "MAXED" : "$" + c, maxed || st.cash < c, deal, deal && full, maxed, ICON[it.id]); }).join("");
    const bait = BAIT.map((it) => { const has = bag[it.id], c = price(it.price, it.id, d), deal = !has && c < it.price;
      return item(it.id, it.name, it.say, has ? "PACKED" : "$" + c, has || st.cash < c, deal, deal && it.price, has, ICON[it.id]); }).join("");
    const tierItem = (id, list, pic) => { const l = lv(id), nx = list[l + 1];
      if (!nx) return item(id, list[l].n, "Best there is. You did it.", "MAXED", true, false, false, true, pic(l));
      const c = price(nx.price, id, d), deal = c < nx.price;
      return item(id, nx.n, nx.say + ` (now: ${list[l].n})`, "$" + c, st.cash < c, deal, deal && nx.price, false, pic(l + 1)); };
    const rods = tierItem("pole", RODS, (i) => `<svg viewBox="0 0 56 40" aria-hidden="true"><defs><linearGradient id="rg${i}"><stop offset="0" stop-color="${RODS[i].c[0]}"/><stop offset="1" stop-color="${RODS[i].c[1]}"/></linearGradient></defs><path d="M6 35 L16 25" stroke="#c79a68" stroke-width="6" stroke-linecap="round"/><path d="M16 25 L50 6" stroke="url(#rg${i})" stroke-width="3.6" stroke-linecap="round"/><path d="M16 25 L50 6" stroke="#fff" stroke-opacity=".4" stroke-width="1"/><circle cx="19" cy="29" r="4" fill="#8a8f99"/></svg>`)
      + tierItem("reel", REELS, (i) => `<img class="ic" src="img/reel-${i}.webp" alt="">`);
    show(`<h1>TACKLE SHOP</h1><p class="sub">The seagull runs it out of a cooler. No refunds. No receipts. No questions.</p><div class="wallet">$${st.cash}</div>
      <div class="shelf">Rods & reels · better rod = rarer fish, better reel = bigger tips</div><div class="shop">${rods}</div>
      <div class="shelf">Gear · yours forever</div><div class="shop">${gear}</div>
      <div class="shelf">Bait & favors · packed for your next day</div><div class="shop">${bait}</div><button class="link" id="back">◀ Back to the dock</button>`);
    $("panel").querySelectorAll("[data-i]").forEach((b) => b.onclick = () => buy(b.dataset.i));
    on("back", home);
  }
  function item(id, name, say, tag, off, deal, was, done, pic) {
    return `<button class="item${deal ? " deal" : ""}${done ? " maxed" : ""}" data-i="${id}" ${off ? "disabled" : ""}>${deal ? '<i class="flag">DEAL OF THE DAY</i>' : ""}<i class="tile">${pic || "🎣"}</i><b>${name}</b><span>${say}</span><em>${was ? `<s>$${was}</s>` : ""}${tag}</em></button>`;
  }
  function buy(id) {
    const d = st.days || 0, gear = SHOP.find((x) => x.id === id), bt = BAIT.find((x) => x.id === id), tier = { pole: RODS, reel: REELS }[id];
    const nx = tier && tier[lv(id) + 1]; if (tier && !nx) return;
    const c = tier ? price(nx.price, id, d) : gear ? price(cost(gear, lv(id)), id, d) : price(bt.price, id, d);
    if (st.cash < c) return; st.cash -= c;
    if (gear || tier) st.up[id] = lv(id) + 1; else st.bag = Object.assign({}, st.bag, { [id]: 1 });
    save(); sfx.cash(); shop();
  }
  // Full-screen story pictures. A line whose text matches a cue swaps the picture first; "ko" = you get hit, black out, wake up.
  const CUES = [
    [/catfish in a monocle/, "sc-critic"], [/Friday night\. Table 32/, "sc-table"], [/Mr\. Vinny would like a word/, "sc-goons"], [/Everything goes dark/, "ko", "sc-boots"],
    [/on a bar stool|man in the pinstripes/, "sc-vinny"], [/fills up with sharks|sharks check/, "sc-sharks"],
    [/slides a set of keys|1987 shrimp boat/, "sc-shrimpboat"], [/canoe/, "sc-canoe"], [/lanyard/, "sc-gull"],
    [/calls you in off the boat/, "sc-back"], [/He signs up/, "sc-signup"], [/Five stars/, "sc-critic"], [/in section 4/, "sc-apron"]
  ];
  const DEATH_ART = { "CINDER BLOCK SHOES": "dead-blocks", "THE GALVESTON TOUR": "dead-galveston", "SHARK BAIT": "dead-shark" };
  function scene(name, how) {
    const s = $("scene");
    if (!name) { s.className = ""; return; }
    s.style.backgroundImage = `url(img/${name}.webp)`; // the shoes sit low in the picture: zoom in so they land in the open strip above the KO card
    s.style.backgroundSize = name === "dead-blocks" ? "auto 170%" : ""; s.style.backgroundPosition = name === "dead-blocks" ? "50% 97%" : ""; s.className = "on" + (how ? " " + how : "");
  }
  function ko() {
    const s = $("scene"); sfx.punch(); tone(70, 0.5, "sine", 0.4, 0.4); tone(1800, 1.2, "sine", 0.03, 1, 0.3); // thud, then the ringing
    if (navigator.vibrate) navigator.vibrate([90, 40, 220]);
    s.className = "on hit";
  }
  // Story box: types each line, tap to skip/advance.
  // Catch juice: screen jolt (and a phone buzz) plus a burst of sparks in the fish's rarity color.
  function jolt(kind) { const c = document.body.classList; c.remove("jolt", "jolt-big", "oops"); void document.body.offsetWidth; c.add(...kind.split(" ")); if (navigator.vibrate) navigator.vibrate(kind === "oops" ? [40, 30, 40] : kind.includes("big") ? [30, 30, 60] : 25); }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
      const e = document.createElement("i"), a = Math.random() * 6.283, d = 50 + Math.random() * 110;
      e.className = "spark"; e.style.cssText = `left:${x}px;top:${y}px;background:${i % 3 ? col : "#fff"};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 30}px`;
      document.body.appendChild(e); setTimeout(() => e.remove(), 900);
    }
  }
  // Halfway twist: a banner drops in under the HUD, then leaves by itself (tap to clear).
  function twist(text, fx) {
    const el = $("twist"), cm = $("cameo"); if (cm.className.startsWith("on")) cameoQ = cm.args; clearTimeout(cm.t); cm.className = "off"; el.innerHTML = `<small>${run && run.n && run.n.floor ? run.n.lab.check : "MEANWHILE..."}</small>${text}${fx ? `<b style="display:block;margin-top:4px;color:var(--gold)">${fx}</b>` : ""}`; el.className = ""; void el.offsetWidth; el.className = "on";
    tone(392, 0.12, "square", 0.04); tone(330, 0.2, "square", 0.04, 1, 0.13); if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
    const clear = () => { clearTimeout(el.t); el.className = "off"; const q = cameoQ; cameoQ = null; if (q && (mode === "wait" || mode === "cast" || mode === "bite")) setTimeout(() => cameo(...q), 350); };
    clearTimeout(el.t); el.t = setTimeout(clear, 5200); el.onclick = clear;
  }
  // Banners never stack: a cameo that fires while the twist is up waits for the twist to clear (and is skipped if the cast is already over).
  let cameoQ = null;
  // Crew cameo pop: a gold banner springs in with sparks and a little fanfare (secret ones get a rainbow edge and a longer chime).
  function cameo(text, secret) {
    if ($("twist").className === "on") { cameoQ = [text, secret]; return; }
    const el = $("cameo"); el.args = [text, secret]; el.innerHTML = `<small>${secret ? "✨ SECRET CAMEO ✨" : "🎉 CREW CAMEO"}</small>${text.replace(/^SECRET: /, "")}`;
    el.className = ""; void el.offsetWidth; el.className = "on" + (secret ? " secret" : "");
    [523, 659, 784, secret ? 1047 : 880, ...(secret ? [1319, 1568] : [])].forEach((f, i) => tone(f, 0.09, "triangle", 0.05, 0, i * 0.06));
    if (navigator.vibrate) navigator.vibrate(secret ? [30, 30, 30, 30, 80] : [30, 30, 50]);
    const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, secret ? "#c9a7ff" : "#ffcf4a", secret ? 18 : 12);
    clearTimeout(el.t); el.t = setTimeout(() => (el.className = "off"), secret ? 4200 : 3400);
  }
  // Speaker badge: an icon + a color per character (icons only, no faces).
  // Day title card before a story day: big day number, its name and the boss. Tap or wait to go on.
  function titleCard(n, then) {
    const t = $("title"), [a, b] = n.name.includes(" · ") ? n.name.split(" · ") : ["OPEN SHIFT", n.name];
    t.innerHTML = `<small>${a}</small><b>${b}</b><em>TONIGHT'S BOSS</em><i>${n.boss}</i>`; t.className = "on";
    tone(160, 0.6, "sawtooth", 0.04, 3); tone(523, 0.5, "triangle", 0.05, 1, 0.45); tone(784, 0.7, "triangle", 0.05, 1, 0.6);
    let gone = false; const go = () => { if (gone) return; gone = true; clearTimeout(w); t.onclick = null; t.className = "out"; setTimeout(() => { t.className = ""; then(); }, 350); };
    const w = setTimeout(go, 2800); t.onclick = go;
  }
  // Managers and crew are painted fish mascots (img/crew-*.webp, never human faces) on a colored name plate; the backdrop is that day's boss art, so each day looks different.
  const MGR = Object.fromEntries(["george", "trey", "solomon", "ryan", "anthony", "sous", "jay", "vinny"].map((k) => [k, [`img/crew-${k}.webp`, FACE[k][1]]]));
  function mgrFrame(who) {
    const f = $("mgr"), m = MGR[who];
    if (!m) { f.className = ""; return; }
    f.style.setProperty("--mc", m[1]); f.style.setProperty("--mbg", `url(img/boss-${(st.night % 7) + 1}.webp)`);
    const ic = f.querySelector(".mico"); ic.innerHTML = `<img src="${m[0]}" alt="">`; ic.style.animation = "none"; void ic.offsetWidth; ic.style.animation = "";
    f.querySelector(".mplate").textContent = CAST[who]; f.className = "on";
  }
  function talk(lines, done, title) {
    let i = 0, timer = null, over = false, instant = false;
    document.body.classList.add("cine");
    const p = show(`<div class="spk"><span class="face" id="face"></span><span class="who" id="who"></span></div><div class="say" id="say"></div><div class="tap">TAP ▼</div>`);
    p.classList.add("talk");
    const end = () => { if (over) return; over = true; clearInterval(timer); p.onclick = null; $("skip").onclick = null; document.body.classList.remove("cine"); scene(null); mgrFrame(null); done(); };
    $("skip").onclick = (e) => { e.stopPropagation(); sfx.blip(); st.skipSeen = 1; save(); end(); };
    const next = () => {
      if (over) return;
      if (i >= lines.length) return end();
      const [who, raw] = lines[i], text = raw.replace(/\[name\]/g, st.name || "Rookie");
      const cue = CUES.find(([re]) => re.test(text));
      if (cue && !p.cued) {
        p.cued = true; const [, a, b] = cue; if (b === "sc-goons" || a === "sc-goons") sfx.screech();
        if (a === "ko") { ko(); setTimeout(() => { if (!over) scene(b, "wake"); }, 1000); instant = true; } // the hit stays half-visible, the line shows at once, the boots follow
        else if (a === "shake") { scene(b, "shake"); tone(55, 0.8, "sawtooth", 0.08, 0.6); } else scene(a);
      }
      p.cued = false; i++; mgrFrame(who); $("who").textContent = who === "you" && st.name ? st.name.toUpperCase() : who in CAST ? CAST[who] : who; let k = 0;
      const [ic, col] = FACE[who] || ["", "#ffcf4a"], fc = $("face");
      p.classList.toggle("note", who === "note"); p.classList.toggle("me", who === "you"); p.classList.toggle("mgr", who in MGR); p.style.setProperty("--spk", col);
      if (fc.textContent !== ic || p.dataset.who !== who) { fc.textContent = ic; fc.classList.remove("pop"); void fc.offsetWidth; fc.classList.add("pop"); }
      p.dataset.who = who;
      clearInterval(timer); if (instant) { instant = false; k = text.length; $("say").textContent = text; } else timer = setInterval(() => { $("say").textContent = text.slice(0, ++k); if (k % 3 === 0) tone(440 + (k % 5) * 40, 0.02, "triangle", 0.02); if (k >= text.length) clearInterval(timer); }, st.days ? 22 : 14);
      const opened = performance.now(); // a tap in the first 300 ms is the tap that opened the line, not a skip
      p.onclick = () => { const typing = $("say").textContent.length < text.length; if (typing && performance.now() - opened < 300) return; if (typing) { clearInterval(timer); $("say").textContent = text; } else next(); };
      $("skip").classList.toggle("first", i >= 3 && !st.days && !st.skipSeen);
    };
    if (title) { p.classList.remove("show"); titleCard(title, () => { if (!over) { p.classList.add("show"); next(); } }); } else next();
  }

  function start(n, practiceMode) {
    scene(null); // a death scene must not linger behind the retry
    topic = n.t; swimmers.length = 0; const day = NIGHTS.indexOf(n); want = practiceMode ? 0 : day < 0 || day >= 6 ? 3 : day >= 4 ? 2 : 1;
    run = { n: n, practice: practiceMode, missed: [], seen: {}, i: 0, tips: 0, combo: 0, best: 0, right: 0, rush: 0, streak: 0, adj: 0, missRow: 0, rico: 1 + lv("rico") };
    if (!practiceMode) { const b = st.bag || {}; if (b.shrimp) run.rush = 3; if (b.mocktail) run.rico++; run.meal = !!b.meal; run.protect = !!b.protect; st.bag = {}; save(); }
    mode = "cast"; hidePanel(); $("hud").hidden = false; hud(n.floor ? n.lab.hud.replace("{n}", need()) : `FILL THE ICE CHEST: ${need()} FISH = DINNER TONIGHT. TAP THE WATER TO CAST.`);
  }
  function hud(msg) {
    const fl = !!run.n.floor;
    $("hud").innerHTML = `<span>${run.i + 1 > casts() ? casts() : run.i + 1}/${casts()}</span><span>$${run.tips}</span><span>${run.triple ? "TIPS x3" : run.rush ? "RUSH x2" : run.combo > 1 ? "COMBO x" + run.combo : ""}</span><span class="flame" title="perfect reels in a row">${run.streak ? "🔥 STREAK " + run.streak : run.adj > 0 ? "🔥 +2s" : ""}</span>
      <div class="cooler${run.right >= need() ? " full" : ""}" id="cooler">${fl ? "" : '<img src="img/cooler.webp" alt="">'}<div class="meter"><i style="width:${Math.min(100, (run.right / need()) * 100)}%"></i></div><b>${run.right}/${need()}</b><small>${fl ? (run.right >= need() ? run.n.lab.railDone : run.n.lab.rail) : run.right >= need() ? "DINNER ✓" : "DINNER"}</small></div>`;
    $("msg").textContent = msg || "";
  }
  const isBoss = () => !run.practice && run.i === casts() - 1;

  function cast(x, y) {
    // random dock events keep it lively
    const secret = Math.random() < 0.05;
    if (!isBoss() && (secret || Math.random() < 0.18)) {
      const [say, fx] = pickOne(secret ? SECRETS : [...CAMEOS, ...UNLOCKS.filter((u) => kinds() >= u.at).map((u) => u.c)]);
      if (fx === "steal") { if (say.startsWith("A SEAGULL")) { gull = { x: -8, y: water - 30 }; sfx.gull(); } else sfx.lose(); return hud(say); }
      if (fx === "rush") run.rush = 3; else if (fx === "tips") run.tips += 5; else run.rico++;
      sfx.coin(); cameo(say, secret);
    }
    if (isBoss() && !run.bossSeen) { run.bossSeen = true; mode = "intro"; return bossIntro(() => { mode = "cast"; cast(x, y); }); }
    mode = "wait"; sfx.cast();
    bob = { x: Math.min(Math.max(x, zone.x0 + 16), zone.x1 - 16), y: Math.min(Math.max(y, water + 8), zone.y1 - 10), at: performance.now(), state: "wait", next: pick(cards, st, topic, Math.random, want, isBoss() && run.n.boss, run.seen) };
    if (!run.practice && run.n.mid && run.i === Math.floor(casts() / 2)) { // the night's twist
      const fx = run.n.fx || "rush"; if (TWIST_RUN[fx]) TWIST_RUN[fx](run); else topic = "all";
      twist(run.n.mid, TWIST_FX[fx]);
    }
    if (isBoss()) { $("msg").textContent = run.n.taunt || TAUNT[NIGHTS.indexOf(run.n)] || "SOMETHING HUGE IS CIRCLING..."; sfx.boss(); }
    setTimeout(() => {
      if (mode !== "wait") return;
      bob.state = "bite"; bob.biteAt = performance.now(); mode = "bite"; sfx.bite();
      bob.fish = isBoss() ? null : rollFish(lv("pole"), bob.next.golden ? 1 : 0, Math.random, bob.next.card.lvl);
      const r = bob.fish ? bob.fish.r : 4;
      $("msg").textContent = run.n.floor ? (isBoss() ? run.n.lab.boss : run.n.lab.bite.replace("{t}", 41 + run.i)) : isBoss() ? "BITE! IT'S THE BOSS! TAP!" : r ? `BITE! ${RARITY[r].label} ON THE LINE! TAP!` : "BITE! TAP!";
      if (navigator.vibrate) navigator.vibrate(r >= 3 ? [60, 40, 120] : 60);
      bob.timer = setTimeout(() => { if (mode === "bite") { $("msg").textContent = run.n.floor ? run.n.lab.away : "IT GOT AWAY. CAST AGAIN."; bob = null; mode = "cast"; } }, 2000 + 500 * lv("bell"));
    }, rnd(900, 2400));
  }

  // Reel-in skill beat: a marker sweeps a bar once (1.1 s); tap while it is over the green for PERFECT (+$1). No tap or a near miss hooks normally; a wild tap = the fish fights.
  function reel() {
    clearTimeout(bob.timer); mode = "reel"; bob.reelAt = performance.now(); $("msg").textContent = "TAP IN THE GREEN!";
    for (let i = 0; i < 7; i++) tone(280 + i * 35, 0.035, "square", 0.035, 1, i * 0.09);
    if (navigator.vibrate) navigator.vibrate([25, 40, 25, 40, 60]);
    const el = document.createElement("div"); el.id = "rbar"; el.innerHTML = `<i class="zone"></i><b class="mk"></b>`; document.body.appendChild(el);
    const rl = (bob.rl = { el, t0: performance.now(), done: false }); requestAnimationFrame((t) => (rl.t0 = t)); // time from the first painted frame, like the marker
    bob.rt = setTimeout(() => hook(false, false), 1150);
  }
  function hook(perfect, clear) {
    const b = bob, rl = b && b.rl; if (!rl || rl.done) return; rl.done = true; clearTimeout(b.rt);
    const fx = reelResult(run, perfect, clear); run.streak = fx.streak; run.adj = fx.adj; run.fx = fx;
    if (fx.hot) $("msg").textContent = "HOT STREAK! NEXT QUESTION +2 SECONDS";
    if (fx.fight) { sfx.lose(); document.body.classList.remove("fight"); void document.body.offsetWidth; document.body.classList.add("fight"); if (navigator.vibrate) navigator.vibrate([90, 30, 90]); $("msg").textContent = "IT FIGHTS BACK! NEXT ONE IS TIGHTER"; rl.el.classList.add("miss"); }
    if (perfect) { run.tips += run.vip ? 6 : 1; if (!fx.hot) $("msg").textContent = ""; sfx.coins(); const r = rl.el.getBoundingClientRect(); burst(r.left + r.width * 0.63, r.top + 11, "#ffcf4a", 16); rl.el.classList.add("hit"); if (fx.hot) rl.el.classList.add("hot"); }
    hud($("msg").textContent);
    setTimeout(() => { rl.el.remove(); if (bob === b) ask(); }, perfect ? 420 : fx.fight ? 650 : 100);
  }
  function reelTap() { const rl = bob && bob.rl; if (!rl || rl.done) return; const j = reelJudge((performance.now() - rl.t0) / 1100); hook(j.perfect, j.clear); }
  function ask() {
    clearTimeout(bob.timer); mode = "ask";
    const boss = isBoss(), { card, golden } = bob.next, tp = TOPICS[card.t], fishy = bob.fish, R = fishy && RARITY[fishy.r];
    const limit = (boss ? 10000 : 14000) + 3000 * lv("rod") + (run.meal ? 4000 : 0) - (run.hurry ? run.hurryMs || 4000 : 0) + (run.adj || 0); run.adj = 0; if (run.hurry) run.hurry--;
    const tag = boss ? "BOSS: " + run.n.boss : (golden ? "★ BACK · " : "") + (run.n.floor ? run.n.lab.tag.replace("{t}", 41 + run.i) : R.label + " · " + tp.label.toUpperCase());
    const p = show(`<div class="tag${boss ? " boss" : ""}"${boss || run.n.floor ? "" : ` style="background:${R.color}33;color:${R.color}"`}>${tag}</div><div class="tension${boss ? " boss" : ""}"><b id="ten"></b></div>${card.pic ? `<img class="dish" src="${card.pic}" alt="" onerror="this.remove()">` : ""}<h2 id="q"></h2><div class="opts" id="opts"></div>
      ${run.rico ? `<button class="link" id="rico">📞 CALL SOLOMON (${run.rico})</button>` : ""}`); p.classList.add("ask");
    $("q").textContent = card.q;
    const started = performance.now(), settled = started + 260, ten = $("ten"); // taps wait for the panel to finish sliding in
    ten.style.transition = `width ${limit}ms linear`; requestAnimationFrame(() => requestAnimationFrame(() => (ten.style.width = "0%")));
    const tm = setTimeout(() => answer(null), limit);
    shuffle([card.a, ...card.o]).forEach((o) => { const b = document.createElement("button"); b.className = "opt"; b.textContent = o; b.onclick = () => { if (performance.now() >= settled) answer(o); }; $("opts").appendChild(b); });
    on("rico", () => { run.rico--; let k = 0; $("opts").querySelectorAll(".opt").forEach((b) => { if (b.textContent !== card.a && k < 2) { b.disabled = true; k++; } }); $("rico").remove(); });
    // Every question must show all four answers without scrolling: drop the lifeline, then shrink the dish photo, only if it overflows.
    requestAnimationFrame(() => { let over = p.scrollHeight - p.clientHeight; const ri = $("rico"), im = p.querySelector(".dish");
      if (over > 0 && ri) { ri.style.display = "none"; over = p.scrollHeight - p.clientHeight; }
      if (over > 0 && im) im.style.height = Math.max(40, im.offsetHeight - over) + "px"; });
    function answer(o) {
      if (mode !== "ask") return; mode = "result"; p.classList.add("result"); clearTimeout(tm); ten.style.transition = "none";
      const ok = o === card.a, secs = (performance.now() - started) / 1000;
      $("opts").querySelectorAll(".opt").forEach((b) => { if (b.textContent === card.a) b.classList.add("right"); else if (b.textContent === o) b.classList.add("wrong"); b.disabled = true; });
      if (ok && !run.practice && !(st.c[card.id] && (st.c[card.id].ever || st.c[card.id].b >= 1))) { const t = dayKey(); st.goal = { d: t, n: goalNow(st.goal, t) + 1 }; }
      grade(st, card.id, ok); noteMiss(run.missed, card, ok); st.cast++; run.i++;
      let line;
      if (ok) {
        run.missRow = 0; run.combo++; run.right++; run.best = Math.max(run.best, run.combo);
        const heavy = (1 + 0.25 * lv("reel")) * (golden ? 1.3 : 1), lb = boss ? rnd(90, 300) : rnd(...fishy.lb) * heavy;
        const tip = Math.round((3 + (secs < 5 ? 2 : 0)) * Math.min(1 + (run.combo - 1) * 0.25, 3) * (golden ? 2 : 1) * (boss ? 3 : R.x) * (run.triple ? 3 : run.rush ? 2 : 1) * (1 + 0.2 * lv("lure")) * (1 + 0.15 * lv("reel")));
        const id = boss ? "boss" : fishy.id, first = !st.caught[id];
        run.tips += tip; st.caught[id] = (st.caught[id] || 0) + 1;
        line = run.n.floor ? `${boss ? run.n.lab.bwin : run.n.lab.win}TABLE ${40 + run.i} · +$${tip}` : `${boss ? "BOSS DOWN! " : ""}${lb < 10 ? lb.toFixed(1) : Math.round(lb)} LB ${boss ? run.n.boss.toUpperCase() : fishy.n.toUpperCase()}! +$${tip}`;
        run.note = boss ? lineFor(WIN_LINES, WIN_BY, card.kind === "fact" ? "" : card.t) : (first ? "NEW IN THE FISH LOG! " : "") + (first || Math.random() < 0.5 ? fishy.from : Math.random() < 0.3 ? R.joke : lineFor(WIN_LINES, WIN_BY, card.kind === "fact" ? "" : card.t));
        run.menu = boss || (card.t === "menu" && !(card.q + card.a).includes(fishy.dish)) ? "" : "On our menu: " + fishy.dish; // skip it when the question was about a different dish
        run.taste = (boss ? bossTaste(run.n.boss) : fishy.taste).replace(/^(?=.)/, "Tastes: "); // menu training: how you'd describe it to a guest
        run.unlock = first && !boss && UNLOCKS.some((u) => u.at === kinds()); sfx.win(); if (run.n.floor) sfx.bell(); else sfx.splash();
        if (run.unlock) [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.12, "triangle", 0.05, 0, 0.4 + i * 0.08));
      } else {
        run.combo = 0; run.missRow++; sfx.lose();
        line = (fishy && fishy.r >= 2 ? `THE ${fishy.n.toUpperCase()} GOT AWAY. ` : "") + (o === null ? "LINE WENT SLACK. " : "SNAPPED THE LINE! ") + lineFor(MISS_LINES, MISS_BY, card.kind === "fact" ? "" : card.t);
      }
      if (run.rush) run.rush--; if (run.triple) run.triple--; if (run.vip) run.vip--; const hush = run.silent > 0; if (run.silent) run.silent--;
      let dying = !run.practice && run.missRow >= 3;
      if (dying && run.protect) { run.protect = false; run.missRow = 0; dying = false; sfx.knuckle(); line += " ...Big Sal steps in. 'He's with us.' Protection used."; }
      save();
      const r = document.createElement("div"); r.className = "res " + (ok ? "ok" : "no"); r.textContent = line; p.appendChild(r);
      if (ok) r.insertAdjacentHTML("beforeend", `${R ? `<i class="rar" style="background:${R.color}">${R.label}</i>` : ""}${run.unlock ? `<b class="unl">🎉 NEW CREW CAMEO UNLOCKED!</b>` : ""}<small>${run.note}</small>${run.menu ? `<em>${run.menu}</em>` : ""}${run.taste ? `<em class="taste">${run.taste}</em>` : ""}`);
      // The "why": one line that teaches the fact, right or wrong (the right choice is already lit green).
      if (card.w && !hush) { const y = document.createElement("small"); y.className = "why"; y.textContent = "💡 " + card.w; r.appendChild(y); }
      // Key service steps: the training script's exact words, so the answer can be said out loud on the floor.
      if (card.say) { const y = document.createElement("small"); y.className = "why say"; y.textContent = "🗣 Say it like this: \u201c" + card.say + "\u201d"; r.appendChild(y); }
      const im = ok && (boss ? (ready(bossArt()) ? bossArt() : BOSSIMG[run.n.t]) : FISHIMG[fishy.id]);
      if (ok && im && ready(im)) (run.got = run.got || []).push(im.src);
      jolt(ok ? (boss || (R && R.x > 1) ? "jolt jolt-big" : "jolt") : "oops");
      if (ready(im)) {
        const col = boss ? "#ff4f6d" : R ? R.color : "#ffcf4a", rays = boss || (R && R.x > 1);
        r.insertAdjacentHTML("afterbegin", `<div class="reveal${rays ? " rays" : ""}" style="--rc:${col}"><img class="catchimg${R && R.label === "LEGENDARY" ? " legend" : ""}${boss && im === bossArt() ? " bossart" : ""}" src="${im.src}" alt=""></div>`);
        requestAnimationFrame(() => { const b = r.querySelector(".reveal").getBoundingClientRect(); burst(b.left + b.width / 2, b.top + b.height / 2, col, rays ? 26 : 14); });
        const fl = document.createElement("img"); fl.className = "fly"; fl.src = im.src; fl.alt = ""; document.body.appendChild(fl);
        requestAnimationFrame(() => requestAnimationFrame(() => fl.classList.add("go"))); setTimeout(() => fl.remove(), 1000);
      }
      if (ok && !boss && fishy && PHOTOS[fishy.id]) { const rv = r.querySelector(".reveal"), h = `<figure class="real"><img src="img/photo-${fishy.id}.jpg" alt="Photo of a real ${fishy.n}"><figcaption>📸 The real ${fishy.n}</figcaption></figure>`; rv ? rv.insertAdjacentHTML("afterend", h) : r.insertAdjacentHTML("afterbegin", h); }
      const nb = document.createElement("button"); nb.className = "go"; 
      nb.textContent = dying ? "UH OH..." : run.i >= casts() ? "END OF DAY" : run.n.floor ? run.n.lab.next : "CAST AGAIN ▶";
      nb.onclick = () => { sfx.blip(); if (dying) die(); else if (run.i >= casts()) end(); else { hidePanel(); bob = null; mode = "cast"; hud(run.n.floor ? run.n.lab.wait : "TAP THE WATER TO CAST"); } };
      nb.classList.add("stick"); p.appendChild(nb); hud(""); requestAnimationFrame(() => { // scroll just enough to show the result above the sticky button, never past its top
        const r = p.querySelector(".opt.right") || nb, need = p.scrollHeight - p.clientHeight;
        p.scrollTo({ top: Math.max(0, Math.min(need, r.offsetTop - 8)), behavior: "smooth" }); });
    }
  }

  function die() {
    mode = "home"; bob = null; $("hud").hidden = true; $("msg").textContent = ""; sfx.boss(); sfx.tommy();
    const [title, text] = pickOne(DEATHS); scene(DEATH_ART[title], "shake");
    show(`<h1 class="dead">YOU GOT WHACKED</h1><div class="big dead">${title}</div><p class="say">${text}</p><div class="first">${studyList(run.missed)}</div>
      <button class="go" id="again">TRY ${run.n.name.split(" ·")[0].toUpperCase()} AGAIN</button><button class="link" id="dock">◀ TITLE</button>
      <details class="why2"><summary>WHY? TAP TO SEE ▾</summary><div><p class="sub">3 misses in a row. The day starts over; today's tips are lost.</p><p class="sub">${(([w, l]) => CAST[w] + ": \"" + l + "\"")(pickOne(EULOGY))}</p></div></details>`);
    $("panel").classList.add("ko");
    on("again", () => start(run.n, false)); on("dock", home);
  }
  function end() {
    mode = "home"; bob = null; $("hud").hidden = true; $("msg").textContent = "";
    const passed = run.right >= need(), story = !run.practice && st.night < NIGHTS.length;
    run.tips = payout(run);
    if (!run.practice) st.streak = bumpStreak(st.streak, dayKey());
    st.days = (st.days || 0) + 1; st.tips += run.tips; st.cash += run.tips; st.best = Math.max(st.best, run.tips); st.bestCombo = Math.max(st.bestCombo, run.best);
    if (story && passed) st.night++;
    save();
    const summary = () => {
      const pct = run.right / casts(), stars = !passed ? 0 : pct >= 0.9 ? 3 : pct >= 0.75 ? 2 : 1;
      show(`<h1>${run.practice ? "PRACTICE DONE" : passed ? "SHIFT CLEARED" : "ROUGH NIGHT"}</h1><div class="stars">${[0, 1, 2].map((i) => `<i class="${i < stars ? "lit" : ""}" style="animation-delay:${0.25 + i * 0.3}s">★</i>`).join("")}</div>
        <p class="sub">${run.right}/${casts()} landed · best streak ${run.best}</p><div class="got">${(run.got || []).map((src, i) => `<img src="${src}" alt="" style="animation-delay:${1.1 + i * 0.08}s">`).join("")}</div>${story && passed ? CREW.filter((c) => c.day === st.night).map((c) => `<p class="newcard">NEW CREW CARD: ${CAST[c.who]}</p>`).join("") : ""}
        <div class="big" id="tipct">$0</div><p class="sub">${run.practice ? "practice pays no tips" : run.tips >= st.best ? "NEW BEST SHIFT!" : "best shift: $" + st.best} · $${st.cash} to spend</p>
        <div class="goal"><span>THIS SHIFT: ${run.right} RIGHT</span>${pips(Math.min(run.right, GOAL))}</div>${goalHtml()}<div class="bars">${bars()}</div><div class="row pin"><button class="btn" id="shop">TACKLE SHOP</button><button class="go" id="dock">CONTINUE ▶</button></div>${studyList(run.missed)}`);
      on("shop", shop); on("dock", home);
      [0, 1, 2].slice(0, stars).forEach((i) => tone(660 + i * 220, 0.18, "triangle", 0.06, 1.2, 0.25 + i * 0.3));
      const el = $("tipct"), t0 = performance.now() + 900, dur = Math.min(1600, 300 + run.tips * 12);
      const tick = (now) => { if (!el.isConnected) return; const k = Math.max(0, Math.min(1, (now - t0) / dur)), v = Math.round(run.tips * (1 - Math.pow(1 - k, 3)));
        if (el.textContent !== "$" + v) { el.textContent = "$" + v; if (k > 0 && k < 1) tone(1200 + (v % 7) * 60, 0.02, "square", 0.015); }
        if (k < 1) requestAnimationFrame(tick); else { sfx.cash(); el.classList.add("done"); } };
      requestAnimationFrame(tick);
    };
    const finale = () => {
      const fish = Object.values(st.caught).reduce((a, b) => a + b, 0), sp = SPECIALS[st.days % SPECIALS.length];
      scene("sc-apron"); // art behind the card, not the old backdrop
      show(`<h1>YOU'RE A SERVER AGAIN</h1><div class="vcard"><img src="img/crew-vinny.webp" alt=""><p class="newcard">NEW CARD: ${CAST.vinny}</p></div>
        <div class="big">$${st.tips}</div><p class="sub">total tips · ${fish} fish · ${st.days} shifts</p>
        <button class="go" id="dock">BACK ON THE FLOOR ▶</button><button class="link" id="shop">Tackle shop</button>`);
      on("shop", shop); on("dock", home);
    };
    if (run.practice) return summary();
    if (story && passed && st.night === NIGHTS.length) return talk(run.n.win, finale);
    talk(passed ? run.n.win : [["note", run.n.floor ? `Only ${run.right} tables turned. You needed ${need()}. The VIP is unimpressed. Again.` : `The ice chest has ${run.right} fish. You needed ${need()}. You eat bait for dinner. Again.`], ["sal", "(from the bar) Mr. Vinny is disappointed. Do the day over."], ["you", "Certainly. Right away."]], summary);
  }

  cv.addEventListener("pointerdown", (e) => {
    const x = (e.clientX * PW) / innerWidth, y = (e.clientY * PH) / innerHeight;
    if (mode === "cast" && y < dockY) cast(x, Math.min(y, dockY - 24)); // anywhere above the dock casts; the bobber lands on the water
    else if (mode === "bite") reel();
    else if (mode === "reel") reelTap();
  });
  addEventListener("pointerdown", warm, true); // every tap: cheap, and it wakes audio a phone put to sleep
  addEventListener("resize", resize);
  resize(); home(); requestAnimationFrame(frame);
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
