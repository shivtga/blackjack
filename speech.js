import { score } from "./game.js";

const choices = {
  Hit: ["Hit me.", "One more, please.", "Hit."],
  Stand: ["I'll stay.", "Stand.", "I'm good."],
  Double: ["Double down.", "I'll double."],
  Split: ["Split them.", "Let's split."],
  Insure: ["I'll take insurance."],
  Decline: ["No insurance, thanks."],
  Surrender: ["I surrender."],
};

export function dealerLine(s) {
  if (s.phase === "insurance") return "Insurance, anyone?";
  if (s.phase === "play") {
    const { n, soft } = score(s.hands[s.i].cards);
    const hand = s.hands.length > 1 ? `Hand ${s.i + 1}. ` : "";
    return hand + (soft ? "Soft " : "") + n + ".";
  }
  if (s.phase !== "result") return "";
  const dealer = score(s.dealer).n;
  const h = s.hands[0];
  const natural = dealer === 21 && s.dealer.length === 2;
  if (s.hands.length > 1) {
    const wins = s.hands.filter((hand) => hand.net > 0).length;
    if (wins === s.hands.length) return "You win every hand.";
    return wins
      ? `You win ${wins} ${wins === 1 ? "hand" : "hands"}.`
      : s.hands.every((hand) => hand.net === 0)
        ? "All hands push."
        : "No winning hands this round.";
  }
  if (h.fold) return "Surrender. Half back.";
  if (natural)
    return h.net === 0 ? "Two blackjacks. Push." : "Dealer has blackjack.";
  if (h.label === "Blackjack") return "Blackjack! Nicely played.";
  if (score(h.cards).n > 21) return "That's a bust.";
  if (dealer > 21) return "Dealer busts. You win.";
  if (h.net === 0) return `${dealer} apiece. Push.`;
  return `Dealer has ${dealer}. ${h.net > 0 ? "You win." : "Dealer wins."}`;
}

export function tableSpeech(
  settings,
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
) {
  let pending = false;
  function stop() {
    if (pending) synth.cancel();
    pending = false;
  }
  function say(role, text) {
    if (
      !synth ||
      !Utterance ||
      !text ||
      !settings[role] ||
      settings.mute ||
      !settings.volume
    )
      return;
    const quality = (voice) =>
      /natural|premium|enhanced|neural/i.test(voice.name)
        ? 2
        : Number(voice.default);
    const voices = synth
      .getVoices()
      .filter((v) => /^en([-_]|$)/i.test(v.lang))
      .sort((a, b) => quality(b) - quality(a));
    const player = role === "playerVoice";
    const voice = voices[player ? 1 : 0] || voices[0];
    const line = new Utterance(text);
    if (voice) line.voice = voice;
    line.lang = voice?.lang || "en-US";
    line.pitch = player ? 1.05 : 0.95;
    line.rate = player ? 1.04 : 1;
    line.volume = settings.volume / 100;
    pending = true;
    synth.speak(line);
  }
  function turn(s, action) {
    // Drop stale prompts on a new decision. Leave the player's line ahead of the result.
    if (action) stop();
    const lines = choices[action];
    if (lines)
      say("playerVoice", lines[Math.floor(Math.random() * lines.length)]);
    say("dealerVoice", dealerLine(s));
  }
  return { turn, stop };
}
