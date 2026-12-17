"""Run with Playwright and Chromium. All browser traffic is intercepted locally."""
import base64
import json
import os
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
ORIGIN = "https://directory.test/"
API = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
messages, errors, unexpected = [], [], []
responses = [401, 200]
failures = [503]

def serve(route):
    url = route.request.url
    if url == API:
        assert route.request.headers["authorization"] == "Bearer mock"
        raw = route.request.post_data_json["raw"]
        messages.append(base64.urlsafe_b64decode(raw + "==="))
        return route.fulfill(status=responses.pop(0), json={}, headers={"Access-Control-Allow-Origin":"*"})
    if url == ORIGIN + "speakers.json" and failures:
        return route.fulfill(status=failures.pop(), body="temporarily unavailable")
    if url.startswith(ORIGIN):
        path = urlparse(url).path.lstrip("/") or "index.html"
        if path in ("index.html","topics.js","cv.js","vendor/fflate.js","store.js","portals.js","app.js","style.css","search.js","speakers.json"):
            return route.fulfill(path=ROOT / path)
    unexpected.append(url)
    route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None)
    page = browser.new_page()
    page.set_default_timeout(4000)
    page.route("**/*", serve)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("""try{localStorage.setItem('shortlist','{broken')}catch{}
        window.open = url => { document.title = url }
        window.google = {accounts:{oauth2:{initTokenClient:({callback})=>({
         requestAccessToken:()=>callback({access_token:'mock',expires_in:3600})
        })}}}""")
    page.goto(ORIGIN)
    page.click("#retry")
    expect(page.locator("article")).to_have_count(15)
    def check_dot(selector, host="body"):
        item = page.locator(selector).first
        item.hover()
        expect(item).to_have_css("cursor", "none")
        expect(page.locator(host + " > #mouseDot")).to_be_visible()
        assert page.locator("#mouseDot").count() == 1
    check_dot("h1")
    check_dot(".name")
    check_dot("#customize")
    page.click("#customize")
    check_dot("#save","#preferences")
    page.click('[data-key="pointer"][data-value="Native"]')
    expect(page.locator("#mouseDot")).to_be_hidden()
    page.click("#save")
    page.reload()
    page.locator("h1").hover()
    expect(page.locator("html")).to_have_attribute("data-pointer","Native")
    expect(page.locator("#customize")).to_have_css("cursor","pointer")
    page.click("#customize")
    page.click('[data-key="pointer"][data-value="White dot"]')
    check_dot("#save","#preferences")
    page.click("#save")
    page.reload()
    check_dot("article")
    page.locator("#query").hover()
    expect(page.locator("#mouseDot")).to_be_hidden()
    expect(page.locator("#query")).to_have_css("cursor","text")
    page.select_option("#limit","20")
    page.click("#more")
    expect(page.locator("article")).to_have_count(40)
    page.fill("#query","AI + pharma")
    page.press("#query","Enter")
    name = page.locator(".name").first
    expect(name).to_have_text("G. Narahari Sastry")
    page.locator(".bookmark").first.click()
    page.reload()
    page.click("#saved")
    expect(page.locator("article")).to_have_count(1)
    name.click()
    check_dot("#profileName","#panel")
    page.locator("#body").hover()
    expect(page.locator("#mouseDot")).to_be_hidden()
    assert not page.is_visible("#login")
    page.click("#compose")
    draft = parse_qs(urlparse(page.title()).query)
    assert draft["to"] == ["gnsastry@bt.iith.ac.in"]
    assert draft["body"] == [page.input_value("#body")]
    page.click("details summary")
    page.fill("#client","test.apps.googleusercontent.com")
    page.click("#login")
    page.click("#send")
    expect(page.locator("#status")).to_contain_text("placeholders")
    page.fill("#body","Seminar invitation — नमस्ते")
    page.click("#close")
    name.click()
    expect(page.locator("#body")).to_have_value("Seminar invitation — नमस्ते")
    page.on("dialog", lambda d:d.accept())
    page.click("#send")
    expect(page.locator("#status")).to_contain_text("401")
    page.click("#login")
    page.click("#send")
    expect(page.locator("#status")).to_contain_text("Gmail accepted")
    expect(page.locator("#send")).to_be_disabled()
    assert len(messages) == 2 and b'To: gnsastry@bt.iith.ac.in' in messages[-1]
    assert "नमस्ते" in base64.b64decode(messages[-1].split(b"\r\n\r\n")[1]).decode()
    page.click("#close")
    page.click("#browse")
    page.select_option("#route","Mentor")
    name.click()
    expect(page.locator("#to")).to_have_value("")
    expect(page.locator("#status")).to_have_text("")
    page.click("#close")
    page.select_option("#route","Speaker")
    name.click()
    expect(page.locator("#to")).to_have_value("lets.speak@speakin.co")
    page.click("#close")
    for width in [375,1350]:
        page.set_viewport_size({"width":width,"height":800})
        for layout in ["Directory","Split","Spotlight","Gallery"]:
            page.click("#customize")
            page.click(f'[data-key="template"][data-value="{layout}"]')
            page.click("#save")
            expect(page.locator("html")).to_have_attribute("data-template",layout)
            assert page.evaluate("document.body.scrollWidth") <= width
    page.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})""")
    page.reload()
    expect(page.locator("article")).to_have_count(15)
    page.locator(".bookmark").first.click()
    page.click("#saved")
    expect(page.locator("article")).to_have_count(1)
    browser.close()
    assert not errors and not unexpected, (errors, unexpected)
    print("UI, storage, recovery and mock Gmail tests passed")
