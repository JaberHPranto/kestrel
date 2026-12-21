"""
Browser smoke test for the on-page inspector.

Loads the built extension into Chrome, opens a shadcn-style sample page, then hovers, selects,
measures with Alt, walks to the parent with the arrow key and turns the inspector off.
Screenshots of each step land in scripts/smoke/out/ so you can eyeball the overlay.

    KESTREL_E2E=1 pnpm build          # keeps host access so the test can inject the script
    pip install playwright
    CHROME=/path/to/chrome-for-testing python3 scripts/smoke/run.py

Branded Google Chrome ignores --load-extension; use Chrome for Testing or Chromium.
"""

import asyncio
import json
import os
import subprocess
import sys
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent
EXT = ROOT.parents[1] / "apps/extension/.output/chrome-mv3"
OUT = ROOT / "out"
PORT = int(os.environ.get("PORT", "8765"))
URL = f"http://localhost:{PORT}/page.html"

ENABLE = """async (url) => {
  const [tab] = await chrome.tabs.query({ url: url + '*' });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['/content-scripts/content.js'] });
  return chrome.tabs.sendMessage(tab.id, { id: 1, type: 'inspector:set-enabled', data: { enabled: true }, timestamp: Date.now() });
}"""
STATE = """async (url) => {
  const [tab] = await chrome.tabs.query({ url: url + '*' });
  return chrome.tabs.sendMessage(tab.id, { id: 2, type: 'inspector:get-state', data: undefined, timestamp: Date.now() });
}"""


def check(condition: bool, message: str) -> None:
    print(("ok   " if condition else "FAIL ") + message)
    if not condition:
        sys.exit(1)


async def main() -> None:
    OUT.mkdir(exist_ok=True)
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "-d", str(ROOT)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as p:
            ctx = await p.chromium.launch_persistent_context(
                str(OUT / "profile"), executable_path=os.environ.get("CHROME"), headless=False,
                args=["--headless=new", "--window-size=1280,760", f"--disable-extensions-except={EXT}", f"--load-extension={EXT}"],
                no_viewport=True)
            await ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=f"http://localhost:{PORT}")
            sw = ctx.service_workers[0] if ctx.service_workers else await ctx.wait_for_event("serviceworker")
            ext_id = sw.url.split("/")[2]
            page = await ctx.new_page()
            await page.goto(URL)

            res = (await sw.evaluate(ENABLE, URL))["res"]
            check(res["enabled"] is True, "inspector turns on")

            await page.mouse.move(640, 300)
            await page.wait_for_timeout(200)
            await page.screenshot(path=OUT / "1-hover.png")

            await page.mouse.click(640, 300)
            await page.wait_for_timeout(200)
            await page.keyboard.press("ArrowUp")
            await page.wait_for_timeout(200)
            state = (await sw.evaluate(STATE, URL))["res"]
            sel = state["selection"]
            check(sel is not None and sel["description"]["slot"] == "card", "arrow up selects the parent card")
            check(sel["box"]["edges"]["padding"]["top"] == 24, "card padding reads 24px")
            check(round(sel["box"]["border"]["width"]) == 320, "card width reads 320px")
            await page.screenshot(path=OUT / "2-selected.png")

            await page.keyboard.down("Alt")
            await page.mouse.move(640, 200)
            await page.wait_for_timeout(250)
            await page.screenshot(path=OUT / "3-measure.png")
            await page.keyboard.up("Alt")

            panel = await ctx.new_page()
            await panel.set_viewport_size({"width": 400, "height": 900})
            tab_id = await sw.evaluate("async (url) => (await chrome.tabs.query({ url: url + '*' }))[0].id", URL)
            await panel.goto(f"chrome-extension://{ext_id}/sidepanel.html?tabId={tab_id}")
            await page.bring_to_front()
            await page.wait_for_timeout(800)
            await panel.screenshot(path=OUT / "4-panel.png", full_page=True)
            check(await panel.get_by_text("shadcn Card").count() > 0, "side panel shows the selected card")
            await panel.get_by_role("button", name="Copy element for Claude Code").click()
            await panel.get_by_role("button", name="Copy element for Claude Code").get_by_text("Copied").wait_for()
            await page.bring_to_front()
            ref = await page.evaluate("navigator.clipboard.readText()")
            check(ref.startswith("`<div>` (Card)") and "Source: `src/components/pricing.tsx" in ref
                  and ref.strip().splitlines()[-1].startswith("Selector:"),
                  f"Copy for Claude Code describes the element, its source, then the selector ({ref.splitlines()[0]})")

            # Tailwind tab: edit classes live
            await panel.get_by_role("tab", name="Tailwind").click()
            field = panel.get_by_role("combobox", name="Add a class")
            await field.wait_for()
            check(await panel.get_by_text("shadcn tokens").count() > 0, "Tailwind tab picks up the page's shadcn tokens")
            await field.fill("p-8")
            await field.press("Enter")
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check("p-8" in sel["description"]["classes"], "typing p-8 adds the class to the element")
            check(sel["box"]["edges"]["padding"]["top"] == 32, "the injected CSS makes p-8 take effect (32px)")
            await field.fill("bg-primary")
            await field.press("Enter")
            await page.wait_for_timeout(300)
            bg = await page.evaluate("getComputedStyle(document.querySelectorAll('[data-slot=card]')[1]).backgroundColor")
            check(bg not in ("rgb(255, 255, 255)", ""), f"bg-primary resolves the page token ({bg})")
            await panel.get_by_role("button", name="Reset").click()
            await page.wait_for_timeout(300)
            await panel.get_by_role("button", name="p-6", exact=True).focus()
            await panel.keyboard.press("ArrowUp")
            await page.wait_for_timeout(300)
            await panel.keyboard.press("ArrowUp")
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check("p-8" in sel["description"]["classes"] and "p-6" not in sel["description"]["classes"],
                  f"↑ twice on p-6 steps to p-8 in place ({' '.join(sel['description']['classes'])})")
            check(sel["box"]["edges"]["padding"]["top"] == 32, "the stepped class takes effect (32px)")
            await panel.get_by_role("button", name="Change p-8 to p-7").click()
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check("p-7" in sel["description"]["classes"], "the − button steps back to p-7")
            await panel.get_by_role("button", name="Undo").click()
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check("p-8" in sel["description"]["classes"] and "p-7" not in sel["description"]["classes"],
                  "the panel's Undo takes back the latest edit (p-7 → p-8)")
            # Type controls: pick a size, then step it up
            await panel.get_by_label("Size", exact=True).select_option("text-lg")
            await page.wait_for_timeout(300)
            size = await page.evaluate("getComputedStyle(document.querySelectorAll('[data-slot=card]')[1]).fontSize")
            check(size == "18px", f"the Size menu sets text-lg ({size})")
            await panel.get_by_role("button", name="Larger size").click()
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check("text-xl" in sel["description"]["classes"] and "text-lg" not in sel["description"]["classes"],
                  "+ steps the size to text-xl in place")
            await panel.get_by_role("button", name="Center").click()
            await page.wait_for_timeout(300)
            align = await page.evaluate("getComputedStyle(document.querySelectorAll('[data-slot=card]')[1]).textAlign")
            check(align == "center", "Align → Center adds text-center")
            await panel.screenshot(path=OUT / "11-type.png", full_page=True)
            await panel.get_by_role("button", name="Reset").click()
            await page.wait_for_timeout(300)
            await panel.get_by_role("button", name="shadow-sm", exact=True).click()
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check("shadow-sm" not in sel["description"]["classes"], "clicking a class switches it off")
            await panel.bring_to_front()
            await panel.get_by_role("button", name="p-6", exact=True).focus()
            await panel.screenshot(path=OUT / "5-tailwind.png", full_page=True)
            await page.bring_to_front()
            await panel.get_by_role("button", name="Reset").click()
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check(sel["description"]["classes"] == sel["originalClasses"], "Reset restores the original classes")

            # Project theme: paste a globals.css, then use a token that only it defines
            await panel.get_by_text("Paste CSS instead").click()
            await panel.get_by_label("Stylesheet text").fill(
                "@import 'tailwindcss';\n:root{--primary:#000}\n@theme inline {\n  --color-brand: #ff5a1f;\n}")
            await panel.get_by_role("button", name="Use this CSS").click()
            await panel.get_by_text("from your stylesheet").wait_for()
            check(True, "pasted globals.css is read (1 token)")
            field = panel.get_by_role("combobox", name="Add a class")
            await field.fill("bg-brand")
            await field.press("Enter")
            await page.wait_for_timeout(400)
            bg = await page.evaluate("getComputedStyle(document.querySelectorAll('[data-slot=card]')[1]).backgroundColor")
            check(bg == "rgb(255, 90, 31)", f"bg-brand from the imported theme works ({bg})")
            await panel.get_by_role("button", name="Reset").click()
            await page.wait_for_timeout(300)

            # Spacing handles: drag the card's top padding handle down; 2px of pointer per 1px of padding
            def handle_js(name):
                return f"""() => {{
                  const host = document.querySelector('kestrel-hud');
                  const r = host.shadowRoot.querySelector('[data-handle="{name}"]').getBoundingClientRect();
                  return {{ x: r.left + r.width / 2, y: r.top + r.height / 2 }};
                }}"""
            handle = await page.evaluate(handle_js("padding-top"))
            await page.screenshot(path=OUT / "6-handles.png")

            # A click with no movement changes nothing
            await page.mouse.click(handle["x"], handle["y"])
            await page.wait_for_timeout(200)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check(sel["box"]["edges"]["padding"]["top"] == 24 and sel["description"]["slot"] == "card",
                  "clicking a handle without dragging changes nothing")

            await page.mouse.move(handle["x"], handle["y"])
            await page.mouse.down()
            await page.mouse.move(handle["x"], handle["y"] + 16, steps=4)
            await page.mouse.move(handle["x"], handle["y"] + 33, steps=4)
            await page.screenshot(path=OUT / "7-dragging.png")
            # Release far from the handle, then keep moving: the drag must be over
            await page.mouse.move(handle["x"] + 200, handle["y"] + 33, steps=4)
            await page.mouse.up()
            await page.mouse.move(handle["x"] + 200, handle["y"] + 300, steps=6)
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check(sel["box"]["edges"]["padding"]["top"] == 40, f"dragging 33px sets the top padding to 40px ({sel['box']['edges']['padding']['top']})")
            check("pt-10" in sel["description"]["classes"], "the drag wrote pt-10 into the classes")
            check(sel["box"]["edges"]["padding"]["bottom"] == 24, "the other sides are unchanged")
            check(sel["description"]["slot"] == "card", "releasing away from the handle keeps the selection")
            await page.keyboard.press("Control+z")
            await page.wait_for_timeout(300)
            sel = (await sw.evaluate(STATE, URL))["res"]["selection"]
            check(sel["box"]["edges"]["padding"]["top"] == 24 and "pt-10" not in sel["description"]["classes"],
                  "Ctrl+Z undoes the whole drag in one step")

            # Alt alone measures; Alt with another key (a shortcut) doesn't
            await page.bring_to_front()
            await page.keyboard.down("Alt")
            await page.wait_for_timeout(100)
            measuring_js = "() => !!document.querySelector('kestrel-hud').shadowRoot.querySelector('[aria-label=\"Measure: hold Alt\"][aria-pressed=true]')"
            alone = await page.evaluate(measuring_js)
            await page.keyboard.down("Shift")
            await page.wait_for_timeout(100)
            combo = await page.evaluate(measuring_js)
            await page.keyboard.up("Shift")
            await page.keyboard.up("Alt")
            check(alone and not combo, f"Alt alone measures, Alt+Shift doesn't ({alone}, {combo})")

            # Type tool: T, then point at text
            await page.bring_to_front()
            await page.keyboard.press("t")
            h1 = await page.get_by_text("Simple pricing").bounding_box()
            await page.mouse.move(h1["x"] + 20, h1["y"] + h1["height"] / 2)
            await page.wait_for_timeout(200)
            readout = await page.evaluate("() => document.querySelector('kestrel-hud').shadowRoot.querySelector('[data-type-readout]')?.textContent")
            check(readout is not None and "/" in readout and "#" in readout, f"T shows the type readout ({readout})")
            await page.screenshot(path=OUT / "12-type-readout.png")
            await page.keyboard.press("t")

            # Notes: N for note mode, click an element, type, Enter
            pins_js = "() => document.querySelector('kestrel-hud').shadowRoot.querySelectorAll('[data-note-pin]').length"
            await page.bring_to_front()
            await page.keyboard.press("n")
            await page.wait_for_timeout(150)
            pro = await page.get_by_text("Pro", exact=True).bounding_box()
            await page.mouse.click(pro["x"] + pro["width"] / 2, pro["y"] + pro["height"] / 2)
            box = page.get_by_label("Note", exact=True)
            await box.wait_for()
            await box.type("This label can be larger and bolder")
            check(await box.input_value() == "This label can be larger and bolder",
                  "typing n in the note box doesn't trigger the N shortcut")
            await box.press("Enter")
            await page.wait_for_timeout(300)
            pins = await page.evaluate(pins_js)
            check(pins == 1, f"Enter saves the note and pins it ({pins} pin)")
            btn = await page.get_by_text("Get started", exact=True).bounding_box()
            await page.mouse.click(btn["x"] + btn["width"] / 2, btn["y"] + btn["height"] / 2)
            await box.wait_for()
            await box.fill("Padding can be decreased")
            add = page.get_by_role("button", name="Add note")
            await add.click()
            await page.wait_for_timeout(300)
            pins = await page.evaluate(pins_js)
            check(pins == 2, "a second note gets pin 2")
            await page.screenshot(path=OUT / "9-notes.png")
            # Esc cancels an open note box without leaving note mode
            await page.mouse.click(pro["x"] + 5, pro["y"] + pro["height"] / 2)
            await box.wait_for()
            await box.press("Escape")
            await page.wait_for_timeout(150)
            check(await box.count() == 0 and (await sw.evaluate(STATE, URL))["res"]["enabled"],
                  "Esc in the note box closes it and keeps the inspector on")
            await page.keyboard.press("Escape")

            # A class change without a note still reaches the prompt
            team = await page.get_by_text("Team", exact=True).bounding_box()
            await page.mouse.click(team["x"] + team["width"] / 2, team["y"] + team["height"] / 2)
            await panel.get_by_role("tab", name="Tailwind").click()
            field = panel.get_by_role("combobox", name="Add a class")
            await field.fill("underline")
            await field.press("Enter")
            await page.wait_for_timeout(800)

            await panel.get_by_role("tab", name="Notes").click()
            await panel.get_by_text("3 notes on this page").wait_for()
            check(await panel.get_by_text("Class change, no note yet").count() == 1,
                  "a class change without a note shows up as its own entry")
            check(True, "the Notes tab lists both notes")
            await panel.get_by_text("Preview the prompt").click()
            prompt = await panel.locator("pre").inner_text()
            check("1. This label can be larger and bolder" in prompt and '"Pro"' in prompt,
                  "the prompt names the first element by its text")
            check("2. Padding can be decreased" in prompt and '"Get started"' in prompt,
                  "the prompt lists the second element's request")
            check("Source: `src/components/pricing.tsx:24:9`" in prompt,
                  "a dev-build source stamp reaches the prompt")
            check("3. Make the class change I tried on the page" in prompt and "add `underline`" in prompt,
                  "the class change is in the prompt")
            await panel.screenshot(path=OUT / "10-notes-panel.png", full_page=True)
            await panel.get_by_role("button", name="Delete").nth(1).click()
            await panel.get_by_text("2 notes on this page").wait_for()
            await page.wait_for_timeout(300)
            pins = await page.evaluate(pins_js)
            check(pins == 2, "deleting in the panel removes the pin on the page")
            # Resetting the edited element removes its automatic entry
            await panel.get_by_role("tab", name="Tailwind").click()
            await panel.get_by_role("button", name="Reset").click()
            await page.wait_for_timeout(800)
            await panel.get_by_role("tab", name="Notes").click()
            await panel.get_by_text("1 note on this page").wait_for()
            check(True, "Reset removes the class-change entry")

            # Yoink: Y, click an element, copy JSX, step out to the card, save it
            await page.bring_to_front()
            await sw.evaluate("async (url) => { const [t] = await chrome.tabs.query({ url: url + '*' }); await chrome.tabs.update(t.id, { active: true }); }", URL)
            await page.keyboard.press("y")
            btn = await page.get_by_text("Contact sales", exact=True).bounding_box()
            await page.mouse.click(btn["x"] + btn["width"] / 2, btn["y"] + btn["height"] / 2)
            card = page.locator("[data-yoink-card]")
            await card.wait_for()
            await page.get_by_role("button", name="Copy JSX").click()
            await page.get_by_text("JSX copied.").wait_for()
            jsx = await page.evaluate("navigator.clipboard.readText()")
            check(jsx.startswith("<button") and "Contact sales</button>" in jsx, f"Copy JSX copies the element ({jsx[:60]})")
            await page.keyboard.press("ArrowUp")
            await page.wait_for_timeout(200)
            check("Card" in await card.inner_text(), "↑ moves the yoink card to the parent card")
            await page.screenshot(path=OUT / "14-yoink.png")
            await page.get_by_role("button", name="Save to library").click()
            await page.get_by_text("Saved to your library").wait_for(timeout=10000)
            check(True, "Save to library captures the card")
            shot = await sw.evaluate("""async () => {
              const all = await chrome.storage.local.get(null);
              const item = Object.entries(all).find(([k]) => k.startsWith('kestrel:library:item:'))?.[1];
              return item && item.image;
            }""")
            import base64
            (OUT / "15-saved-card.png").write_bytes(base64.b64decode(shot.split(",")[1]))
            from PIL import Image
            saved = Image.open(OUT / "15-saved-card.png")
            check(saved.size == (320, 300), f"the saved picture is the card at its size ({saved.size})")
            # Kestrel's overlay must not be in the picture: the card's padding is plain white there,
            # while the overlay draws a green hatch over it.
            tinted = sum(1 for x in range(2, 22) for y in range(60, 200)
                         if (lambda p: p[1] - p[0] > 12 or p[2] - p[0] > 12)(saved.convert("RGB").getpixel((x, y))))
            check(tinted == 0, f"the picture has no Kestrel overlay in it ({tinted} tinted px)")
            # When Chrome won't capture (no activeTab grant, simulated here by a background tab),
            # the element is drawn from the page instead.
            await sw.evaluate("async (url) => { const [t] = await chrome.tabs.query({ url: url + '*' }); await chrome.tabs.update(t.id, { active: true }); }", f"chrome-extension://{ext_id}/sidepanel.html")
            await page.keyboard.press("Escape")
            go = await page.get_by_text("Get started", exact=True).bounding_box()
            await page.mouse.click(go["x"] + go["width"] / 2, go["y"] + go["height"] / 2)
            await page.get_by_role("button", name="Save to library").click()
            await page.get_by_text("Saved to your library").wait_for(timeout=15000)
            drawn = await sw.evaluate("""async () => {
              const { 'kestrel:library': index } = await chrome.storage.local.get('kestrel:library');
              const item = (await chrome.storage.local.get('kestrel:library:item:' + index[0].id))['kestrel:library:item:' + index[0].id];
              return [item.title, item.image];
            }""")
            (OUT / "16-drawn.png").write_bytes(base64.b64decode(drawn[1].split(",")[1]))
            drawn_img = Image.open(OUT / "16-drawn.png")
            dark = sum(1 for px in drawn_img.convert("RGB").getdata() if sum(px) < 150)
            check(dark > 5000, f"the drawn picture shows the button, not a blank ({dark} dark px)")
            check(drawn[0].startswith('Button "Get started') and drawn_img.size == (270, 40),
                  f"without a capture grant the element is drawn instead ({drawn[0]}, {drawn_img.size})")
            # Drawn pictures keep the page's web fonts (no serif fallback)
            await sw.evaluate("async (url) => { const [t] = await chrome.tabs.query({ url: url + '*' }); await chrome.tabs.update(t.id, { active: true }); }", f"chrome-extension://{ext_id}/sidepanel.html")
            await page.keyboard.press("Escape")
            probe = await page.locator("#font-probe").bounding_box()
            await page.mouse.click(probe["x"] + 40, probe["y"] + probe["height"] / 2)
            await page.get_by_role("button", name="Save to library").click()
            await page.get_by_text("Saved to your library").wait_for(timeout=15000)
            drawn = await sw.evaluate("""async () => {
              const { 'kestrel:library': index } = await chrome.storage.local.get('kestrel:library');
              const item = (await chrome.storage.local.get('kestrel:library:item:' + index[0].id))['kestrel:library:item:' + index[0].id];
              return item.image;
            }""")
            (OUT / "18-drawn-font.png").write_bytes(base64.b64decode(drawn.split(",")[1]))
            await page.locator("#font-probe").screenshot(path=OUT / "18-real-font.png")
            # Kestrel's selection outline is in Playwright's shot, so compare inside it.
            a = Image.open(OUT / "18-drawn-font.png").convert("L")
            b = Image.open(OUT / "18-real-font.png").convert("L").resize(a.size)
            inset = (3, 3, a.size[0] - 3, a.size[1] - 3)
            a, b = a.crop(inset), b.crop(inset)
            diff = sum(abs(x - y) for x, y in zip(a.getdata(), b.getdata())) / (a.size[0] * a.size[1])
            check(diff < 12, f"a drawn picture uses the page's web font (mean difference {diff:.1f})")
            await sw.evaluate("async (url) => { const [t] = await chrome.tabs.query({ url: url + '*' }); await chrome.tabs.update(t.id, { active: true }); }", URL)

            await page.keyboard.press("Escape")
            await page.keyboard.press("Escape")

            # Page tab: the page's colors, fonts and SVGs
            await panel.get_by_role("tab", name="Page", exact=True).click()
            await panel.get_by_text("Copy as @theme").wait_for()
            colors = await panel.get_by_text("Colors (").inner_text()
            check(int(colors.split("(")[1].rstrip(")")) >= 4, f"the Page tab lists the page's colors ({colors})")
            check(await panel.get_by_text("zinc-200 · border").count() == 1,
                  "page colors are named after the nearest Tailwind color")
            check(await panel.get_by_text("primary · text, bg").count() == 1,
                  "a color that matches a page token is named after the token")
            check(await panel.get_by_text("Fonts (").count() == 1 and await panel.get_by_text("Sizes ").count() > 0,
                  "the Page tab lists fonts with their sizes")
            check(await panel.get_by_text("SVGs on this page (1)").count() == 1, "the page's SVG is listed")
            await panel.get_by_role("button", name="Save SVG 1 to the library").click()
            await panel.get_by_text("Saved", exact=True).wait_for()
            await panel.wait_for_timeout(300)
            await panel.screenshot(path=OUT / "13-page.png", full_page=True)

            # Library tab: everything saved, with filters
            await panel.get_by_role("tab", name="Library", exact=True).click()
            await panel.get_by_role("button", name="All 4").wait_for()
            check(await panel.get_by_role("button", name="Open workspace").count() == 1,
                  "the Library tab lists saved items and links to the workspace")
            await panel.get_by_role("button", name="SVGs 1").click()
            check(await panel.get_by_role("button", name="Copy SVG", exact=True).count() == 1 and await panel.get_by_role("button", name="Copy JSX", exact=True).count() == 0, "the SVG filter shows only the saved SVG")
            await panel.get_by_role("button", name="All 4").click()
            # Open a row and tag it with the chip editor
            await panel.get_by_role("button", name='Edit Card "Team $79 Contact sales"').click()
            tag_box = panel.get_by_label('Tags for Card "Team $79 Contact sales"')
            await tag_box.fill("pricing")
            await tag_box.press("Enter")
            await tag_box.fill("card,")
            await panel.get_by_role("button", name="Remove tag card").wait_for()
            check(await panel.get_by_role("button", name="Remove tag pricing").count() == 1,
                  "the chip editor adds tags with Enter and with a comma")
            # Hand-off without a project folder: prompt and picture on the clipboard together
            await panel.get_by_role("button", name="Copy prompt + picture").click()
            await panel.get_by_text("then press Ctrl+V to attach the picture").wait_for()
            await page.bring_to_front()
            clip = await page.evaluate("""async () => {
                const [item] = await navigator.clipboard.read();
                const text = await (await item.getType("text/plain")).text();
                const png = item.types.includes("image/png") ? (await item.getType("image/png")).size : 0;
                return { types: item.types, text, png };
            }""")
            check("image/png" in clip["types"] and clip["png"] > 1000 and "```jsx" in clip["text"]
                  and "Contact sales" in clip["text"] and "original.jsx" not in clip["text"],
                  f"Copy prompt + picture puts the prompt with its code and the PNG on the clipboard ({clip['types']}, {clip['png']} bytes)")
            await panel.bring_to_front()
            await panel.wait_for_timeout(300)
            await panel.screenshot(path=OUT / "16-library.png", full_page=True)
            await panel.get_by_role("button", name='Close Card "Team $79 Contact sales"').click()
            await panel.get_by_role("button", name="pricing", exact=True).first.click()
            check(await panel.get_by_role("button", name="Copy JSX", exact=True).count() == 1,
                  "clicking a tag filters the library by it")
            await panel.get_by_role("button", name="Remove tag pricing").click()

            # Workspace: open an item, read its PROMPT.md, download the references as a .zip
            ws = await ctx.new_page()
            await ws.set_viewport_size({"width": 1400, "height": 900})
            await ws.goto(f"chrome-extension://{ext_id}/workspace.html")
            await ws.get_by_text("4 references").wait_for()
            check(await ws.get_by_role("navigation", name="Filters").get_by_role("button", name="pricing").count() == 1,
                  "the workspace lists the new tag as a filter chip")
            await ws.get_by_role("button", name='Card "Team $79 Contact sales"').click()
            await ws.get_by_label("Note for Claude Code").fill("Use our Card component")
            await ws.get_by_label("Tags", exact=True).click()
            await ws.wait_for_timeout(300)
            prompt_md = await ws.locator("pre").last.inner_text()
            check(prompt_md.startswith('# Build: Card "Team $79 Contact sales"') and "Note: Use our Card component" in prompt_md
                  and "`reference.png`" in prompt_md, "the workspace shows the item's PROMPT.md with its note")
            tree = await ws.locator("pre").first.inner_text()
            check(".kestrel/references/" in tree and "card-team-79-contact-sales-" in tree and "PROMPT.md" in tree,
                  "the detail shows the folder Claude Code gets")
            await ws.get_by_label('Select Card "Team $79 Contact sales"').check()
            await ws.get_by_label('Select Button "Get started"').check()
            tray = ws.get_by_role("region", name="Hand-off")
            await tray.get_by_text("2 references selected").wait_for()
            check(True, "selecting cards opens the hand-off tray")
            await ws.screenshot(path=OUT / "17-workspace.png")
            async with ws.expect_download() as info:
                await tray.get_by_role("button", name="Download .zip").click()
            zip_path = OUT / "references.zip"
            await (await info.value).save_as(zip_path)
            import zipfile
            names = sorted(zipfile.ZipFile(zip_path).namelist())
            folders = sorted({n.rsplit("/", 1)[0] for n in names if n.endswith("/PROMPT.md")})
            check(len(folders) == 2 and any("card-team-79-contact-sales-" in f for f in folders)
                  and ".kestrel/.gitignore" in names and all(f"{f}/reference.png" in names for f in folders),
                  f"the tray's .zip holds a folder per selected item ({len(names)} files)")
            await ws.close()
            await page.bring_to_front()

            # A bottom bar in the page's top layer (like an app shell's tab bar) must not cover the HUD
            covered_js = """() => {
              const host = document.querySelector('kestrel-hud');
              const r = host.shadowRoot.querySelector('[role=toolbar]').getBoundingClientRect();
              return document.elementFromPoint(r.left + 20, r.top + r.height / 2) !== host;
            }"""
            await page.evaluate("""() => {
              const nav = document.createElement('nav');
              nav.id = 'tabbar'; nav.popover = 'manual';
              nav.style.cssText = 'position:fixed;inset:auto 0 0 0;margin:0;width:100%;height:120px;background:#fde;border:0';
              document.body.append(nav); nav.showPopover();
            }""")
            await page.wait_for_timeout(200)
            check(not await page.evaluate(covered_js), "a top-layer tab bar opened later doesn't cover the toolbar")
            await page.evaluate("() => document.getElementById('tabbar').remove()")

            # Toolbar dock: move it to the top, and it stays there after a reload of the HUD
            dock_js = "() => document.querySelector('kestrel-hud').shadowRoot.querySelector('[data-dock]').dataset.dock"
            top_js = "() => document.querySelector('kestrel-hud').shadowRoot.querySelector('[role=toolbar]').getBoundingClientRect().top"
            check(await page.evaluate(dock_js) == "bottom", "the toolbar starts at the bottom")
            await page.evaluate("() => document.querySelector('kestrel-hud').shadowRoot.querySelector('[aria-label=\"Move toolbar to the top\"]').click()")
            await page.wait_for_timeout(200)
            top = await page.evaluate(top_js)
            check(await page.evaluate(dock_js) == "top" and top < 80, f"the arrow button moves it to the top (y={top})")
            await page.screenshot(path=OUT / "8-toolbar-top.png")
            stored = await sw.evaluate("async () => (await chrome.storage.local.get('kestrel:toolbar-dock'))['kestrel:toolbar-dock']")
            check(stored == "top", "the choice is remembered")
            await page.evaluate("() => document.querySelector('kestrel-hud').shadowRoot.querySelector('[aria-label=\"Move toolbar to the bottom\"]').click()")
            await page.wait_for_timeout(200)

            # CSS card: I toggles it; it follows the pointer, else shows the selection
            if not (await sw.evaluate(STATE, URL))["res"]["enabled"]:
                await sw.evaluate(ENABLE, URL)
            await page.bring_to_front()
            card_btn = page.get_by_role("button", name="Show the CSS card (I)")
            check(await card_btn.count() == 1 and await card_btn.get_attribute("aria-pressed") == "false",
                  "the toolbar has a CSS card toggle, off by default")
            await page.keyboard.press("Escape")  # clear any selection
            await page.wait_for_timeout(200)
            if not (await sw.evaluate(STATE, URL))["res"]["enabled"]:
                await sw.evaluate(ENABLE, URL)
            await page.mouse.move(5, 5)
            await page.keyboard.press("i")
            hover_box = await page.locator("#font-probe").bounding_box()
            await page.mouse.move(hover_box["x"] + 20, hover_box["y"] + hover_box["height"] / 2)
            css_card = page.locator("[data-css-card]")
            await css_card.wait_for()
            text = await css_card.inner_text()
            check("PageFont" in text and "28px" in text and "Regular" in text,
                  f"pressing I shows the CSS card for what the pointer is over ({text.splitlines()[0:2]})")
            check(await page.get_by_role("button", name="Hide the CSS card (I)").get_attribute("aria-pressed") == "true",
                  "the toolbar button shows the card is on")
            pro = page.locator("[data-kestrel-src]").first
            pro_box = await pro.bounding_box()
            await page.mouse.click(pro_box["x"] + pro_box["width"] - 6, pro_box["y"] + 6)
            await page.wait_for_timeout(300)
            text = await css_card.inner_text(timeout=5000)
            check(text.startswith("Selected") and "24px" in text and "12px" in text and "#ffffff" in text,
                  f"on the selection, the card shows its padding, radius and background ({text.splitlines()[0:2]})")
            await page.screenshot(path=OUT / "21-css-card.png")
            saved = await sw.evaluate("async () => (await chrome.storage.local.get('kestrel:hud:css-card'))['kestrel:hud:css-card']")
            check(saved is True, "the CSS card setting is remembered")
            await page.keyboard.press("i")
            await page.wait_for_timeout(200)
            check(await css_card.count() == 0, "pressing I again hides it")

            # Review tab: AI design critique, with OpenRouter answered by the test
            sent = {}

            async def openrouter(route):
                req = route.request
                path = req.url.split("/api/v1", 1)[-1]
                if path == "/key":
                    sent["auth"] = req.headers.get("authorization")
                    await route.fulfill(json={"data": {"label": "test", "limit": None, "usage": 0.1}})
                elif path == "/models":
                    await route.fulfill(json={"data": [
                        {"id": "openai/gpt-old", "name": "Old model", "created": 1, "architecture": {"input_modalities": ["text", "image"]}},
                        {"id": "anthropic/claude-sonnet-test", "name": "Anthropic: Claude Sonnet Test", "created": 2, "architecture": {"input_modalities": ["text", "image"]}},
                        {"id": "text/only", "name": "Text only", "created": 3, "architecture": {"input_modalities": ["text"]}},
                    ]})
                else:
                    body = json.loads(req.post_data or "{}")
                    sent.setdefault("bodies", []).append(body)
                    sent["body"] = body
                    if "response_format" in body:
                        # Like a model that can't do structured output: an empty answer.
                        await route.fulfill(json={"choices": [{"message": {"content": ""}, "finish_reason": "stop"}]})
                        return
                    text = next(part["text"] for part in body["messages"][1]["content"] if part["type"] == "text")
                    import re as _re
                    if body["messages"][0]["content"].startswith("You are a senior frontend engineer"):
                        sent["ask"] = body
                        asked = _re.search(r"Question about (e\d+) ", text).group(1)
                        reply = {"answer": "The button sits lower because the card's text above it is taller than in the next card.",
                                 "causes": [{"ref": asked, "property": "margin-top", "value": "16px", "explanation": "mt-4 stacks under content of a different height."}],
                                 "fix": {"ref": asked, "add": ["h-12"], "remove": ["h-10"]}}
                        await route.fulfill(json={"choices": [{"message": {"content": json.dumps(reply)}}]})
                        return
                    button = _re.search(r'(e\d+) <button> \(Button\) "Get started"', text)
                    ref = button.group(1) if button else None
                    reply = {"summary": "Clean cards; the main button is a little small.", "points": [
                        {"ref": ref, "severity": "high", "category": "touch", "title": "Button is below the 44px touch target",
                         "detail": "Get started is 40px tall; make it 44px.", "fix": {"add": ["h-11"], "remove": ["h-10"]}},
                        {"ref": None, "severity": "low", "category": "spacing", "title": "Cards could breathe more",
                         "detail": "The 24px gap between cards is tight for this width.", "fix": None},
                    ]}
                    await route.fulfill(json={"choices": [{"message": {"content": "```json\n" + json.dumps(reply) + "\n```"}}]})

            await ctx.route("https://openrouter.ai/api/v1/**", openrouter)
            if not (await sw.evaluate(STATE, URL))["res"]["enabled"]:
                await sw.evaluate(ENABLE, URL)
            await page.bring_to_front()
            await page.get_by_role("button", name="Get started").click()
            await page.keyboard.press("ArrowUp")
            await page.wait_for_timeout(300)
            await panel.get_by_role("tab", name="Review").click()
            await panel.get_by_label("OpenRouter API key").fill("sk-or-v1-test")
            await panel.get_by_role("button", name="Connect").click()
            await panel.get_by_role("heading", name="Design review").wait_for()
            check(sent.get("auth") == "Bearer sk-or-v1-test", "connecting checks the key with OpenRouter")
            check(await panel.get_by_role("button", name="Selection", exact=False).get_attribute("aria-pressed") == "true",
                  "the review starts on the selection")
            await panel.get_by_label("Anything in particular? (optional)").fill("the button feels small")
            await panel.get_by_role("button", name="Review design").click()
            await panel.get_by_text("Button is below the 44px touch target").wait_for(timeout=30000)
            body = sent["body"]
            parts = body["messages"][1]["content"]
            image = next(p["image_url"]["url"] for p in parts if p["type"] == "image_url")
            text = next(p["text"] for p in parts if p["type"] == "text")
            first, retry = sent["bodies"][0], sent["bodies"][-1]
            check(first["model"] == "anthropic/claude-sonnet-test" and first["response_format"]["type"] == "json_schema"
                  and first["provider"]["require_parameters"] is True,
                  "the review asks the newest Claude Sonnet that takes pictures for structured output first")
            check(len(sent["bodies"]) == 2 and "response_format" not in retry,
                  "an empty structured answer is retried as plain JSON, and text parts are read")
            check(image.startswith("data:image/jpeg") and len(image) > 5000 and '"Get started"' in text
                  and "They asked you to look at: the button feels small" in text and "(Card)" in text,
                  f"the model gets a picture of the area and its measured elements ({len(image)} chars)")
            check(await panel.get_by_text("2 to fix in").count() == 1 and await panel.get_by_text("Fix first").count() == 1,
                  "the panel lists the points, most important first")
            height_js = "() => [...document.querySelectorAll('button')].find(b => b.textContent === 'Get started').getBoundingClientRect().height"
            await panel.get_by_role("button", name="Try it").click()
            await page.wait_for_timeout(400)
            check(round(await page.evaluate(height_js)) == 44, "Try it applies the fix on the page (40px → 44px)")
            await panel.wait_for_timeout(300)
            await panel.screenshot(path=OUT / "19-review.png", full_page=True)
            await panel.get_by_role("button", name="Undo").click()
            await page.wait_for_timeout(400)
            check(round(await page.evaluate(height_js)) == 40, "Undo puts the button back")
            await panel.get_by_role("button", name="Add note").first.click()
            await panel.get_by_role("button", name="Noted").wait_for()
            notes = await sw.evaluate("async (url) => (await chrome.storage.local.get(`kestrel:notes:${url}`))[`kestrel:notes:${url}`]", URL.split("?")[0])
            last = (notes or [{}])[-1]
            check("44px touch target" in last.get("text", "") and "Suggested: remove `h-10`, add `h-11`." in last.get("text", "")
                  and last.get("target", {}).get("text") == "Get started",
                  "Add note leaves a note on that element, with the suggested change")
            await panel.get_by_role("button", name="Settings").click()
            await panel.get_by_role("option", name="Anthropic: Claude Sonnet Test").wait_for(state="attached")
            check(await panel.get_by_role("option", name="Text only").count() == 0, "settings list only models that take pictures")
            await panel.get_by_role("button", name="Done").click()
            # Why is this off? A question about the selected button
            await page.bring_to_front()
            await page.get_by_role("button", name="Get started", exact=True).click()
            await page.wait_for_timeout(300)
            await panel.bring_to_front()
            await panel.get_by_role("button", name="Why is this off?").click()
            await panel.get_by_text('About Button "Get started"').wait_for()
            await panel.get_by_role("button", name="Why isn't this aligned with its neighbour?").click()
            check(await panel.get_by_label("Your question").input_value() == "Why isn't this aligned with its neighbour?",
                  "a ready-made question fills the box")
            await panel.get_by_role("button", name="Ask", exact=True).click()
            await panel.get_by_text("The button sits lower because").wait_for(timeout=30000)
            ask_text = next(p["text"] for p in sent["ask"]["messages"][1]["content"] if p["type"] == "text")
            ask_image = next(p["image_url"]["url"] for p in sent["ask"]["messages"][1]["content"] if p["type"] == "image_url")
            check(("Why isn't this aligned with its neighbour?" in ask_text and "Near misses (edges and centers within 8px of each other):" in ask_text
                  and '<button> (Button) "Get started"' in ask_text and "Contact sales" in ask_text and ask_image.startswith("data:image/jpeg")),
                  "the question goes with the button, its neighbours, near misses and a marked picture")
            check(await panel.get_by_text("margin-top: 16px").count() == 1, "the answer lists the property behind it")
            await panel.get_by_role("button", name="Try it").click()
            await page.wait_for_timeout(400)
            check(round(await page.evaluate(height_js)) == 48, "Try it applies the fix (40px → 48px)")
            await panel.screenshot(path=OUT / "20-ask.png", full_page=True)
            await panel.get_by_role("button", name="Undo").click()
            await page.wait_for_timeout(400)
            check(round(await page.evaluate(height_js)) == 40, "Undo puts it back")
            await panel.get_by_role("button", name="Add note").click()
            await panel.get_by_role("button", name="Noted").wait_for()
            notes = await sw.evaluate("async (url) => (await chrome.storage.local.get(`kestrel:notes:${url}`))[`kestrel:notes:${url}`]", URL.split("?")[0])
            last = (notes or [{}])[-1]
            check(last.get("text", "").startswith("Why isn't this aligned with its neighbour? The button sits lower")
                  and "Suggested: remove `h-10`, add `h-12`." in last.get("text", ""),
                  "Add note keeps the question, the answer and the suggested change")
            await panel.get_by_role("button", name="Review the design").click()
            check(await panel.get_by_text("Button is below the 44px touch target").count() == 1,
                  "switching back keeps the design review")

            await ctx.unroute("https://openrouter.ai/api/v1/**")

            # Ctrl+Shift+K on the page closes the open panel (Kestrel handles the key itself)
            await page.bring_to_front()
            await page.keyboard.press("Escape")
            await page.keyboard.press("Control+Shift+K")
            await page.wait_for_timeout(500)
            check(panel.is_closed(), "Ctrl+Shift+K on the page closes the open panel")

            await page.keyboard.press("Escape")
            await page.keyboard.press("Escape")
            await page.wait_for_timeout(200)
            check((await sw.evaluate(STATE, URL))["res"]["enabled"] is False, "Esc twice turns it off")
            await ctx.close()
    finally:
        server.terminate()
    print(json.dumps({"screenshots": str(OUT)}))


asyncio.run(main())
