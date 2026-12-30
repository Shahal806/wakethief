"""Exercise the shipped Pages build with Chromium and the in-game pilot."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_request(self, code, size=None):
        if int(code) >= 400:
            super().log_request(code, size)


def menu_focus(page):
    page.get_by_role("button", name="Settings", exact=True).focus()
    page.keyboard.press("Enter")
    assert page.locator("#list button:focus").inner_text().startswith("Picture")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("ArrowRight")
    assert page.locator("#list button:focus").inner_text().startswith("Music")
    page.keyboard.press("Tab")
    assert page.locator("#list button:focus").inner_text().startswith("Sound")
    page.keyboard.press("Escape")
    assert page.locator("#list button:focus").inner_text() == "Settings"


def campaign(page):
    def click(label):
        page.get_by_role("button", name=label, exact=True).click()

    click("Begin")
    page.keyboard.press("p")
    click("Restart this ship")
    page.evaluate("() => { __w.sim.road = .01; __w.frame(.03) }")
    click("Try that ship again")
    page.evaluate("__w.sim.seed = 3")
    for ship in range(5):
        # Skip rendering intermediate ticks, retaining the final victory event.
        result = page.evaluate("""() => {
            const {sim, bot, frame} = __w
            const start = sim.cur
            for (let i = 0; i < 40000; i++) {
                sim.step(bot(), 1 / 60)
                if (sim.mode !== 'play') break
                sim.events.length = 0
                if (sim.cur !== start) break
            }
            frame(.03)
            return [start, sim.cur, sim.mode, document.querySelector('#place').textContent]
        }""")
        target = min(ship + 1, 4)
        expected = [ship, target, "won" if ship == 4 else "play", str(target + 1)]
        assert result == expected, (result, expected)
        print("Cleared ship", ship + 1)
    click("Race again")
    assert page.evaluate("__w.sim.cur === 0 && __w.sim.mode === 'play'")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    page.context.set_offline(True)
    page.reload()
    click("Begin")
    page.evaluate("__w.frame(.03)")
    assert page.locator("#order").inner_text()


def silent_start(page):
    page.context.set_offline(False)
    page.add_init_script("""
        window.AudioContext = window.webkitAudioContext = class {
            constructor() { throw new Error('Audio unavailable') }
        }
    """)
    page.reload()
    page.get_by_role("button", name="Begin").click()
    page.evaluate("__w.frame(.03)")
    assert page.locator("#order").is_visible()
    page.keyboard.press("p")
    page.get_by_role("button", name="Back to it").click()
    assert page.locator("#menu").is_hidden()


def main():
    site = Path(__file__).resolve().parents[1] / "docs"
    handler = partial(Handler, directory=str(site))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--enable-unsafe-swiftshader"])
        try:
            page = browser.new_page(viewport={"width": 800, "height": 480})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.set_default_timeout(90000)
            page.goto(f"http://127.0.0.1:{server.server_port}/?manual&q=low")
            menu_focus(page)
            campaign(page)
            silent_start(page)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
