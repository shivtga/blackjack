// Short, locally synthesized table sounds. Unlock audio on the first gesture.
let ctx, master, room, noise;

export function sound(settings, type, wait = 0) {
  if (!window.AudioContext) return;
  if (!ctx) {
    if (!navigator.userActivation?.hasBeenActive && navigator.userActivation)
      return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    src.buffer = noise;
    src.loop = true;
    filter.frequency.value = 420;
    room = ctx.createGain();
    room.gain.value = master.gain.value = 0;
    src.connect(filter).connect(room).connect(master);
    src.start();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  master.gain.setTargetAtTime(
    settings.mute ? 0 : settings.volume / 100,
    now,
    0.006,
  );
  room.gain.setTargetAtTime(settings.ambient ? 0.16 : 0, now, 0.08);
  if (!type || settings.mute) return;
  const category = ["win", "loss", "push"].includes(type)
    ? "result"
    : ["chip", "stack", "remove"].includes(type)
      ? "chip"
      : "cards";
  if (!settings[category]) return;
  function pulse(offset, hz, end, duration, level, paper = false) {
    const start = now + wait / 1000 + offset;
    const envelope = ctx.createGain();
    const source = paper ? ctx.createBufferSource() : ctx.createOscillator();
    const node = paper ? ctx.createBiquadFilter() : source;
    if (paper) {
      source.buffer = noise;
      node.type = "bandpass";
      source.connect(node);
    }
    node.frequency.setValueAtTime(hz, start);
    node.frequency.exponentialRampToValueAtTime(end, start + duration);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(
      level,
      start + (paper ? 0.018 : 0.003),
    );
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    node.connect(envelope).connect(master);
    source.start(start, paper ? Math.random() : 0);
    source.stop(start + duration + 0.01);
  }
  function clink(at, pitch) {
    pulse(at, 980 * pitch, 920 * pitch, 0.08, 0.16);
    pulse(at, 2670 * pitch, 2450 * pitch, 0.052, 0.09);
    pulse(at + 0.013, 4100, 1400, 0.07, 0.4, true);
  }
  if (category === "chip") {
    clink(0, type === "remove" ? 0.7 : 1);
    clink(0.051, 1.2);
    if (type === "stack") clink(0.11, 0.87);
  } else if (type === "win") {
    [1, 1.26, 1.5].forEach((ratio, i) =>
      pulse(i * 0.065, 640 * ratio, 640 * ratio, 0.48, 0.12),
    );
  } else if (type === "loss") {
    pulse(0, 310, 118, 0.45, 0.18);
    pulse(0.08, 203, 82, 0.4, 0.12);
  } else if (type === "push") {
    pulse(0, 460, 460, 0.23, 0.12);
  } else if (type === "tap") {
    pulse(0, 230, 85, 0.12, 0.25);
    pulse(0.065, 210, 90, 0.12, 0.18);
  } else {
    pulse(0, type === "flip" ? 4100 : 1600, 680, 0.23, 0.46, true);
    pulse(0.065, 3300, 900, 0.15, 0.29, true);
    pulse(0.105, 210, 70, 0.1, 0.14);
  }
}
