export const rank = (c) => (c % 13) + 1,
  value = (c) => Math.min(rank(c), 10);
export function score(cards) {
  let n = cards.reduce((a, c) => a + value(c), 0),
    soft = n <= 11 && cards.some((c) => value(c) === 1);
  return { n: n + (soft ? 10 : 0), soft };
}
export function shuffle(decks) {
  let a = Array.from({ length: 52 * decks }, (_, i) => i % 52),
    buf = new Uint32Array(1);
  for (let i = a.length; i > 1; i--) {
    let r;
    do {
      r = crypto.getRandomValues(buf)[0];
    } while (r >= 4294967296 - (4294967296 % i));
    let j = r % i;
    [a[j], a[i - 1]] = [a[i - 1], a[j]];
  }
  return a;
}
export const sum = (a) => a.reduce((x, y) => x + y, 0),
  money = (n) => Math.round(n * 100) / 100;
export const bank = (s) => (s.mode === "Practice" ? "practice" : "cash");
export const funds = (s) => (s.mode === "Practice" ? Infinity : s.cash);
export const wager = (s) => sum(s.hands.map((h) => h.bet)) + (s.cover || 0);
export function legal(s) {
  if (s.phase === "insurance")
    return funds(s) >= s.last / 2 ? ["Decline", "Insure"] : ["Decline"];
  if (s.phase !== "play") return [];
  let h = s.hands[s.i],
    c = h.cards,
    r = s.rules,
    a = ["Hit", "Stand"];
  if (c.length === 2) {
    if (funds(s) >= h.bet) {
      if (!h.split || r.das) a.push("Double");
      if (value(c[0]) === value(c[1]) && s.hands.length <= r.splits)
        a.push("Split");
    }
    if (!h.split && r.late) a.push("Surrender");
  }
  return a;
}
function draw(s) {
  if (!s.shoe.length) s.shoe = shuffle(s.rules.decks);
  return s.shoe.pop();
}
export function deal(s) {
  let b = sum(s.bets),
    r = s.settings;
  if (s.phase !== "bet" || b < r.min || b > r.max || b > funds(s)) return;
  if (s.count !== r.decks || s.shoe.length < Math.max(18, r.decks * 13))
    s.shoe = shuffle(r.decks);
  Object.assign(s, {
    rules: { ...r },
    count: r.decks,
    last: b,
    hands: [{ cards: [], bet: b }],
    dealer: [],
    cover: 0,
    i: 0,
    bets: [],
  });
  s[bank(s)] = money(s[bank(s)] - b);
  for (let i = 0; i < 2; i++) {
    s.hands[0].cards.push(draw(s));
    s.dealer.push(draw(s));
  }
  if (r.insurance && value(s.dealer[0]) === 1) s.phase = "insurance";
  else peek(s);
}
function peek(s) {
  s.phase =
    score(s.dealer).n === 21 || score(s.hands[0].cards).n === 21
      ? "dealer"
      : "play";
}
export function act(s, a) {
  if (!legal(s).includes(a)) return;
  let h = s.hands[s.i],
    k = bank(s);
  if (a === "Insure" || a === "Decline") {
    if (a === "Insure") {
      s.cover = s.last / 2;
      s[k] = money(s[k] - s.cover);
    }
    peek(s);
    return;
  }
  if (a === "Split" || a === "Double") s[k] = money(s[k] - h.bet);
  if (a === "Split") {
    h.split = true;
    s.hands.splice(s.i + 1, 0, {
      cards: [h.cards.pop()],
      bet: h.bet,
      split: true,
    });
    h.cards.push(draw(s));
  } else {
    if (a === "Double") h.bet *= 2;
    if (a === "Hit" || a === "Double") h.cards.push(draw(s));
    if (a === "Surrender") h.fold = true;
  }
  while (h) {
    if (h.cards.length === 1) h.cards.push(draw(s));
    if (
      ["Split", "Hit"].includes(a) &&
      score(h.cards).n < 21 &&
      !(h.split && value(h.cards[0]) === 1)
    )
      return;
    h = s.hands[++s.i];
    a = "Split";
  }
  s.phase = "dealer";
}
export function dealerStep(s) {
  if (s.phase !== "dealer") return;
  let { n, soft } = score(s.dealer),
    bj = n === 21 && s.dealer.length === 2;
  if (
    (n < 17 || (n === 17 && soft && s.rules.h17)) &&
    s.hands.some(
      (h) =>
        !h.fold &&
        score(h.cards).n <= 21 &&
        (h.split || score(h.cards).n !== 21),
    )
  ) {
    s.dealer.push(draw(s));
    return;
  }
  let t = s.stats,
    k = bank(s),
    net = s.cover * (bj ? 2 : -1);
  s[k] = money(s[k] + (bj ? s.cover * 3 : 0));
  for (let h of s.hands) {
    let p = score(h.cards).n,
      natural = !h.split && h.cards.length === 2 && p === 21;
    let m = h.fold
      ? -0.5
      : p > 21
        ? -1
        : natural
          ? bj
            ? 0
            : s.rules.pay === "3:2"
              ? 1.5
              : 1.2
          : bj
            ? -1
            : n > 21 || p > n
              ? 1
              : p === n
                ? 0
                : -1;
    h.net = money(m * h.bet);
    net += h.net;
    s[k] = money(s[k] + h.bet + h.net);
    h.label = h.fold
      ? "Surrender"
      : natural && !bj
        ? "Blackjack"
        : p > 21
          ? "Bust"
          : m > 0
            ? "Win"
            : m < 0
              ? "Loss"
              : "Push";
    if (k === "cash") {
      t[m > 0 ? "wins" : m < 0 ? "losses" : "pushes"]++;
      if (natural) t.bj++;
      t.run = m > 0 ? t.run + 1 : 0;
      t.long = Math.max(t.long, t.run);
      t.recent.unshift({
        p,
        n,
        label: h.label,
        bet: h.bet,
        net: h.net,
        insurance: h === s.hands[0] ? s.cover * (bj ? 2 : -1) : 0,
      });
    }
  }
  s.net = money(net);
  s.phase = "result";
  if (k === "cash") {
    t.recent.length = Math.min(t.recent.length, 40);
    t.net = money(t.net + s.net);
    t.total += wager(s);
    t.high = Math.max(t.high, s.cash);
    t.history.push(s.cash);
    t.history = t.history.slice(-500);
  }
}
