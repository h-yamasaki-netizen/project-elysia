import { browser } from "../check.mjs";
try {
  const p = await browser.newPage({
    viewport: { width: 420, height: 260 },
    isMobile: true,
    hasTouch: true,
  });
  await p.goto("http://localhost:3000/?test");
  await p.waitForFunction(() => window.game, null, { timeout: 120000 });
  console.log(
    await p.evaluate(async () => {
      const { echo, effects } = await import("/assets/vfx/effects.ts");
      return Array.from({ length: 11 }, () => {
        const s = performance.now();
        echo(window.game.player.root);
        const dt = performance.now() - s;
        effects(0.4);
        return dt;
      });
    }),
  );
} finally {
  await browser.close();
}
