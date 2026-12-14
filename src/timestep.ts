// The first RAF timestamp can predate the end of synchronous WebGL startup.
// Never advance physics or cooldowns backwards, or simulate a suspended tab.
export function frameSeconds(last: number, now: number) {
  return Math.max(0, Math.min(0.067, (now - last) / 1000));
}
