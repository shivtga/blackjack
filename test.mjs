import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./storage.js";
import { score, deal, act, legal, dealerStep, shuffle } from "./game.js";
import { advice } from "./strategy.js";
function round(values, rules = {}) {
  const s = load();
  Object.assign(s.settings, rules);
  s.count = s.settings.decks;
  s.shoe = Array(105)
    .fill(9)
    .concat(values.map((x) => x - 1).reverse());
  deal(s);
  return s;
}
function settle(cards, actions, net, rules) {
  const s = round(cards, rules);
  for (const a of actions) {
    assert(legal(s).includes(a));
    act(s, a);
  }
  for (let i = 0; i < 10 && s.phase === "dealer"; i++) dealerStep(s);
  assert.equal(s.phase, "result");
  assert.equal(s.net, net);
  assert.equal(s.cash, 10000 + net);
  assert.equal(s.stats.net, net);
}
test("cards and aces", () => {
  assert.deepEqual(score([0, 0, 8]), { n: 21, soft: true });
  assert.deepEqual(score([0, 0, 8, 9]), { n: 21, soft: false });
  for (let n of [1, 2, 4, 6, 8]) {
    let a = shuffle(n);
    for (let i = 0; i < 52; i++)
      assert.equal(a.filter((c) => c === i).length, n);
  }
});
test("naturals and pushes", () => {
  settle([1, 10, 12, 8], [], 150);
  settle([1, 10, 13, 7], [], 120, { pay: "6:5" });
  settle([1, 10, 10, 1], [], 0);
  settle([10, 10, 9, 9], ["Stand"], 0);
  settle([10, 10, 9, 1], [], -100);
});
test("insurance loses or pays 2:1", () => {
  settle([10, 1, 9, 10], ["Insure"], 0);
  settle([10, 1, 9, 7], ["Insure", "Stand"], 50);
  settle([10, 1, 1, 10], ["Insure"], 100);
});
test("split and double", () => {
  settle([8, 6, 8, 10, 3, 10, 10, 10], ["Split", "Double", "Stand"], 300);
  settle([1, 6, 1, 10, 10, 10, 10], ["Split"], 200);
  settle(
    [8, 6, 8, 10, 8, 10, 10, 10, 10],
    ["Split", "Split", "Stand", "Stand", "Stand"],
    300,
  );
});
test("late surrender, soft 17, bust", () => {
  settle([10, 10, 6, 8], ["Surrender"], -50);
  settle([10, 1, 8, 6, 2], ["Decline", "Stand"], 100);
  settle([10, 1, 8, 6, 2], ["Decline", "Stand"], -100, { h17: true });
  settle([10, 6, 6, 10, 10], ["Hit"], -100);
});
test("basic strategy variations", () => {
  for (const [cards, move, rules] of [
    [[10, 10, 6], "Surrender"],
    [[10, 10, 6], "Hit", { late: false }],
    [[10, 4, 2], "Stand"],
    [[10, 3, 2], "Hit"],
    [[8, 10, 8], "Split"],
    [[8, 10, 8], "Surrender", { splits: 0 }],
    [[4, 5, 4], "Split"],
    [[4, 5, 4], "Hit", { das: false }],
    [[1, 2, 7], "Stand"],
    [[1, 2, 7], "Double", { h17: true }],
    [[1, 9, 7], "Hit"],
    [[1, 6, 8], "Double", { h17: true }],
    [[5, 2, 4], "Hit"],
    [[5, 2, 4], "Double", { decks: 2 }],
    [[5, 1, 6], "Hit"],
    [[5, 1, 6], "Double", { h17: true }],
    [[9, 7, 9], "Stand"],
    [[9, 9, 9], "Split"],
    [[10, 1, 7], "Surrender", { h17: true }],
  ]) {
    let s = round([...cards, 7], rules);
    if (s.phase === "insurance") {
      assert.equal(advice(s).a, "Decline");
      act(s, "Decline");
    }
    assert.equal(advice(s).a, move, cards.join(","));
  }
});
test("funds and restricted moves", () => {
  let s = round([1, 5, 7, 10]);
  s.cash = 0;
  assert.equal(advice(s).a, "Stand");
  act(s, "Double");
  assert.equal(s.cash, 0);
  s = round([8, 6, 8, 9, 3], { das: false, splits: 1 });
  act(s, "Split");
  assert.deepEqual(legal(s), ["Hit", "Stand"]);
});

test("trainer always offers a legal action across two-card hands and rules", () => {
  const s = round([4, 6, 5, 7]);
  for (const decks of [1, 2, 4, 6, 8])
    for (const h17 of [true, false])
      for (const das of [true, false])
        for (const late of [true, false])
          for (const cash of [0, 500]) {
            Object.assign(s.rules, { decks, h17, das, late });
            s.cash = cash;
            for (let first = 0; first < 10; first++)
              for (let second = first; second < 10; second++)
                for (let up = 0; up < 10; up++) {
                  s.hands[0].cards = [first, second];
                  if (score(s.hands[0].cards).n === 21) continue;
                  s.dealer[0] = up;
                  assert(legal(s).includes(advice(s).a));
                }
          }
});

import { tableSpeech, dealerLine } from "./speech.js";

test("spoken prompts follow the visible hand and outcome", () => {
  const s = round([1, 6, 7, 10, 10]);
  assert.equal(dealerLine(s), "Soft 18.");
  act(s, "Stand");
  assert.equal(dealerLine(s), "");
  while (s.phase === "dealer") dealerStep(s);
  assert.equal(dealerLine(s), "Dealer busts. You win.");
  assert.match(dealerLine(round([9, 1, 7, 10])), /Insurance/);
});

test("voice selection, interruption, independent switches and mute", () => {
  const s = round([8, 6, 7, 10]);
  const lines = [];
  const synth = {
    getVoices: () => [
      { name: "One", lang: "en-US" },
      { name: "Two", lang: "en-US" },
    ],
    speak: (line) => lines.push(line),
    cancel: () => {
      lines.length = 0;
    },
  };
  const voice = tableSpeech(
    s.settings,
    synth,
    class {
      constructor(text) {
        this.text = text;
      }
    },
  );
  voice.turn(s, "Hit");
  assert.deepEqual(
    lines.map((l) => l.voice.name),
    ["Two", "One"],
  );
  assert.equal(lines[0].volume, s.settings.volume / 100);
  s.settings.playerVoice = false;
  voice.turn(s, "Hit");
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, "15.");
  s.settings.dealerVoice = false;
  s.settings.playerVoice = true;
  voice.turn(s, "Double");
  assert.equal(lines.length, 1);
  assert.match(lines[0].text, /double/i);
  s.settings.mute = true;
  voice.turn(s, "Stand");
  assert.equal(lines.length, 0);
  s.settings.mute = false;
  tableSpeech(s.settings, null, null).turn(s, "Hit");
});
