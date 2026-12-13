import { soundFiles, type SoundEvent, type SoundLoop } from "../shared/sounds";

type Point = { x: number; z: number };

export function createSounds(listener: () => Point, initiallyMuted = false) {
  let muted = initiallyMuted;
  const playing = new Set<HTMLAudioElement>();
  const loops = new Map<string, HTMLAudioElement>();
  const failed = new Set<string>();
  const volume = (point: Point) => {
    const at = listener();
    return Math.max(.25, 1 - Math.hypot(at.x - point.x, at.z - point.z) / 25);
  };
  function create(sound: keyof typeof soundFiles) {
    const file = soundFiles[sound];
    if (failed.has(file)) return;
    const audio = new Audio(`${import.meta.env?.BASE_URL ?? "/"}sounds/${file}`);
    audio.muted = muted;
    audio.addEventListener("error", () => {
      if (!failed.has(file)) console.warn(`Could not load sound: ${audio.src}`);
      failed.add(file);
    });
    return audio;
  }
  const play = (audio: HTMLAudioElement, onFailure?: () => void) => { void audio.play().catch(() => { onFailure?.(); /* Browser may require interaction first. */ }); };
  function stop() {
    for (const audio of loops.values()) audio.pause();
    loops.clear();
  }
  const unlock = () => { for (const audio of loops.values()) if (audio.paused && !audio.error) play(audio); };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return {
    oneShot(event: SoundEvent) {
      if (muted) return;
      const audio = create(event.sound);
      if (audio) {
        playing.add(audio);
        const finished = () => playing.delete(audio);
        audio.addEventListener("ended", finished, { once: true });
        audio.addEventListener("error", finished, { once: true });
        audio.volume = volume(event);
        play(audio, finished);
      }
    },
    setMuted(value: boolean) {
      muted = value;
      for (const audio of loops.values()) audio.muted = value;
      for (const audio of playing) audio.muted = value;
    },
    update(active: SoundLoop[]) {
      const ids = new Set(active.map((loop) => loop.id));
      for (const [id, audio] of loops) if (!ids.has(id)) { audio.pause(); loops.delete(id); }
      for (const loop of active) {
        let audio = loops.get(loop.id);
        if (!audio) {
          audio = create(loop.sound);
          if (!audio) continue;
          audio.loop = true;
          audio.volume = volume(loop);
          loops.set(loop.id, audio);
          play(audio);
        } else audio.volume = volume(loop);
      }
    },
    stop,
    dispose() { stop(); for (const audio of playing) audio.pause(); playing.clear(); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); },
  };
}
