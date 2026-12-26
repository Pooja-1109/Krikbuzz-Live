import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const publicDir = path.resolve(process.cwd(), "public");

describe("PWA manifest, icons, and Vercel config", () => {
  it("provides a valid installable manifest matching exact Krikbuzz Live requirements", () => {
    const manifestPath = path.join(publicDir, "manifest.webmanifest");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

    expect(manifest.name).toBe("Krikbuzz Live");
    expect(manifest.short_name).toBe("Krikbuzz");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.background_color).toBe("#101B35");
    expect(manifest.theme_color).toBe("#101B35");

    const icons = manifest.icons || [];
    expect(icons.some((i) => i.sizes === "192x192" && i.type === "image/png")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.type === "image/png" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.type === "image/png" && i.purpose === "maskable")).toBe(true);

    for (const icon of icons) {
      const iconPath = path.join(publicDir, icon.src.replace(/^\//, ""));
      expect(fs.existsSync(iconPath)).toBe(true);
      const buf = fs.readFileSync(iconPath);
      expect(buf.slice(0, 8).toString("hex")).toBe("89504e470d0a1a0a"); // Real PNG signature
    }
  });

  it("configures Vercel headers for sw.js and manifest.webmanifest MIME type", () => {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8")
    );
    const headers = vercelConfig.headers || [];
    const swRule = headers.find((h) => h.source === "/sw.js");
    const manifestRule = headers.find((h) => h.source === "/manifest.webmanifest");

    expect(swRule?.headers?.some((h) => h.key === "Cache-Control" && h.value.includes("no-cache"))).toBe(true);
    expect(manifestRule?.headers?.some((h) => h.key === "Content-Type" && h.value.includes("application/manifest+json"))).toBe(true);
  });

  it("includes push, notificationclick, and offline shell handlers in sw.js", () => {
    const sw = fs.readFileSync(path.join(publicDir, "sw.js"), "utf8");
    expect(sw).toContain('addEventListener("install"');
    expect(sw).toContain('addEventListener("activate"');
    expect(sw).toContain('addEventListener("fetch"');
    expect(sw).toContain('addEventListener("push"');
    expect(sw).toContain('addEventListener("notificationclick"');
    expect(sw).toContain("/icons/icon-maskable-512.png");
    expect(sw).toContain('url.pathname.startsWith("/api/")');
  });
});
