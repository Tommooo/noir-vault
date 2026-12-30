import { MARK } from "@/lib/film";

/**
 * The film's sound, made on the spot with Web Audio, so there is nothing to download: a low hum that swells
 * as the gold moves, and one bright drop when it lands. Off until someone asks for it.
 */
export type FilmSound = { follow: (progress: number, speed: number) => void; stop: () => void };

/** Slow metal in a big room. */
function room(context: AudioContext, seconds: number) {
  const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
  }
  return buffer;
}

export function startFilmSound(): FilmSound {
  const context = new AudioContext();
  void context.resume();
  const now = () => context.currentTime;

  const out = context.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.5, now(), 0.6);
  out.connect(context.destination);
  const echo = context.createConvolver();
  echo.buffer = room(context, 3.4);
  const wet = context.createGain();
  wet.gain.value = 0.55;
  echo.connect(wet).connect(out);

  const soft = context.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 170;
  soft.Q.value = 0.6;
  const hum = context.createGain();
  hum.gain.value = 0.16;
  soft.connect(hum);
  hum.connect(out);
  hum.connect(echo);
  const voices = [55, 55.4, 82.4, 110.3].map((pitch, i) => {
    const voice = context.createOscillator();
    voice.type = i < 2 ? "sawtooth" : "sine";
    voice.frequency.value = pitch;
    const level = context.createGain();
    level.gain.value = i < 2 ? 0.34 : 0.5;
    voice.connect(level).connect(soft);
    voice.start();
    return voice;
  });

  function drop() {
    // A falling drop rings upwards as it closes over.
    for (const [from, to, long, loud] of [
      [620, 1480, 0.16, 0.34],
      [1240, 2350, 0.09, 0.12],
    ]) {
      const ring = context.createOscillator();
      const level = context.createGain();
      ring.frequency.setValueAtTime(from, now());
      ring.frequency.exponentialRampToValueAtTime(to, now() + long);
      level.gain.setValueAtTime(0.0001, now());
      level.gain.exponentialRampToValueAtTime(loud, now() + 0.008);
      level.gain.exponentialRampToValueAtTime(0.0001, now() + long * 2.6);
      ring.connect(level);
      level.connect(out);
      level.connect(echo);
      ring.start();
      ring.stop(now() + long * 3);
    }
  }

  let last: number | null = null;
  const onHide = () => void (document.hidden ? context.suspend() : context.resume());
  document.addEventListener("visibilitychange", onHide);

  return {
    follow(progress, speed) {
      // Loudest while the metal is moving, and gone once the print is on the wall.
      const wall = 1 - Math.min(1, Math.max(0, (progress - MARK.pull) / 0.25));
      const push = Math.min(1, Math.abs(speed) * 3);
      hum.gain.setTargetAtTime((0.12 + 0.3 * push) * wall, now(), 0.25);
      soft.frequency.setTargetAtTime(150 + 520 * push + 260 * progress, now(), 0.3);
      if (last !== null && last < MARK.hit && progress >= MARK.hit) drop();
      last = progress;
    },
    stop() {
      document.removeEventListener("visibilitychange", onHide);
      out.gain.setTargetAtTime(0, now(), 0.12);
      setTimeout(() => {
        for (const voice of voices) voice.stop();
        void context.close();
      }, 600);
    },
  };
}
