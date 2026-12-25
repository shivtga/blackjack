import { load, save, defaults, fresh } from "./storage.js";
import {
  deal,
  act,
  legal,
  rank,
  score,
  sum,
  funds,
  wager,
  dealerStep,
  money,
} from "./game.js";
import { advice } from "./strategy.js";
const s = load(),
  $ = (q) => document.querySelector(q),
  modal = $("dialog"),
  chips = [1, 5, 10, 25, 50, 100, 500, 1000];
let prefs = s.settings,
  initial =
    s.cash +
    (s.phase === "bet" || s.phase === "result" || s.mode === "Practice"
      ? 0
      : wager(s)),
  timer,
  feedback = "",
  audio,
  gain,
  ambient;
const dollars = (n) =>
  n === Infinity
    ? "∞"
    : n.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      });
const signed = (n) => (n > 0 ? "+" : "") + dollars(n);
const icons = {
  Settings:
    "M10 2h4l.6 2.7 2 .9 2.5-1.2 2 3.5-2 2.1v4l2 2.1-2 3.5-2.5-1.2-2 .9L14 22h-4l-.6-2.7-2-.9-2.5 1.2-2-3.5 2-2.1v-4l-2-2.1 2-3.5 2.5 1.2 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  Statistics: "M4 20V12h3v8z M11 20V4h3v16z M18 20V8h3v12z",
  Sound: "M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  Muted: "M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6",
  Fullscreen: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  Undo: "M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12",
  Clear: "M5 5l14 14M19 5 5 19",
  Repeat: "M20 9a8 8 0 1 0 0 7M20 3v6h-6",
};
const icon = (k) =>
  icons[k]
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
      icons[k] +
      '"/></svg>'
    : "";
const btn = (a, label = a, cls = "", off = false) =>
  `<button data-a="${a}" title="${a}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`;
const chip = (n) =>
  `<span style="--color:${["#dad8cc", "#c32d38", "#2569ba", "#158456", "#753cae", "#27282e", "#d16a22", "#d2a135"][chips.indexOf(n)]}" class="chip c${n}"><b>${dollars(n)}</b></span>`;
let previous = { dealer: [], hands: [] };
function faceArt(r, suit) {
  let n = Number(r);
  if (!n)
    return r === "A" ? suit : '<span class="court">♛<br>' + suit + "</span>";
  let rows =
    n < 4
      ? Array(n).fill(1)
      : n < 6
        ? [2, n - 4, 2]
        : n < 9
          ? [2, +(n >= 7), 2, +(n === 8), 2]
          : [2, n === 10 ? 1 : 0, 2, n === 9 ? 1 : 0, 2, n === 10 ? 1 : 0, 2];
  return (
    '<span class="pips">' +
    rows.map((count) => "<span>" + suit.repeat(count) + "</span>").join("") +
    "</span>"
  );
}
function cards(c, hide = false, old = []) {
  return (
    '<div class="cards">' +
    c
      .map((v, i) => {
        let suit = "♠♥♦♣"[Math.floor(v / 13)],
          r = "A23456789TJQK"[rank(Math.max(0, v)) - 1].replace("T", "10"),
          back = v < 0 || (i && hide);
        let motion =
          old[i] === (back ? -1 : v)
            ? "still"
            : old[i] === -1 && i === 1 && previous.phase !== "bet"
              ? "flip"
              : "";
        return `<div role="img" aria-label="${back ? "Face down" : r + suit}" class="card ${motion} ${back ? "back" : "face"} ${"♥♦".includes(suit) ? "red" : ""}" style="--i:${i}">${back ? "" : `<b>${r}<br>${suit}</b>${faceArt(r, suit)}<b>${r}<br>${suit}</b>`}</div>`;
      })
      .join("") +
    "</div>"
  );
}
function accuracy() {
  return s.stats.choices
    ? Math.round((100 * s.stats.correct) / s.stats.choices) + "%"
    : "—";
}
const delay = () =>
  prefs.reduce ? 10 : { Fast: 240, Normal: 560, Slow: 950 }[prefs.speed];
function render() {
  const focused = document.activeElement.dataset.a;
  clearTimeout(timer);
  let betting = s.phase === "bet",
    end = s.phase === "result",
    active = !betting && !end,
    ins = s.phase === "insurance",
    hide = ins || s.phase === "play",
    b = betting ? sum(s.bets) : wager(s),
    r = betting ? prefs : s.rules,
    practice = s.mode === "Practice",
    a = legal(s),
    tip = hide && s.mode !== "Classic" && advice(s);
  document.body.dataset.phase = s.phase;
  document.body.dataset.chips = prefs.chips;
  let css = document.body.style;
  css.setProperty(
    "--felt",
    {
      Emerald: "#086043",
      Blue: "#134778",
      Burgundy: "#791f39",
      Black: "#343537",
    }[prefs.felt],
  );
  css.setProperty(
    "--back",
    { Sapphire: "#112f59", Ruby: "#81152d", Onyx: "#202020" }[prefs.back],
  );
  css.setProperty("--time", prefs.reduce ? "0ms" : delay() * 0.65 + "ms");
  $("nav").innerHTML = ["Classic", "Trainer", "Practice"]
    .map((m) =>
      btn(m, m, m === s.mode ? "selected" : "", active && m !== s.mode),
    )
    .join("");
  $("aside").innerHTML =
    `<strong><i>♠</i> ${dollars(funds(s))}</strong>` +
    ["Statistics", "Settings", prefs.mute ? "Muted" : "Sound", "Fullscreen"]
      .map((m) => btn(m, icon(m), "icon"))
      .join("");
  $("#limits").innerHTML =
    "TABLE LIMITS<br><b>" + dollars(r.min) + " – " + dollars(r.max) + "</b>";
  $("#payout").textContent = "PAYS " + r.pay.replace(":", " TO ");
  $(".sub").textContent =
    "DEALER " + (r.h17 ? "HITS" : "STANDS") + " ON SOFT 17";
  $(".sub textPath").textContent = r.insurance
    ? "INSURANCE PAYS 2 TO 1"
    : "INSURANCE CLOSED";
  let dealer = betting ? [-1, -1] : s.dealer;
  $("#dealer").innerHTML =
    cards(dealer, hide, previous.dealer) +
    "<small>Dealer " +
    (betting ? "" : " · " + score(hide ? dealer.slice(0, 1) : dealer).n) +
    "</small>";
  $("#player").innerHTML = betting
    ? `<div class="circle"></div><div class="circle center">${b ? chip([...chips].reverse().find((x) => x <= b) || 1) : "BET"}<small>${dollars(b)}</small></div><div class="circle"></div>`
    : s.hands
        .map(
          (h, i) =>
            `<section class="${i === s.i && hide ? "current" : ""}">${cards(h.cards, false, previous.hands[i])}<small>${score(h.cards).n} · ${end ? h.label + " " + signed(h.net) : dollars(h.bet)}</small></section>`,
        )
        .join("");
  $("#player").classList.toggle(
    "splitting",
    s.hands.length > previous.hands.length && s.hands.length > 1,
  );
  previous = {
    phase: s.phase,
    dealer: hide ? [dealer[0], -1] : [...dealer],
    hands: betting ? [] : s.hands.map((h) => [...h.cards]),
  };
  $("#coach").innerHTML =
    tip && (prefs.best || prefs.accuracy || prefs.explain)
      ? (prefs.best ? "<b>Best move · " + tip.a + "</b>" : "") +
        (prefs.explain ? "<p>" + tip.why + "</p>" : "") +
        (prefs.accuracy ? "Accuracy " + accuracy() : "")
      : "";
  $("#notice").innerHTML =
    (betting && maxBet() < prefs.min
      ? "Insufficient chips · Reset balance in Settings"
      : end
        ? "<b>" +
          (s.hands.length === 1 ? s.hands[0].label : "Round total") +
          " " +
          signed(s.net) +
          "</b>"
        : ins
          ? "Insurance for " + dollars(s.last / 2) + "?"
          : s.phase === "dealer"
            ? "Dealer plays"
            : "") + (feedback ? "<div>" + feedback + "</div>" : "");
  $("#ledger").innerHTML =
    "<div>Current bet <b>" +
    dollars(b) +
    "</b></div><div>Session <b>" +
    (practice
      ? "Practice"
      : signed(money(s.cash - initial + (active ? b : 0)))) +
    "</b></div>";
  let max = Math.min(funds(s), prefs.max);
  $("footer").innerHTML = betting
    ? '<div class="chips">' +
      chips.map((n) => btn(n, chip(n), "token", n + b > max)).join("") +
      '</div><div class="tools">' +
      ["Undo", "Clear", "Repeat", "Double Bet", "All-In"]
        .map((m, i) =>
          btn(
            m,
            icon(m) + (i === 3 ? "2× Bet" : m),
            "",
            [
              !b,
              !b,
              s.last > max || s.last < prefs.min,
              !b || 2 * b > max,
              max < prefs.min,
            ][i],
          ),
        )
        .join("") +
      "</div>" +
      btn("Deal", "Deal", "gold", b < prefs.min || b > max)
    : end
      ? btn("New round", "New round", "gold")
      : (ins
          ? ["Decline", "Insure"]
          : ["Hit", "Stand", "Double", "Split", "Surrender"]
        )
          .map((m) =>
            btn(
              m,
              m,
              "action " +
                (tip?.a === m && prefs.highlight ? "recommended" : ""),
              !a.includes(m),
            ),
          )
          .join("");
  if (s.phase === "dealer")
    timer = setTimeout(() => {
      dealerStep(s);
      sound(s.phase === "result" ? (s.net >= 0 ? "win" : "loss") : "cards");
      render();
    }, delay() + 150);
  if (focused && !modal.open)
    document
      .querySelector('[data-a="' + focused + '"]:not(:disabled)')
      ?.focus({ preventScroll: true });
  save(s);
}
function sound(type) {
  if (!window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    gain = audio.createGain();
    gain.connect(audio.destination);
    let buf = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate),
      data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    let src = audio.createBufferSource(),
      filter = audio.createBiquadFilter();
    src.buffer = buf;
    src.loop = true;
    filter.frequency.value = 420;
    ambient = audio.createGain();
    src.connect(filter).connect(ambient).connect(gain);
    src.start();
  }
  gain.gain.value = prefs.mute ? 0 : prefs.volume / 100;
  ambient.gain.value = prefs.ambient ? 0.18 : 0;
  if (!type || !prefs[["win", "loss"].includes(type) ? "result" : type]) return;
  let osc = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  osc.type = type === "cards" ? "triangle" : "sine";
  osc.frequency.value = { chip: 1800, cards: 500, win: 520, loss: 270 }[type];
  osc.frequency.exponentialRampToValueAtTime(
    type === "win" ? 950 : 100,
    t + 0.25,
  );
  g.gain.value = 0.22;
  g.gain.exponentialRampToValueAtTime(
    0.001,
    t + (type === "chip" ? 0.08 : type === "cards" ? 0.16 : 0.5),
  );
  osc.connect(g).connect(gain);
  osc.start();
  osc.stop(t + 0.51);
}
const groups = {
  "Table rules": {
    decks: ["Decks", 1, 2, 4, 6, 8],
    h17: "Dealer hits soft 17",
    pay: ["Blackjack payout", "3:2", "6:5"],
    das: "Double after split",
    insurance: "Insurance",
    late: "Late surrender",
    splits: ["Maximum splits", 0, 1, 2, 3],
    min: "Minimum bet",
    max: "Maximum bet",
  },
  Appearance: {
    felt: ["Felt", "Emerald", "Blue", "Burgundy", "Black"],
    back: ["Card backs", "Sapphire", "Ruby", "Onyx"],
    chips: ["Chip style", "Classic", "Monochrome"],
    speed: ["Animation speed", "Slow", "Normal", "Fast"],
    reduce: "Reduced motion",
  },
  Audio: {
    volume: "Master volume",
    cards: "Deal sounds",
    chip: "Chip sounds",
    result: "Win and loss sounds",
    ambient: "Ambient casino",
    mute: "Mute",
  },
  Trainer: {
    best: "Show best move",
    explain: "Explain moves",
    highlight: "Highlight buttons",
    feedback: "Correct mistakes",
    accuracy: "Show accuracy",
  },
};
function page(name) {
  let t = s.stats,
    total = t.wins + t.losses + t.pushes,
    low = Math.min(...t.history),
    range = Math.max(...t.history) - low || 1;
  modal.innerHTML =
    btn("Close", "×", "close") +
    "<h2>" +
    name +
    "</h2>" +
    (name === "Settings"
      ? "<p>Rules take effect at the next betting phase. Split aces receive one card each. Double on any first two cards.</p>" +
        Object.entries(groups)
          .map(
            ([title, group]) =>
              "<h3>" +
              title +
              "</h3>" +
              Object.entries(group)
                .map(([k, l]) => {
                  let v = prefs[k];
                  return (
                    "<label>" +
                    (Array.isArray(l)
                      ? l[0] +
                        '<select id="' +
                        k +
                        '">' +
                        l
                          .slice(1)
                          .map(
                            (x) =>
                              "<option " +
                              (x === v ? "selected" : "") +
                              ">" +
                              x +
                              "</option>",
                          )
                          .join("") +
                        "</select>"
                      : l +
                        '<input id="' +
                        k +
                        '" ' +
                        (typeof v === "boolean"
                          ? 'type="checkbox" ' + (v ? "checked" : "")
                          : 'type="' +
                            (k === "volume" ? "range" : "number") +
                            '" value="' +
                            v +
                            '" min="' +
                            (k === "volume" ? 0 : 1) +
                            '" max="' +
                            (k === "volume" ? 100 : 1000000) +
                            '">')) +
                    "</label>"
                  );
                })
                .join("") +
              (title === "Appearance" ? btn("Fullscreen") : ""),
          )
          .join("") +
        "<h3>Data</h3>" +
        ["Reset balance", "Reset statistics", "Restore defaults"]
          .map((x) =>
            btn(
              x,
              x,
              "",
              x === "Reset balance" && !["bet", "result"].includes(s.phase),
            ),
          )
          .join("") +
        "<p>Shortcuts • Enter deal / next, H hit, S stand, D double, P split, R surrender. Virtual chips only.</p>"
      : "<p>Practice contributes only to strategy accuracy.</p>" +
        Object.entries({
          "Hands played": total,
          Wins: t.wins,
          Losses: t.losses,
          Pushes: t.pushes,
          "Win rate": ((100 * t.wins) / (total || 1)).toFixed(1) + "%",
          Blackjacks: t.bj,
          "Winning streak": t.run,
          "Longest streak": t.long,
          "Total wagered": dollars(t.total),
          "Net profit": signed(t.net),
          "Highest balance": dollars(t.high),
          "Strategy accuracy":
            accuracy() + " (" + t.correct + "/" + t.choices + ")",
        })
          .map(([k, v]) => "<label>" + k + "<b>" + v + "</b></label>")
          .join("") +
        '<h3>Balance history</h3><svg viewBox="0 0 500 120"><polyline fill="none" stroke="#e9c679" stroke-width="3" points="' +
        t.history
          .map(
            (n, i) =>
              (500 * i) / (t.history.length - 1 || 1) +
              "," +
              (110 - (100 * (n - low)) / range),
          )
          .join(" ") +
        '"/></svg>' +
        dollars(t.history[0]) +
        " → " +
        dollars(t.history.at(-1)) +
        "<h3>Recent hands</h3>" +
        t.recent
          .map(
            (h) =>
              "<label>" +
              h.p +
              " vs " +
              h.n +
              " · " +
              dollars(h.bet) +
              "<b>" +
              h.label +
              " " +
              signed(h.net) +
              (h.insurance ? " • Insurance " + signed(h.insurance) : "") +
              "</b></label>",
          )
          .join(""));
  if (!modal.open) {
    modal.showModal();
    modal.scrollTop = 0;
  }
}
function maxBet() {
  return Math.min(funds(s), prefs.max);
}
function clamp() {
  if (sum(s.bets) > Math.min(funds(s), prefs.max)) s.bets = [];
}
modal.onchange = (e) => {
  let x = e.target,
    k = x.id,
    v =
      typeof prefs[k] === "boolean"
        ? x.checked
        : typeof prefs[k] === "number"
          ? Number(x.value)
          : x.value;
  if (
    !x.validity.valid ||
    x.value === "" ||
    (k === "min" && v > prefs.max) ||
    (k === "max" && v < prefs.min)
  ) {
    x.value = prefs[k];
    alert("Use whole-dollar limits with minimum ≤ maximum.");
    return;
  }
  prefs[k] = v;
  clamp();
  sound();
  render();
};
function click(a) {
  sound();
  let b = sum(s.bets),
    max = Math.min(funds(s), prefs.max);
  if (["Settings", "Statistics"].includes(a)) return page(a);
  if (a === "Close") return modal.close();
  if (a === "Fullscreen")
    return (
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
    ).catch(() => alert("Fullscreen unavailable in this browser."));
  if (modal.open) {
    if (!confirm(a + "?")) return;
    if (a === "Reset balance") {
      initial = s.cash = 10000;
      s.stats.history.push(initial);
      s.stats.high = Math.max(initial, s.stats.high);
      feedback = "";
      s.phase = "bet";
      s.bets = [];
    }
    if (a === "Reset statistics") s.stats = fresh(s.cash);
    if (a === "Restore defaults") {
      Object.assign(prefs, defaults);
      clamp();
      sound();
    }
    page("Settings");
  } else if (["Muted", "Sound"].includes(a)) {
    prefs.mute = !prefs.mute;
    sound();
  } else if (["Classic", "Trainer", "Practice"].includes(a)) {
    s.mode = a;
    clamp();
  } else if (a === "New round") {
    s.phase = "bet";
    feedback = "";
    s.bets = [];
  } else if (s.phase === "bet") {
    if (chips.includes(+a) && b + Number(a) <= max) s.bets.push(+a);
    if (a === "Undo") s.bets.pop();
    if (a === "Clear") s.bets = [];
    if (a === "Repeat") s.bets = [s.last];
    if (a === "Double Bet") s.bets.push(b);
    if (a === "All-In") s.bets = [Math.floor(max)];
    if (a === "Deal") deal(s);
    sound(a === "Deal" ? "cards" : "chip");
  } else if (legal(s).includes(a)) {
    feedback = "";
    if (s.mode !== "Classic") {
      let best = advice(s).a;
      s.stats.choices++;
      if (a === best) s.stats.correct++;
      else if (prefs.feedback) feedback = "Previous best move · " + best;
    }
    act(s, a);
    sound("cards");
  }
  render();
}
document.onclick = (e) => {
  let b = e.target.closest("button");
  if (b && !b.disabled) click(b.dataset.a);
};
document.onkeydown = (e) => {
  if (modal.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  let a = {
    Enter: s.phase === "result" ? "New round" : "Deal",
    h: "Hit",
    s: "Stand",
    d: "Double",
    p: "Split",
    r: "Surrender",
  }[e.key];
  if (
    a &&
    !(
      e.key === "Enter" &&
      document.activeElement.matches("button:focus-visible")
    )
  ) {
    e.preventDefault();
    $('footer button[data-a="' + a + '"]')?.click();
  }
};
render();
