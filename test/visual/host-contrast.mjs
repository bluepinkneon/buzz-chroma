import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { measure } from "../measure.mjs";

const app = process.argv[2];
if (!app) throw new Error("Pass a Buzz app checkout with Playwright installed");
const { chromium, webkit } = createRequire(join(resolve(app), "package.json"))("@playwright/test");
const read = path => readFile(join(app, "src", path), "utf8");
const [tokens, aliases, shell, sheets, toasts, search, bundle] = await Promise.all([
  read("shared/design-system/styles/tokens.css"),
  read("shared/styles/tokens.css"),
  read("shared/styles/globals.css"),
  read("features/messages/ComposerSheet.module.css"),
  read("shared/design-system/styles/overlays.css"),
  read("app/shell/SearchChoices.css"),
  readFile(process.argv[3] ?? new URL("../../dist/plugin.js", import.meta.url), "utf8"),
]);

function hostRule(css, selector, property) {
  const rule = css.split(selector + " {").slice(1)
    .map(part => part.split("}")[0])
    .find(block => block.includes(property));
  assert(rule, "Host rule changed: " + selector + " / " + property);
  return selector + " {" + rule + "}";
}

const rules = [
  hostRule(shell, ".shell-workspace :where([data-sidebar-cards] [data-sidebar-card])", "--surface-sheet-card"),
  hostRule(sheets, ".sheet", "--surface-message-raised"),
  hostRule(toasts, ".buzz-toast-actions", "--affordance-toast"),
  hostRule(search, ".search-peek-keys", "--surface-inset-subtle"),
  hostRule(search, '&[data-tone="chat"]', "--surface-categorical-purple")
    .replace('&[data-tone="chat"]', ".search-category"),
];
const fixture = `<!doctype html><style>
${tokens}
${aliases}
${rules.join("\n")}
html { background: var(--bg-app); color: var(--text-standard); }
.fixture-sheet { position: relative; inset: auto; background: var(--surface-popover); }
[data-sidebar-card] { background: var(--surface-panel); color: var(--text-navigation); }
.received { background: var(--surface-message); color: var(--text-standard); }
.received:hover { background: var(--surface-message-hover); }
.received a { color: var(--text-message-link); }
.own { background: var(--surface-message-own); color: var(--text-message-own); }
.received .reaction { background: var(--affordance-reaction-self); color: var(--text-reaction-self); }
.own .reaction { background: var(--affordance-reaction-self-own); color: var(--text-reaction-self-own); }
.search-peek-keys { color: var(--text-subtle); }
.search-category { background: var(--peek-fill); color: var(--peek-ink); }
.merged { background: var(--surface-categorical-purple); color: var(--text-categorical-purple); }
.toast { background: var(--interaction-fill); color: var(--text-standard); }
.toast:hover { background: var(--interaction-hover); }
.toast:active { background: var(--interaction-pressed); }
.local { background: var(--surface-popover); }
.legacy { background: var(--surface); color: var(--accent); }
.legacy:hover { background: var(--surface-accent); }
html[data-keyboard-navigation] .legacy:focus-visible { outline: 2px solid var(--focus); }
.preview { background: var(--accent-9); color: var(--accent-ink); }
</style>
<div class="shell-workspace"><aside data-sidebar-cards><div data-sidebar-card>Navigation</div></aside></div>
<div class="sheet fixture-sheet">
  <div class="received">Received <a href="#notes">link</a> <span class="reaction">2</span></div>
  <div class="own">Sent <span class="reaction">2</span></div>
</div>
<footer class="search-peek-keys">Search shortcuts</footer>
<span class="search-category" aria-label="Chat category">◆</span>
<span class="merged">Merged</span>
<div class="buzz-toast-actions"><button class="toast">Retry</button></div>
<section class="local"><button class="legacy">Scoped control</button></section>
<div class="preview" data-accent="magenta" data-color-mode="light">Accent preview</div>`;

function sample(element) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const rgba = value => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data, byte => byte / 255);
  };
  const elementStyle = getComputedStyle(element);
  let backdrop = element;
  while (rgba(getComputedStyle(backdrop).backgroundColor)[3] === 0) backdrop = backdrop.parentElement;
  return {
    ink: rgba(elementStyle.color),
    fill: rgba(getComputedStyle(backdrop).backgroundColor),
    focus: rgba(elementStyle.outlineColor),
  };
}

for (const [name, engine] of [["WebKit", webkit], ["Chromium", chromium]]) {
  const browser = await engine.launch();
  let minimumFocusContrast = Infinity;
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const url = "http://colors.test/";
    await page.route(url, route => route.fulfill({ contentType: "text/html", body: fixture }));
    for (const host of ["dark", "light"]) for (const appearance of ["light", "dark", "auto"]) {
      await page.goto(url);
      await page.mouse.move(900, 700);
      await page.evaluate(host => { document.documentElement.dataset.colorMode = host; }, host);
      const original = await page.locator(".preview").evaluate(sample);
      const before = await page.locator(".received").evaluate(sample);
      await page.evaluate(async ({ bundle, host, appearance }) => {
        document.documentElement.setAttribute("data-keyboard-navigation", "");
        document.querySelector(".local").dataset.colorMode =
          (appearance === "auto" ? host : appearance) === "light" ? "dark" : "light";
        const moduleUrl = URL.createObjectURL(new Blob([bundle], { type: "text/javascript" }));
        const plugin = await import(moduleUrl);
        URL.revokeObjectURL(moduleUrl);
        let api;
        const cleanups = [];
        plugin.apply({
          provide: (_name, service) => { api = service; },
          react: { createElement() {} },
          pages: { register() {} },
          effect: fn => cleanups.push(fn()),
        });
        const look = api.setLook({ preset: "blue-pink-neon", appearance });
        window.useBuzzDefault = () => look.update({ ...api.getLook(), theme: "default" });
        window.unloadFixture = () => cleanups.reverse().forEach(fn => fn?.());
      }, { bundle, host, appearance });

      const check = async (selector, state = "resting", minimum = 4.5) => {
        const { ink, fill } = await page.locator(selector).evaluate(sample);
        const ratio = measure(ink, fill).wcag;
        assert(ratio >= minimum, `${name} ${host}/${appearance} ${selector} ${state}: ${ratio.toFixed(2)}:1`);
      };
      for (const selector of ["[data-sidebar-card]", ".received", ".received a", ".received .reaction",
        ".own", ".own .reaction", ".search-peek-keys", ".merged", ".toast", ".legacy"]) await check(selector);
      await check(".search-category", "resting", 3);
      await page.locator(".received").hover();
      await check(".received a", "hover");
      const toast = page.locator(".toast");
      await toast.hover();
      await check(".toast", "hover");
      await page.mouse.down();
      await check(".toast", "pressed");
      await page.mouse.up();
      const control = page.locator(".legacy");
      await control.hover();
      await check(".legacy", "hover");
      await page.keyboard.press("Tab");
      await control.focus();
      assert(await control.evaluate(element => element.matches(":focus-visible")));
      const { focus } = await control.evaluate(sample);
      const { fill } = await page.locator(".local").evaluate(sample);
      const focusContrast = measure(focus, fill).wcag;
      minimumFocusContrast = Math.min(minimumFocusContrast, focusContrast);
      assert(focusContrast >= 3, `${name} ${host}/${appearance}: scoped focus outline ${focusContrast.toFixed(2)}:1`);
      const scope = await page.locator(".local").evaluate(element => {
        const style = getComputedStyle(element);
        return ["surface", "surface-hover", "surface-accent", "text-muted"].map((role, index) => [
          style.getPropertyValue(`--${role}`).trim(),
          style.getPropertyValue(`--${["surface-panel", "affordance-subtle-hover", "affordance-selected", "text-subtle"][index]}`).trim(),
        ]);
      });
      for (const [alias, semantic] of scope) assert.equal(alias, semantic);
      assert.deepEqual(await page.locator(".preview").evaluate(sample), original);
      await page.mouse.move(900, 700);
      await page.evaluate(() => window.useBuzzDefault());
      assert.deepEqual(await page.locator(".received").evaluate(sample), before);
      await page.evaluate(() => window.unloadFixture());
      assert.equal(await page.locator("html").getAttribute("data-bluepinkneon"), null);
    }
    console.log(`${name}: six Buzz/Colors appearance combinations passed, minimum scoped focus contrast ${minimumFocusContrast.toFixed(2)}:1`);
  } finally {
    await browser.close();
  }
}
