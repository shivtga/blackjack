export const defaults = {
  decks: 6,
  h17: false,
  pay: "3:2",
  das: true,
  insurance: true,
  late: true,
  splits: 3,
  min: 1,
  max: 5000,
  felt: "Emerald",
  back: "Sapphire",
  chips: "Classic",
  speed: "Normal",
  reduce: false,
  volume: 45,
  cards: true,
  chip: true,
  result: true,
  ambient: false,
  dealerVoice: true,
  playerVoice: true,
  mute: false,
  best: true,
  explain: true,
  highlight: true,
  feedback: true,
  accuracy: true,
};
export function fresh(balance = 10000) {
  return {
    wins: 0,
    losses: 0,
    pushes: 0,
    bj: 0,
    run: 0,
    long: 0,
    total: 0,
    net: 0,
    high: balance,
    correct: 0,
    choices: 0,
    history: [balance],
    recent: [],
  };
}
export function load() {
  try {
    let s = JSON.parse(localStorage.velvet21);
    if (s?.version === 1)
      return { ...s, settings: { ...defaults, ...s.settings } };
  } catch {}
  return {
    version: 1,
    settings: { ...defaults },
    mode: "Classic",
    cash: 10000,
    practice: 10000,
    stats: fresh(),
    shoe: [],
    bets: [100],
    last: 100,
    phase: "bet",
    hands: [],
    dealer: [],
  };
}
export function save(s) {
  try {
    localStorage.velvet21 = JSON.stringify(s);
  } catch {
    document.title = "Storage unavailable • Velvet 21";
  }
}
