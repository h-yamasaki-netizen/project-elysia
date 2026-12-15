// Optional Mesa software driver for CI hosts without a physical GPU.
import { existsSync } from "node:fs";
import { chromium } from "playwright";
export function browser() {
  const mesa = process.env.MESA === "1";
  return chromium.launch({
    executablePath:
      process.env.CHROME ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    args: mesa
      ? [
          "--use-gl=angle",
          "--use-angle=gl-egl",
          "--enable-features=VulkanFromANGLE",
          "--ignore-gpu-blocklist",
          "--disable-software-rasterizer",
          "--enable-gpu",
          "--ozone-platform=headless",
        ]
      : ["--enable-unsafe-swiftshader"],
    env: mesa
      ? {
          ...process.env,
          EGL_PLATFORM: "surfaceless",
          LIBGL_ALWAYS_SOFTWARE: "1",
          GALLIUM_DRIVER: "llvmpipe",
          LP_NUM_THREADS: "3",
        }
      : process.env,
  });
}
