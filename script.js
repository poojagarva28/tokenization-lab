{
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const vis = (s) =>
    esc(s)
      .replace(/\t/g, '<i class="w">→</i>')
      .replace(/\n/g, '<i class="w">↵</i>')
      .replace(
        / {2,}/g,
        (m) => '<i class="w">' + "·".repeat(m.length) + "</i>",
      );
  const low = (t) => t.toLowerCase();

  const P = [
    { l: "HTML & emoji", s: "<b>The Café's Wi-Fi was RUNNING slowly!!</b> 😩" },
    {
      l: "Grammar forms",
      s: "Studies show the children were running better races than the unhappy mice.",
    },
    { l: "Slang & typos", s: "u r gr8 btw, I recieve ur msg b4 2moro lol 😂" },
    {
      l: "URLs & codes",
      s: "Email hello@example.com or visit https://example.com/docs about the PowerShot SD500 laptop.",
    },
    {
      l: "Multilingual",
      s: "J'adore l'été! The Fußballspieler flew to São Paulo.",
    },
    { l: "Stopword trap", s: "To be or not to be, that is the question." },
    {
      l: "Unicode tricks",
      s: "Find the ﬁnest ＴＶ deals:\t  ½ off big screens :)",
    },
    {
      l: "Numbers & symbols",
      s: "I can't believe the U.S.A. team scored 1,000 points & won twenty games! Call 555-123-4567.",
    },
    {
      l: "Repeats & phrases",
      s: "The quick brown fox jumps over the lazy dog's sunflower and the dog jumps again.",
    },
  ];

  /* character filters */
  const stripHtml = (s) => {
    const d = new DOMParser().parseFromString(
      s.replace(/<[^>]*>/g, " "),
      "text/html",
    );
    return d.body.textContent || "";
  };
  const MAP = [
    ["&", " and "],
    ["½", "1/2"],
    ["⁄", "/"],
    [":)", " _smile_ "],
    [":(", " _sad_ "],
    ["♥", " heart "],
    ["€", " EUR "],
    ["™", ""],
  ];
  const mapChars = (s) => MAP.reduce((a, [f, t]) => a.split(f).join(t), s);
  const phoneRx = (s) =>
    s.replace(/\b(\d{3})[-.\s](\d{3})[-.\s](\d{4})\b/g, "$1$2$3");
  const wsClean = (s) => s.replace(/\s+/g, " ").trim();

  /* tokenizers */
  const STD =
    /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*|[\p{L}\p{M}\p{N}]+(?:(?:['’]|\.(?=[\p{L}\p{N}])|,(?=\p{N}))[\p{L}\p{M}\p{N}]+)*/gu;
  const stdTok = (s) => s.match(STD) || [];
  const wsTok = (s) => s.split(/\s+/).filter(Boolean);
  const urlTok = (s) => {
    const out = [],
      re = /https?:\/\/[^\s<>"]+|www\.[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
    let last = 0,
      m;
    while ((m = re.exec(s))) {
      out.push(
        ...stdTok(s.slice(last, m.index)),
        m[0].replace(/[.,!?;:)]+$/, ""),
      );
      last = m.index + m[0].length;
    }
    out.push(...stdTok(s.slice(last)));
    return out;
  };
  const sentTok = (s) => {
    try {
      if (Intl.Segmenter)
        return [
          ...new Intl.Segmenter("en", { granularity: "sentence" }).segment(s),
        ]
          .map((x) => x.segment.trim())
          .filter(Boolean);
    } catch (e) {}
    return s.split(/(?<=[.!?])\s+/).filter(Boolean);
  };
  const TOKS = { standard: stdTok, whitespace: wsTok, url: urlTok };

  /* Porter stemmer */
  const stem = (() => {
    const s2 = {
      ational: "ate",
      tional: "tion",
      enci: "ence",
      anci: "ance",
      izer: "ize",
      bli: "ble",
      alli: "al",
      entli: "ent",
      eli: "e",
      ousli: "ous",
      ization: "ize",
      ation: "ate",
      ator: "ate",
      alism: "al",
      iveness: "ive",
      fulness: "ful",
      ousness: "ous",
      aliti: "al",
      iviti: "ive",
      biliti: "ble",
      logi: "log",
    };
    const s3 = {
      icate: "ic",
      ative: "",
      alize: "al",
      iciti: "ic",
      ical: "ic",
      ful: "",
      ness: "",
    };
    const c = "[^aeiou]",
      v = "[aeiouy]",
      C = c + "[^aeiouy]*",
      V = v + "[aeiou]*";
    const mgr0 = new RegExp("^(" + C + ")?" + V + C),
      meq1 = new RegExp("^(" + C + ")?" + V + C + "(" + V + ")?$"),
      mgr1 = new RegExp("^(" + C + ")?" + V + C + V + C),
      sv = new RegExp("^(" + C + ")?" + v),
      cvc = new RegExp("^" + C + v + "[^aeiouwxy]$");
    return (w) => {
      if (w.length < 3) return w;
      let fp, st;
      const y = w[0] === "y";
      if (y) w = "Y" + w.slice(1);
      if (/^(.+?)(ss|i)es$/.test(w)) w = w.replace(/^(.+?)(ss|i)es$/, "$1$2");
      else if (/^(.+?)([^s])s$/.test(w))
        w = w.replace(/^(.+?)([^s])s$/, "$1$2");
      if ((fp = /^(.+?)eed$/.exec(w))) {
        if (mgr0.test(fp[1])) w = w.slice(0, -1);
      } else if ((fp = /^(.+?)(ed|ing)$/.exec(w)) && sv.test(fp[1])) {
        w = fp[1];
        if (/(at|bl|iz)$/.test(w)) w += "e";
        else if (/([^aeiouylsz])\1$/.test(w)) w = w.slice(0, -1);
        else if (cvc.test(w)) w += "e";
      }
      if ((fp = /^(.+?)y$/.exec(w)) && sv.test(fp[1])) w = fp[1] + "i";
      if (
        (fp =
          /^(.+?)(ational|tional|enci|anci|izer|bli|alli|entli|eli|ousli|ization|ation|ator|alism|iveness|fulness|ousness|aliti|iviti|biliti|logi)$/.exec(
            w,
          )) &&
        mgr0.test(fp[1])
      )
        w = fp[1] + s2[fp[2]];
      if (
        (fp = /^(.+?)(icate|ative|alize|iciti|ical|ful|ness)$/.exec(w)) &&
        mgr0.test(fp[1])
      )
        w = fp[1] + s3[fp[2]];
      if (
        (fp =
          /^(.+?)(al|ance|ence|er|ic|able|ible|ant|ement|ment|ent|ou|ism|ate|iti|ous|ive|ize)$/.exec(
            w,
          ))
      ) {
        if (mgr1.test(fp[1])) w = fp[1];
      } else if ((fp = /^(.+?)(s|t)(ion)$/.exec(w))) {
        st = fp[1] + fp[2];
        if (mgr1.test(st)) w = st;
      }
      if ((fp = /^(.+?)e$/.exec(w))) {
        st = fp[1];
        if (mgr1.test(st) || (meq1.test(st) && !cvc.test(st))) w = st;
      }
      if (/ll$/.test(w) && mgr1.test(w)) w = w.slice(0, -1);
      if (y) w = "y" + w.slice(1);
      return w;
    };
  })();

  /* small dictionaries */
  const STOP = new Set(
    "a an and are as at be but by for if in into is it its no not of on or such that the their then there these they this to was will with i me my we our you your he she him her his were been has have had do does did so than too very can just from up out about over again what which who am".split(
      " ",
    ),
  );
  const IRR = {
    was: "be",
    were: "be",
    is: "be",
    are: "be",
    am: "be",
    been: "be",
    being: "be",
    has: "have",
    had: "have",
    did: "do",
    does: "do",
    done: "do",
    went: "go",
    gone: "go",
    ran: "run",
    better: "good",
    best: "good",
    worse: "bad",
    worst: "bad",
    mice: "mouse",
    children: "child",
    feet: "foot",
    teeth: "tooth",
    geese: "goose",
    men: "man",
    women: "woman",
    people: "person",
    ate: "eat",
    eaten: "eat",
    saw: "see",
    seen: "see",
    bought: "buy",
    made: "make",
    said: "say",
    took: "take",
    came: "come",
    got: "get",
    gave: "give",
    knew: "know",
    thought: "think",
    found: "find",
    flew: "fly",
    flown: "fly",
    won: "win",
    wrote: "write",
    written: "write",
  };
  const ESTEM = new Set(
    "mak tak writ driv com giv lov hav us mov liv danc chang receiv creat clos hop shar sav serv smil vot scor".split(
      " ",
    ),
  );
  const KEEP = new Set(
    "need speed feed seed thing king sing ring bring spring string during nothing something anything everything morning evening red bed shed wed hundred sacred naked ceiling building this his bus news".split(
      " ",
    ),
  );
  const lemma = (t) => {
    const l = low(t);
    if (!/^\p{L}+$/u.test(l)) return t;
    if (IRR[l]) return IRR[l];
    if (KEEP.has(l)) return l;
    let m;
    if (l.length > 4 && /ie[sd]$/.test(l)) return l.slice(0, -3) + "y";
    if ((m = l.match(/^(.{2,}?)(ing|ed)$/))) {
      const s = m[1];
      if (!/[aeiouy]/.test(s)) return l;
      if (/([^aeiouylsz])\1$/.test(s)) return s.slice(0, -1);
      return ESTEM.has(s) ? s + "e" : s;
    }
    if (/(sses|xes|ches|shes|zes)$/.test(l)) return l.slice(0, -2);
    if (l.length > 3 && /s$/.test(l) && !/(ss|us|is)$/.test(l))
      return l.slice(0, -1);
    return l;
  };
  const SPECIAL = {
    ß: "ss",
    æ: "ae",
    Æ: "AE",
    ø: "o",
    Ø: "O",
    œ: "oe",
    Œ: "OE",
    ł: "l",
    Ł: "L",
    đ: "d",
    Đ: "D",
    ı: "i",
  };
  const deacc = (t) =>
    t
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[ßæÆøØœŒłŁđĐı]/g, (c) => SPECIAL[c]);
  const SYN = {};
  [
    ["laptop", "notebook"],
    ["tv", "television"],
    ["car", "automobile"],
    ["quick", "fast", "rapid"],
    ["big", "large", "huge"],
    ["buy", "purchase"],
    ["phone", "mobile", "smartphone"],
    ["movie", "film"],
    ["happy", "glad"],
    ["unhappy", "sad"],
    ["cheap", "affordable"],
    ["email", "mail"],
    ["cafe", "coffeeshop"],
    ["usa", "america"],
    ["wifi", "wireless"],
    ["jumps", "leaps"],
    ["dog", "hound"],
    ["team", "squad"],
    ["studies", "research"],
    ["deals", "offers"],
    ["screens", "displays"],
    ["games", "matches"],
    ["fox", "vixen"],
  ].forEach((g) => g.forEach((w) => (SYN[w] = g.filter((x) => x !== w))));
  const SPELL = {
    recieve: "receive",
    teh: "the",
    definately: "definitely",
    seperate: "separate",
    occured: "occurred",
    wierd: "weird",
    untill: "until",
    becuase: "because",
    tommorow: "tomorrow",
    accomodate: "accommodate",
    beleive: "believe",
    goverment: "government",
    enviroment: "environment",
    wich: "which",
    adress: "address",
    thier: "their",
  };
  const SLANG = {
    u: "you",
    r: "are",
    ur: "your",
    gr8: "great",
    b4: "before",
    pls: "please",
    plz: "please",
    thx: "thanks",
    idk: "i do not know",
    btw: "by the way",
    lol: "laughing out loud",
    omg: "oh my god",
    ty: "thank you",
    imo: "in my opinion",
    "2day": "today",
    "2moro": "tomorrow",
    msg: "message",
    bc: "because",
    cuz: "because",
    gonna: "going to",
    wanna: "want to",
  };
  const CONTR = {
    "won't": "will not",
    "can't": "can not",
    "shan't": "shall not",
    "let's": "let us",
    "i'm": "i am",
    "it's": "it is",
    "that's": "that is",
    "he's": "he is",
    "she's": "she is",
    "what's": "what is",
    "there's": "there is",
  };
  const NUMW = {
    zero: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
    hundred: 100,
    thousand: 1000,
    million: 1000000,
  };
  const EMO = {
    "😍": "heart_eyes",
    "😂": "joy",
    "😩": "weary",
    "👍": "thumbs_up",
    "❤": "red_heart",
    "🔥": "fire",
    "😊": "smile",
    "🙏": "folded_hands",
    "🎉": "party",
    "😭": "sob",
    "🤔": "thinking",
    "🍕": "pizza",
    "☕": "coffee",
    "😀": "grin",
    "😢": "cry",
    "✅": "check",
    "🚀": "rocket",
    "💯": "hundred",
  };
  const PARTS = new Set(
    "fuß fuss ball spieler haus tür schlüssel kinder garten hand schuh auto bahn sun flower foot rain coat book store key board note base fire man work shop play ground water fall bed room class home page cup cake butter fly sea shell side walk light house sky line post card black bird head phone".split(
      " ",
    ),
  );
  const dsplit = (w) => {
    if (PARTS.has(w)) return [w];
    for (let i = w.length - 2; i >= 2; i--) {
      const a = w.slice(0, i);
      if (!PARTS.has(a)) continue;
      const r = w.slice(i);
      let rest = dsplit(r);
      if (!rest && r[0] === "s") rest = dsplit(r.slice(1));
      if (rest) return [a, ...rest];
    }
    return null;
  };
  const sdx = (w) => {
    const s = deacc(w)
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
    if (!s) return "";
    const k = {
      B: 1,
      F: 1,
      P: 1,
      V: 1,
      C: 2,
      G: 2,
      J: 2,
      K: 2,
      Q: 2,
      S: 2,
      X: 2,
      Z: 2,
      D: 3,
      T: 3,
      L: 4,
      M: 5,
      N: 5,
      R: 6,
    };
    let o = s[0],
      p = k[s[0]] || 0;
    for (let i = 1; i < s.length && o.length < 4; i++) {
      const d = k[s[i]] || 0;
      if (d && d !== p) o += d;
      if (s[i] !== "H" && s[i] !== "W") p = d;
    }
    return o.padEnd(4, "0");
  };
  const PRE = [
    "under",
    "inter",
    "over",
    "anti",
    "dis",
    "mis",
    "non",
    "pre",
    "sub",
    "un",
    "re",
  ];
  const SUF = [
    "ization",
    "ations",
    "ation",
    "ness",
    "ment",
    "ings",
    "ing",
    "ers",
    "er",
    "est",
    "ful",
    "less",
    "able",
    "ible",
    "ies",
    "ly",
    "ed",
    "s",
  ];
  const wp = (w) => {
    let l = low(w);
    if (l.length < 6 || !/^\p{L}+$/u.test(l)) return [w];
    const o = [],
      sf = [];
    const p = PRE.find((x) => l.startsWith(x) && l.length - x.length >= 4);
    if (p) {
      o.push(p);
      l = l.slice(p.length);
    }
    let f;
    while (
      sf.length < 2 &&
      (f = SUF.find((x) => l.endsWith(x) && l.length - x.length >= 3))
    ) {
      sf.unshift(f);
      l = l.slice(0, -f.length);
    }
    const r = [...o, l, ...sf];
    return r.length > 1 ? r.map((x, i) => (i ? "##" + x : x)) : [w];
  };

  /* token filters: token -> string | array | null */
  const FN = {
    punct: (t) =>
      t.replace(
        /^[^\p{L}\p{N}\p{Extended_Pictographic}]+|[^\p{L}\p{N}\p{Extended_Pictographic}]+$/gu,
        "",
      ) || null,
    contr: (t) => {
      const l = low(t).replace(/’/g, "'");
      let r = CONTR[l];
      if (!r) {
        const m = l.match(/^(\p{L}+)(n't|'re|'ve|'ll|'d)$/u);
        if (m)
          r =
            m[1] +
            " " +
            {
              "n't": "not",
              "'re": "are",
              "'ve": "have",
              "'ll": "will",
              "'d": "would",
            }[m[2]];
      }
      return r ? r.split(" ") : t;
    },
    poss: (t) => t.replace(/['’]s$/i, "") || t,
    elision: (t) =>
      t.replace(
        /^(?:l|d|j|m|n|s|t|c|qu|jusqu|lorsqu|puisqu)['’](?=\p{L})/iu,
        "",
      ),
    delim: (t) => {
      const p = t
        .split(
          /[-_]+|(?<=\p{Ll})(?=\p{Lu})|(?<=\p{L})(?=\p{N})|(?<=\p{N})(?=\p{L})/u,
        )
        .filter(Boolean);
      if (p.length < 2) return t;
      return /[-_]/.test(t) ? [...p, p.join("")] : p;
    },
    acro: (t) =>
      /^(?:\p{L}\.){2,}\p{L}?\.?$/u.test(t) ? low(t.replace(/\./g, "")) : t,
    lower: (t) => low(t),
    fold: (t) => t.toUpperCase().toLowerCase(),
    accent: (t) => deacc(t),
    slang: (t) => {
      const r = SLANG[low(t)];
      return r ? r.split(" ") : t;
    },
    spell: (t) => SPELL[low(t)] || t,
    emoji: (t) =>
      /\p{Extended_Pictographic}/u.test(t)
        ? EMO[t.replace(/️/g, "")] || null
        : t,
    stop: (t) => (STOP.has(low(t)) ? null : t),
    num: (t) => {
      const l = low(t);
      if (l in NUMW) return String(NUMW[l]);
      if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return t.replace(/,/g, "");
      const o = l.match(/^(\d+)(st|nd|rd|th)$/);
      return o ? o[1] : t;
    },
    lemma: (t) => lemma(t),
    stem: (t) => (/^[a-z]+$/i.test(t) ? stem(low(t)) : t),
    syn: (t) => {
      const g = SYN[deacc(low(t))];
      return g ? [t, ...g] : t;
    },
    decomp: (t) => {
      const l = low(t);
      if (l.length < 7) return t;
      const p = dsplit(l);
      return p && p.length > 1 ? [t, ...p] : t;
    },
    phon: (t) => (/\p{L}/u.test(t) ? sdx(t) || t : t),
    len: (t) => {
      const n = [...t].length;
      return n < 2 || n > 20 ? null : t;
    },
  };
  const mkUniq = () => {
    const seen = new Set();
    return (t) => {
      const k = low(t);
      if (seen.has(k)) return null;
      seen.add(k);
      return t;
    };
  };
  const fnFor = (id) => (id === "uniq" ? mkUniq() : FN[id]);

  const applyMap = (toks, fn) => {
    const items = [],
      out = [];
    for (const t of toks) {
      let r = fn(t);
      if (r == null || r === "") {
        items.push({ t, k: "r" });
        continue;
      }
      if (!Array.isArray(r)) r = [r];
      r = r.filter((x) => x !== "");
      if (!r.length) {
        items.push({ t, k: "r" });
        continue;
      }
      r.forEach((x, i) => {
        out.push(x);
        items.push(
          i
            ? { t: x, k: "a" }
            : x === t
              ? { t: x, k: "s" }
              : { t: x, k: "c", o: t },
        );
      });
    }
    return { items, out };
  };
  const chip = (i) =>
    i.k === "c"
      ? `<span class="tk c"><span class="o">${esc(i.o)}</span>${esc(i.t)}</span>`
      : `<span class="tk ${i.k}">${i.k === "a" ? "+" : ""}${esc(i.t)}</span>`;
  const chips = (items) =>
    items.length
      ? `<div class="toks">${items.map(chip).join("")}</div>`
      : '<span class="nc">No tokens</span>';

  /* pipeline definition */
  const CHAR = [
    { id: "html", n: "Strip HTML", f: stripHtml },
    { id: "nfkc", n: "Unicode NFKC", f: (s) => s.normalize("NFKC") },
    { id: "map", n: "Character map", f: mapChars },
    { id: "rx", n: "Pattern replace", f: phoneRx },
    { id: "ws", n: "Whitespace cleanup", f: wsClean },
  ];
  const FILT = [
    ["punct", "Remove punctuation"],
    ["contr", "Expand contractions"],
    ["poss", "Remove possessives"],
    ["elision", "Remove elisions"],
    ["delim", "Split word parts"],
    ["acro", "Normalize acronyms"],
    ["lower", "Lowercase"],
    ["fold", "Case fold"],
    ["accent", "Fold accents"],
    ["slang", "Expand slang"],
    ["spell", "Fix spelling"],
    ["emoji", "Describe emoji"],
    ["stop", "Remove stopwords"],
    ["num", "Normalize numbers"],
    ["lemma", "Lemmatize"],
    ["stem", "Stem (Porter)"],
    ["syn", "Add synonyms"],
    ["decomp", "Split compounds"],
    ["phon", "Phonetic code"],
    ["len", "Length filter"],
    ["uniq", "Remove duplicates"],
  ];
  const DEF = {
    html: 1,
    nfkc: 1,
    map: 0,
    rx: 0,
    ws: 1,
    tok: "standard",
    punct: 0,
    contr: 0,
    poss: 1,
    elision: 0,
    delim: 0,
    acro: 0,
    lower: 1,
    fold: 0,
    accent: 1,
    slang: 0,
    spell: 0,
    emoji: 0,
    stop: 1,
    num: 0,
    lemma: 0,
    stem: 1,
    syn: 0,
    decomp: 0,
    phon: 0,
    len: 0,
    uniq: 0,
  };

  const run = (text, cfg) => {
    let s = text;
    const rows = {};
    for (const c of CHAR) {
      if (cfg[c.id]) {
        const b = s;
        s = c.f(s);
        rows[c.id] = { text: s, ch: s !== b };
      }
    }
    let toks = TOKS[cfg.tok](s);
    rows.tok = { items: toks.map((t) => ({ t, k: "s" })) };
    for (const [id] of FILT) {
      if (cfg[id]) {
        const r = applyMap(toks, fnFor(id));
        toks = r.out;
        rows[id] = { items: r.items };
      }
    }
    return { rows, toks };
  };

  /* catalog */
  const pair = (b, a) => ({
    h: `<div class="pair"><span class="lb">Before</span><code>${vis(b) || " "}</code><span class="lb">After</span><code class="${a !== b ? "ch" : ""}">${vis(a) || " "}</code></div>`,
    ch: a !== b,
  });
  const mc = (toks, fn) => {
    const r = applyMap(toks, fn);
    return { h: chips(r.items), ch: r.items.some((i) => i.k !== "s") };
  };
  const tc = (list) => ({
    h:
      chips(list.map((t) => ({ t, k: "s" }))) +
      `<span class="sm">${list.length} tokens</span>`,
    ch: list.length > 0,
  });
  const pickWord = (c) =>
    (
      c.std
        .filter((t) => /^\p{L}+$/u.test(t))
        .sort((a, b) => b.length - a.length)[0] || ""
    )
      .toLowerCase()
      .slice(0, 12);
  const ng = (c, f) => {
    const w = pickWord(c);
    if (!w)
      return { h: '<span class="sm">No words to split yet.</span>', ch: false };
    return {
      h:
        `<p class="sm">From the longest word, <code>${esc(w)}</code></p>` +
        chips(f(w).map((t) => ({ t, k: "s" }))),
      ch: true,
    };
  };
  const T = [
    [
      "char",
      "html",
      "Strip HTML",
      "Removes tags and turns entities like &amp; back into characters.",
      "`<p>Hello &amp; welcome</p>` → `Hello & welcome`",
      0,
      (c) => pair(c.raw, stripHtml(c.raw)),
    ],
    [
      "char",
      "nfkc",
      "Unicode normalization (NFKC)",
      "Turns look-alike characters such as ligatures and full-width letters into one standard form.",
      "`ﬁle` → `file`, `ＡＢＣ` → `ABC`",
      6,
      (c) => pair(c.raw, c.raw.normalize("NFKC")),
    ],
    [
      "char",
      "map",
      "Character mapping",
      "Swaps symbols for words or simpler characters using a lookup table.",
      "`&` → `and`, `:)` → `_smile_`",
      6,
      (c) => pair(c.raw, mapChars(c.raw)),
    ],
    [
      "char",
      "rx",
      "Pattern (regex) replace",
      "Rewrites text that matches a pattern. Here, phone numbers lose their dashes.",
      "`555-123-4567` → `5551234567`",
      7,
      (c) => pair(c.raw, phoneRx(c.raw)),
    ],
    [
      "char",
      "ws",
      "Whitespace normalization",
      "Collapses tabs, newlines and repeated spaces into single spaces.",
      "`hello···↵ world` → `hello world`",
      6,
      (c) => pair(c.raw, wsClean(c.raw)),
    ],
    [
      "tok",
      "whitespace",
      "Whitespace tokenizer",
      "Splits only on spaces, so punctuation stays glued to words.",
      "`Hello, world!` → `Hello,` `world!`",
      0,
      (c) => tc(wsTok(c.base)),
    ],
    [
      "tok",
      "standard",
      "Standard tokenizer",
      "Splits on word boundaries and drops punctuation. The usual default.",
      "`Hello, world!` → `Hello` `world`",
      0,
      (c) => tc(c.std),
    ],
    [
      "tok",
      "sentence",
      "Sentence tokenizer",
      "Splits text into whole sentences instead of words.",
      "`Hi. How are you?` → `Hi.` `How are you?`",
      4,
      (c) => tc(sentTok(c.base)),
    ],
    [
      "tok",
      "url",
      "URL and email aware",
      "Keeps links and email addresses as single tokens.",
      "`mail a@x.com` → `mail` `a@x.com`",
      3,
      (c) => tc(urlTok(c.base)),
    ],
    [
      "tok",
      "cng",
      "Character n-grams",
      "Overlapping chunks of n characters (here n = 3). Helps fuzzy matching and typos.",
      "`cat` with n = 2 → `ca` `at`",
      1,
      (c) =>
        ng(c, (w) =>
          w.length < 3
            ? [w]
            : [...Array(w.length - 2)].map((_, i) => w.slice(i, i + 3)),
        ),
    ],
    [
      "tok",
      "edge",
      "Edge n-grams",
      "Every prefix of a word. This powers search-as-you-type.",
      "`react` → `r` `re` `rea` `reac` `react`",
      1,
      (c) => ng(c, (w) => [...w].map((_, i) => w.slice(0, i + 1))),
    ],
    [
      "tok",
      "shingle",
      "Shingles (word n-grams)",
      "Pairs of neighbouring words, so phrases can match as a unit.",
      "`new york city` → `new york` `york city`",
      8,
      (c) => {
        const w = c.std.filter((t) => /[\p{L}\p{N}]/u.test(t)).map(low);
        const s = w
          .slice(0, -1)
          .map((x, i) => x + " " + w[i + 1])
          .slice(0, 14);
        return s.length
          ? tc(s)
          : {
              h: '<span class="sm">Needs at least two words.</span>',
              ch: false,
            };
      },
    ],
    [
      "tok",
      "subword",
      "Subword pieces (BPE / WordPiece)",
      "How language models split rare words into known pieces. Simplified here; real models learn the pieces from data.",
      "`unhappiness` → `un` `##happi` `##ness`",
      1,
      (c) => {
        const items = [];
        for (const t of c.std) {
          const p = wp(t);
          p.forEach((x, i) =>
            items.push(
              i
                ? { t: x, k: "a" }
                : p.length > 1
                  ? { t: x, k: "c", o: t }
                  : { t: x, k: "s" },
            ),
          );
        }
        return { h: chips(items), ch: items.some((i) => i.k !== "s") };
      },
    ],
    [
      "filt",
      "lower",
      "Lowercasing",
      "Makes every letter lowercase so case no longer matters.",
      "`Apple iPhone` → `apple iphone` (but `US` becomes `us`)",
      0,
      (c) => mc(c.std, FN.lower),
    ],
    [
      "filt",
      "fold",
      "Case folding",
      "A stronger lowercase that also handles special letters.",
      "`Straße` → `strasse`",
      4,
      (c) => mc(c.std, FN.fold),
    ],
    [
      "filt",
      "stop",
      "Stopword removal",
      "Drops very common words that carry little meaning.",
      "`the cat is on the mat` → `cat` `mat`",
      5,
      (c) => mc(c.std, FN.stop),
    ],
    [
      "filt",
      "stem",
      "Stemming (Porter)",
      "Chops word endings by rule. Fast, but the result may not be a real word.",
      "`running` → `run`, `studies` → `studi`",
      1,
      (c) => mc(c.low, FN.stem),
    ],
    [
      "filt",
      "lemma",
      "Lemmatization",
      "Finds the dictionary form using grammar, including irregular words.",
      "`studies` → `study`, `better` → `good`",
      1,
      (c) => mc(c.low, FN.lemma),
    ],
    [
      "filt",
      "punct",
      "Punctuation removal",
      "Strips punctuation left on tokens by a whitespace tokenizer.",
      "`wow!!` → `wow`",
      0,
      (c) => mc(wsTok(c.base), FN.punct),
    ],
    [
      "filt",
      "accent",
      "Accent folding (ASCII folding)",
      "Removes accents and marks so plain letters match.",
      "`café` → `cafe`, `naïve` → `naive`",
      4,
      (c) => mc(c.std, FN.accent),
    ],
    [
      "filt",
      "syn",
      "Synonym expansion",
      "Adds words that mean the same thing so either one matches.",
      "`laptop` → `laptop` `notebook`",
      3,
      (c) => mc(c.low, FN.syn),
    ],
    [
      "filt",
      "poss",
      "Possessive removal",
      "Strips the trailing apostrophe-s.",
      "`John's` → `John`",
      0,
      (c) => mc(c.std, FN.poss),
    ],
    [
      "filt",
      "contr",
      "Contraction expansion",
      "Expands short forms into full words.",
      "`don't` → `do` `not`",
      7,
      (c) => mc(c.std, FN.contr),
    ],
    [
      "filt",
      "elision",
      "Elision removal",
      "Drops French and Italian article prefixes.",
      "`l'avion` → `avion`",
      4,
      (c) => mc(c.std, FN.elision),
    ],
    [
      "filt",
      "delim",
      "Word delimiter splitting",
      "Splits on hyphens, case changes and letter-digit borders, and keeps a joined copy.",
      "`wi-fi` → `wi` `fi` `wifi`; `SD500` → `SD` `500`",
      3,
      (c) => mc(wsTok(c.base).map(FN.punct).filter(Boolean), FN.delim),
    ],
    [
      "filt",
      "decomp",
      "Decompounding",
      "Splits long compound words into the parts a dictionary knows.",
      "`Fußballspieler` → `fuß` `ball` `spieler`",
      4,
      (c) => mc(c.std, FN.decomp),
    ],
    [
      "filt",
      "acro",
      "Acronym normalization",
      "Makes dotted and undotted acronyms the same token.",
      "`U.S.A.` → `usa`",
      7,
      (c) => mc(c.std, FN.acro),
    ],
    [
      "filt",
      "num",
      "Number normalization",
      "Writes numbers one consistent way.",
      "`1,000` → `1000`, `twenty` → `20`",
      7,
      (c) => mc(c.std, FN.num),
    ],
    [
      "filt",
      "spell",
      "Spelling correction",
      "Fixes known typos. Real systems also use edit distance against a big dictionary.",
      "`recieve` → `receive`",
      2,
      (c) => mc(c.std, FN.spell),
    ],
    [
      "filt",
      "slang",
      "Slang and text-speak",
      "Expands informal shorthand into standard words.",
      "`u r gr8` → `you are great`",
      2,
      (c) => mc(c.std, FN.slang),
    ],
    [
      "filt",
      "phon",
      "Phonetic encoding (Soundex)",
      "Turns words into sound codes so names spelled differently still match.",
      "`Smith` and `Smyth` → `S530`",
      8,
      (c) => mc(c.std, FN.phon),
    ],
    [
      "filt",
      "emoji",
      "Emoji handling",
      "Turns emoji into words, or removes the ones it does not know.",
      "`😍` → `heart_eyes`",
      2,
      (c) => mc(c.std, FN.emoji),
    ],
    [
      "filt",
      "len",
      "Length filtering",
      "Keeps tokens of 2 to 20 characters and drops the rest.",
      "single letters and long junk strings are dropped",
      2,
      (c) => mc(c.std, FN.len),
    ],
    [
      "filt",
      "uniq",
      "Duplicate removal",
      "Keeps only the first copy of each token.",
      "`run run fast` → `run` `fast`",
      8,
      (c) => mc(c.std, mkUniq()),
    ],
  ];

  /* state */
  const KEY = "tokenization-lab-v1";
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch (e) {}
  const cfg = Object.assign({}, DEF, saved.cfg || {});
  let grp = ["all", "char", "tok", "filt"].includes(saved.grp)
    ? saved.grp
    : "all";
  const ta = $("#txt"),
    q = $("#q");
  ta.value = typeof saved.text === "string" ? saved.text : P[0].s;
  q.value = typeof saved.q === "string" ? saved.q : "runs cafe";
  const save = () => {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ text: ta.value, cfg, q: q.value, grp }),
      );
    } catch (e) {}
  };

  /* build the line once */
  const st = (id, n, c) =>
    `<li class="st ${c}" id="row-${id}"><span class="dot" aria-hidden="true"></span><div class="nm"><span>${n}</span><button type="button" class="tg" data-id="${id}" aria-label="${n}" aria-pressed="false">OFF</button></div><div class="out" id="o-${id}"></div></li>`;
  $("#route").innerHTML =
    '<li class="gh g-clean"><b>1 · CLEAN</b><span>Character filters tidy the raw text.</span></li>' +
    CHAR.map((c) => st(c.id, c.n, "c-clean")).join("") +
    '<li class="gh g-split"><b>2 · SPLIT</b><span>The tokenizer cuts the text into tokens.</span></li><li class="st c-split" id="row-tok"><span class="dot" aria-hidden="true"></span><div class="nm"><span>Tokenizer</span></div><div class="out"><div class="seg" role="group" aria-label="Tokenizer"><button class="tkz" type="button" data-tok="standard">Standard</button><button class="tkz" type="button" data-tok="whitespace">Whitespace</button><button class="tkz" type="button" data-tok="url">URL and email aware</button></div><div id="o-tok" class="otok"></div></div></li>' +
    '<li class="gh g-re"><b>3 · RESHAPE</b><span>Token filters change, drop or add tokens.</span></li>' +
    FILT.map(([id, n]) => st(id, n, "c-re")).join("");
  $("#pres").innerHTML = P.map(
    (p, i) =>
      `<button type="button" class="pre" data-p="${i}">${esc(p.l)}</button>`,
  ).join("");
  let final = [];

  const setT = (id, on) => {
    const b = document.querySelector(`.tg[data-id="${id}"]`);
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.textContent = on ? "ON" : "OFF";
    $("#row-" + id).classList.toggle("off", !on);
  };
  const renderRoute = () => {
    const { rows, toks } = run(ta.value, cfg);
    final = toks;
    for (const c of CHAR) {
      const r = rows[c.id];
      setT(c.id, !!r);
      $("#o-" + c.id).innerHTML = r
        ? `<code class="txt">${vis(r.text) || " "}</code>${r.ch ? "" : '<span class="nc">No change</span>'}`
        : "";
    }
    document
      .querySelectorAll(".tkz")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          b.dataset.tok === cfg.tok ? "true" : "false",
        ),
      );
    const n = rows.tok.items.length;
    $("#o-tok").innerHTML =
      chips(rows.tok.items) +
      `<span class="nc">${n} ${n === 1 ? "token" : "tokens"}</span>`;
    for (const [id] of FILT) {
      const r = rows[id];
      setT(id, !!r);
      $("#o-" + id).innerHTML = r
        ? chips(r.items) +
          (r.items.every((i) => i.k === "s")
            ? '<span class="nc">No change</span>'
            : "")
        : "";
    }
    const on =
      CHAR.filter((c) => cfg[c.id]).length +
      1 +
      FILT.filter(([id]) => cfg[id]).length;
    $("#fo").innerHTML = toks.length
      ? toks.map((t) => `<span class="tk">${esc(t)}</span>`).join("")
      : "<span>Nothing left. Try switching off a step.</span>";
    $("#fio").textContent = `${n} in → ${toks.length} out · ${on} steps on`;
  };

  const renderSearch = () => {
    const qs = q.value.trim(),
      fr = $("#fr");
    if (!qs) {
      fr.innerHTML =
        '<p class="sm mt">Type a word or two to search the sentence.</p>';
      return;
    }
    const rawSet = new Set(wsTok(ta.value)),
      qr = wsTok(qs),
      rh = qr.map((t) => ({ t, k: rawSet.has(t) ? "hit" : "miss" }));
    const fs = new Set(final),
      qa = run(qs, cfg).toks,
      ah = qa.map((t) => ({ t, k: fs.has(t) ? "hit" : "miss" }));
    const sc = (a) => `${a.filter((i) => i.k === "hit").length} / ${a.length}`;
    fr.innerHTML = `<div class="mrow"><span class="lb">Exact words</span>${chips(rh)}<span class="score">${sc(rh)}</span></div><div class="mrow"><span class="lb">After the pipeline</span>${chips(ah)}<span class="score">${sc(ah)}</span></div><p class="sm mt">Yellow tokens are found in the sentence. Switch steps on or off above to see matches appear or vanish.</p>`;
  };

  const GL = { char: "CLEAN", tok: "SPLIT", filt: "RESHAPE" };
  const renderCat = () => {
    const raw = ta.value,
      base = wsClean(stripHtml(raw)),
      std = stdTok(base),
      c = { raw, base, std, low: std.map(low) };
    const G = { char: [], tok: [], filt: [] };
    for (const [g, id, name, desc, classic, demo, fn] of T) {
      const r = fn(c);
      const cl = esc(classic).replace(/`([^`]+)`/g, "<code>$1</code>");
      G[g].push(
        `<article class="card ${r.ch ? "" : "same"}" id="t-${id}"><span class="tag ${g}">${GL[g]}</span><h4>${esc(name)}</h4><p class="d">${esc(desc)}</p>${r.h}${r.ch ? "" : `<button type="button" class="try" data-p="${demo}">No change in your sentence. Try “${esc(P[demo].l)}”</button>`}<p class="cl">Classic: ${cl}</p></article>`,
      );
    }
    for (const g in G) $("#c-" + g).innerHTML = G[g].join("");
  };

  const renderGroups = () => {
    document
      .querySelectorAll(".gf")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.g === grp ? "true" : "false"),
      );
    document
      .querySelectorAll(".gsec")
      .forEach((s) => (s.hidden = grp !== "all" && s.dataset.g !== grp));
  };

  const side = $(".side");
  const grow = () => {
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + 4 + "px";
  };
  const fit = () => {
    if (innerWidth <= 920) {
      side.style.top = "";
      return;
    }
    side.style.top = Math.min(20, innerHeight - side.offsetHeight - 16) + "px";
  };
  const sideRO = new ResizeObserver(fit);
  sideRO.observe(side);
  addEventListener("resize", () => {
    grow();
    fit();
  });
  /* scroll story: growing history */
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let CH = [],
    cur = -1,
    seq = 0,
    lastFocus = null;
  const GC = {
    start: "var(--tan)",
    clean: "var(--sun)",
    split: "var(--mint)",
    reshape: "var(--cob)",
    end: "var(--tan)",
  };
  const TKN = {
    standard: "Standard tokenizer",
    whitespace: "Whitespace tokenizer",
    url: "URL and email aware",
  };
  const diff = (a, b) => {
    a = [...a];
    b = [...b];
    const n = a.length,
      m = b.length;
    if (n * m > 250000) return null;
    const L = [...Array(n + 1)].map(() => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        L[i][j] =
          a[i] === b[j]
            ? L[i + 1][j + 1] + 1
            : Math.max(L[i + 1][j], L[i][j + 1]);
    const o = [];
    let i = 0,
      j = 0;
    const push = (op, c) => {
      const l = o[o.length - 1];
      if (l && l[0] === op) l[1] += c;
      else o.push([op, c]);
    };
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        push("=", a[i]);
        i++;
        j++;
      } else if (L[i + 1][j] >= L[i][j + 1]) push("-", a[i++]);
      else push("+", b[j++]);
    }
    while (i < n) push("-", a[i++]);
    while (j < m) push("+", b[j++]);
    return o;
  };
  const SEP = ' <span class="sep">|</span> ';
  const ws = (t) =>
    esc(t).replace(/ /g, "·").replace(/\t/g, "→").replace(/\n/g, "↵");
  const dh = (a, b) => {
    const d = diff(a, b);
    if (!d)
      return `<span class="d-del">${ws(a)}</span><span class="d-ins">${ws(b)}</span>`;
    return d
      .map(([op, t]) =>
        op === "="
          ? vis(t)
          : `<span class="${op === "-" ? "d-del" : "d-ins"}">${ws(t)}</span>`,
      )
      .join("");
  };
  const tokLine = (s, list) => {
    let pos = 0,
      h = "";
    list.forEach((t, n) => {
      const i = s.indexOf(t, pos);
      const gap = i < 0 ? "" : s.slice(pos, i).replace(/\s+/g, "");
      if (gap) h += `<span class="d-del">${esc(gap)}</span>`;
      if (n) h += SEP;
      h += esc(t);
      if (i >= 0) pos = i + t.length;
    });
    const tail = s.slice(pos).replace(/\s+/g, "");
    if (tail) h += `<span class="d-del">${esc(tail)}</span>`;
    return h || '<span class="nc">No tokens</span>';
  };
  const story = (text, cfg) => {
    const ch = [];
    let s = text;
    ch.push({
      g: "start",
      name: "Your sentence",
      note: `${[...s].length} characters`,
      html: vis(s) || " ",
    });
    for (const c of CHAR) {
      if (!cfg[c.id]) continue;
      const b = s;
      s = c.f(s);
      ch.push({
        g: "clean",
        name: c.n,
        note: s === b ? "No change" : "Changes marked",
        html: (s === b ? vis(s) : dh(b, s)) || " ",
      });
    }
    const raw = TOKS[cfg.tok](s);
    let list = raw.slice();
    ch.push({
      g: "split",
      name: TKN[cfg.tok],
      note: `${list.length} ${list.length === 1 ? "token" : "tokens"}`,
      html: tokLine(s, list),
    });
    for (const [id, name] of FILT) {
      if (!cfg[id]) continue;
      const r = applyMap(list, fnFor(id));
      const nr = r.items.filter((i) => i.k === "r").length,
        nc = r.items.filter((i) => i.k === "c").length,
        na = r.items.filter((i) => i.k === "a").length;
      const parts = [];
      if (nc) parts.push(nc + " changed");
      if (nr) parts.push(nr + " removed");
      if (na) parts.push(na + " added");
      ch.push({
        g: "reshape",
        name,
        note: parts.join(" · ") || "No change",
        html:
          r.items
            .map((i) =>
              i.k === "s"
                ? esc(i.t)
                : i.k === "r"
                  ? `<span class="d-del">${esc(i.t)}</span>`
                  : i.k === "c"
                    ? dh(i.o, i.t)
                    : `<span class="d-ins">${esc(i.t)}</span>`,
            )
            .join(SEP) || '<span class="nc">No tokens</span>',
      });
      list = r.out;
    }
    ch.push({
      g: "end",
      name: "Final tokens",
      note: `${raw.length} in → ${list.length} out`,
      html: list.map(esc).join(SEP) || '<span class="nc">Nothing left</span>',
      fin: 1,
    });
    return ch;
  };
  const hist = () => $("#hist");
  const keep = () => {
    const L = hist(),
      row = L.querySelector(".cur");
    if (!row) return;
    const t = row.offsetTop - L.clientHeight * 0.4;
    try {
      L.scrollTo({ top: Math.max(0, t), behavior: RM ? "auto" : "smooth" });
    } catch (e) {
      L.scrollTop = Math.max(0, t);
    }
  };
  const setStep = (j, anim) => {
    if (j === cur || !CH[j]) return;
    const from = cur,
      my = ++seq;
    cur = j;
    const rows = hist().children;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      r.classList.toggle("done", i < j);
      r.classList.toggle("cur", i === j);
      r.classList.toggle("todo", i > j);
      r.classList.remove("enter");
      if (i !== j) r.classList.remove("pend");
    }
    const r = rows[j];
    if (anim && !RM && j === from + 1) {
      r.classList.add("pend");
      void r.offsetWidth;
      r.classList.add("enter");
      setTimeout(() => {
        if (my === seq) r.classList.remove("pend");
      }, 420);
    }
    $("#sprog").innerHTML = CH.map(
      (c, i) => `<i style="${i <= j ? "background:" + GC[c.g] : ""}"></i>`,
    ).join("");
    $("#pct").textContent = `Step ${j + 1} of ${CH.length}`;
    navState();
    keep();
  };
  const navState = () => {
    $("#sprev").disabled = cur <= 0;
    $("#snext").disabled = cur >= CH.length - 1;
  };
  const stepBy = (d) => {
    const j = Math.min(CH.length - 1, Math.max(0, cur + d));
    if (j !== cur) setStep(j, d === 1);
  };
  const buildStory = (reset) => {
    const was = reset ? 0 : Math.max(0, cur);
    CH = story(ta.value, cfg);
    cur = -1;
    hist().innerHTML = CH.map(
      (c, i) =>
        `<li class="hrow${c.fin ? " fin" : ""}" style="--gc:${GC[c.g]}"><span class="hdot" aria-hidden="true"></span><span class="hlab"><button type="button" class="hjump" data-j="${i}" aria-label="Go to step ${i + 1}: ${esc(c.name)}">${esc(c.name)}</button><span class="hnote">${esc(c.note)}</span></span><span class="hln">${c.html}</span></li>`,
    ).join("");
    setStep(Math.min(was, CH.length - 1), false);
  };
  const pop = $("#pop");
  const openStory = () => {
    lastFocus = document.activeElement;
    pop.hidden = false;
    document.body.style.overflow = "hidden";
    buildStory(true);
    $("#pclose").focus();
  };
  const closeStory = () => {
    pop.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  let acc = 0,
    lock = 0;
  pop.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const now = Date.now();
      if (now < lock) return;
      acc += e.deltaY;
      if (Math.abs(acc) >= 60) {
        stepBy(acc > 0 ? 1 : -1);
        acc = 0;
        lock = now + 280;
      }
    },
    { passive: false },
  );
  let ty = null;
  pop.addEventListener(
    "touchstart",
    (e) => {
      ty = e.touches[0].clientY;
    },
    { passive: true },
  );
  pop.addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      if (ty == null) return;
      const dy = ty - e.touches[0].clientY;
      if (Math.abs(dy) > 50) {
        stepBy(dy > 0 ? 1 : -1);
        ty = e.touches[0].clientY;
      }
    },
    { passive: false },
  );
  document.addEventListener("keydown", (e) => {
    if (pop.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeStory();
      return;
    }
    if (["ArrowDown", "PageDown", " "].includes(e.key)) {
      e.preventDefault();
      stepBy(1);
      return;
    }
    if (["ArrowUp", "PageUp"].includes(e.key)) {
      e.preventDefault();
      stepBy(-1);
      return;
    }
    if (e.key === "Tab") {
      const f = [...pop.querySelectorAll("button:not([disabled])")];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && i === f.length - 1) {
        e.preventDefault();
        f[0].focus();
      }
    }
  });
  addEventListener("resize", () => {
    if (!pop.hidden) keep();
  });

  const all = () => {
    grow();
    renderRoute();
    renderSearch();
    renderCat();
    renderGroups();
    document
      .querySelectorAll(".pre")
      .forEach((b) => b.classList.toggle("on", P[+b.dataset.p].s === ta.value));
    if (!pop.hidden) buildStory(false);
    save();
    fit();
  };

  ta.addEventListener("input", all);
  q.addEventListener("input", () => {
    renderSearch();
    save();
  });
  $("#onlyCh").addEventListener("change", (e) =>
    $("#learn").classList.toggle("only-ch", e.target.checked),
  );
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.classList.contains("hjump")) {
      const j = +t.dataset.j;
      if (j !== cur) setStep(j, j === cur + 1);
      return;
    }
    if (t.id === "snext") {
      stepBy(1);
      return;
    }
    if (t.id === "sprev") {
      stepBy(-1);
      return;
    }
    if (t.id === "openStory") {
      openStory();
      return;
    }
    if (t.id === "pclose") {
      closeStory();
      return;
    }
    if (t.classList.contains("tg")) {
      cfg[t.dataset.id] = cfg[t.dataset.id] ? 0 : 1;
      all();
      return;
    }
    if (t.classList.contains("tkz")) {
      cfg.tok = t.dataset.tok;
      all();
      return;
    }
    if (t.dataset.p !== undefined) {
      ta.value = P[+t.dataset.p].s;
      all();
      return;
    }
    if (t.classList.contains("gf")) {
      grp = t.dataset.g;
      renderGroups();
      save();
      return;
    }
    if (t.id === "reset") {
      Object.assign(cfg, DEF);
      all();
      return;
    }
    if (t.classList.contains("copy")) {
      const done = (m) => {
        t.textContent = m;
        setTimeout(() => (t.textContent = t.dataset.l), 1500);
      };
      try {
        navigator.clipboard.writeText(JSON.stringify(final)).then(
          () => done("COPIED"),
          () => done("COPY BLOCKED"),
        );
      } catch (err) {
        done("COPY BLOCKED");
      }
    }
  });
  all();
}
