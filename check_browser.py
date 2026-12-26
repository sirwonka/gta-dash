"""Run with uv run --with playwright python check_browser.py while npm start is active."""

import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

BASE = (
    os.environ.get("DASH_BASE_URL", "http://127.0.0.1:4173/gta-dash/").rstrip("/") + "/"
)
URL = BASE + "play.html"


def verify(browser):
    page = browser.new_page(viewport={"width": 1024, "height": 600})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on(
        "console", lambda msg: errors.append(msg.text) if msg.type == "error" else None
    )
    page.on("requestfailed", lambda req: errors.append(req.url))
    page.on(
        "response", lambda res: errors.append(res.url) if res.status >= 400 else None
    )
    page.on(
        "request",
        lambda req: (
            errors.append(req.url)
            if urlsplit(req.url).netloc != urlsplit(URL).netloc
            else None
        ),
    )
    page.add_init_script("""
        window.played = []
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function(...args) {
            window.played.push([this.buffer.duration, this.context.state, this.loop])
            return start.apply(this,args)
        }
    """)
    page.goto(BASE, wait_until="networkidle")
    info = json.loads(page.locator('script[type="application/ld+json"]').text_content())
    assert info["name"] == "GTA Dash" and info["trailer"]["duration"] == "PT6S"
    assert page.locator(".course").count() == 5
    page.click(".intro .watch")
    page.wait_for_function('document.querySelector("video").ended', timeout=20000)
    assert page.locator("video").evaluate("v=>v.duration") == 6
    page.keyboard.press("Escape")
    page.click(".course:last-child")
    page.wait_for_selector("#start")
    assert page.inner_text("#name").lower() == "starry nights"
    page.click("#nextRoute")
    assert page.inner_text("#name").lower() == "neon night tour"
    page.goto(URL, wait_until="networkidle")
    page.set_default_timeout(5000)
    page.click("#how")
    page.click("#mainAction")
    page.click("#garage")
    page.click('[aria-label="Venom"]')
    page.click("#done")
    page.reload(wait_until="networkidle")
    page.click("#garage")
    assert page.inner_text("#paintName").lower() == "venom"
    page.click("#done")
    page.click("#start")
    page.wait_for_function(
        "played.some(([duration,state,loop])=>duration>10&&state==='running'&&loop)"
    )
    page.keyboard.press("KeyP")
    assert page.inner_text("#heading").lower() == "paused"
    page.click("#modal .audio")
    page.click("#modal .audio")
    page.click("#retry")

    # Watch the public progress bar and play the opening chart in real time.
    # This drives the same keyboard handler as manual play, with no access to game state.
    page.evaluate("""
        () => {
          const inputs=[[4.55,'KeyA'],[12.55,'KeyD'],[17.50,'Space'],[20.55,'KeyD'],
                        [28.55,'KeyA'],[35.50,'Space']]
          function follow() {
            const beat=41*Number(document.querySelector('#progress').style.transform.slice(7,-1))
            if (inputs.length && beat>=inputs[0][0]) {
              const code=inputs.shift()[1]
              for (const type of ['keydown','keyup']) window.dispatchEvent(new KeyboardEvent(type,{code}))
            }
            if(inputs.length && document.querySelector('#modal').hidden) requestAnimationFrame(follow)
          }
          follow()
        }
    """)
    page.wait_for_selector("#modal", timeout=35000)
    result = page.inner_text("#stats").lower()
    print("First route", result, flush=True)
    assert "route clear" in page.inner_text("#heading").lower()
    assert "0 hits" in result and "38 gems" in result
    page.click("#mainAction")
    assert page.inner_text("#routeName").lower() == "ocean drive heat"
    for stage in range(2, 6):
        if stage > 2:
            page.click("#nextRoute")
            page.click("#start")
        page.wait_for_function("(n)=>played.filter(x=>x[2]).length>=n", arg=stage + 1)
        page.click("#pauseRun")
        page.click("#exit")
    page.click("#nextRoute")
    assert "12,900" in page.inner_text("#best")
    page.click("#practice")
    page.click("#start")
    page.wait_for_selector("#modal", timeout=18000)
    assert page.inner_text("#mainAction").lower() == "checkpoint"
    page.click("#mainAction")
    page.keyboard.press("Escape")
    distance = page.inner_text("#stats").split("%")[0].split()[-1]
    assert int(distance) >= 19
    page.click("#exit")
    played = page.evaluate("played")
    assert len({duration for duration, _, loop in played if loop}) == 5
    print("Decoded audio durations", sorted({round(x[0], 2) for x in played}))
    page.reload(wait_until="networkidle")
    assert "12,900" in page.inner_text("#best")
    phone = browser.new_page(
        viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True
    )
    phone.on("pageerror", lambda exc: errors.append(str(exc)))
    phone.goto(URL, wait_until="networkidle")
    for button in [
        "#start",
        "#left",
        "#jump",
        "#right",
        "#pauseRun",
        "#mainAction",
        "#pauseRun",
        "#exit",
    ]:
        phone.tap(button, timeout=5000)
    assert phone.is_visible("#home")
    assert not errors, errors
    print(
        "Chrome passed • garage, records, audio, victory, practice, retry, touch and network isolation"
    )


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome", args=["--enable-unsafe-swiftshader"]
        )
        try:
            verify(browser)
        finally:
            browser.close()
