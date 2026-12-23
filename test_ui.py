"""Browser walk-through with a fake backend: nothing leaves the machine.
pip install playwright && python -m playwright install chromium. Set CHROMIUM to reuse a browser."""
import json, os, uuid
from pathlib import Path
from urllib.parse import urlparse, parse_qsl
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
ORIGIN = "https://directory.test/"
FILES = ("index.html","style.css","search.js","topics.js","cv.js","store.js","app.js","portals.js","vendor/fflate.js")
users, errors, unexpected = {}, [], []
tables = {n: [] for n in ("members","celebrities","contacts","bookings","events")}

def backend(route, url):
    """Just enough of the REST API. Access rules are tested for real in test_db.mjs."""
    req, path = route.request, urlparse(url).path
    body = req.post_data_json if req.post_data else None
    me = req.headers.get("authorization", "Bearer ")[7:]
    def reply(data, status=200): route.fulfill(status=status, json=data, headers={"Access-Control-Allow-Origin":"*"})
    if path == "/auth/v1/signup":
        users[body["email"]] = {"id": str(uuid.uuid4()), "user_metadata": body["data"]}
    if path.startswith("/auth/v1/") and body:
        user = users[body["email"]]
        return reply({"access_token": user["id"], "refresh_token": "r", "expires_in": 3600, "user": user})
    if path.startswith("/auth/"): return reply(None)
    name = path.split("sc_")[1]
    rows = tables[name]
    filters = {k: v.split(".",1)[1] for k,v in parse_qsl(urlparse(url).query) if v.startswith(("eq.","is."))}
    match = [r for r in rows if all(str(r.get(k)).lower() == v for k,v in filters.items())]
    if name == "members": match = [r for r in match if r["id"] == me]
    if name == "bookings": match = [r for r in match if me in (r["place_id"], r["celebrity_id"])]
    if name == "contacts":
        match = [r for r in match if r["id"] == me or any(b["celebrity_id"] == r["id"] and b["place_id"] == me and b["status"] == "accepted" for b in tables["bookings"])]
    if req.method == "GET":
        query = dict(parse_qsl(urlparse(url).query))
        start = int(query.get("offset", 0))
        return reply(match[start:start + int(query.get("limit", 1000))])
    if req.method == "PATCH":
        for r in match: r.update(body)
    elif req.method == "DELETE":
        for r in match: rows.remove(r)
    else:
        if name == "bookings":
            body.update(id=str(uuid.uuid4()), place_id=me, status="pending",
                        celebrity_name=next(c["name"] for c in tables["celebrities"] if c["id"] == body["celebrity_id"]))
        if name == "events": body["place_id"] = me
        if name in ("celebrities","contacts"):
            body.setdefault("owner", me)
            old = next((r for r in rows if r["id"] == body.get("id")), {})
            body = {**old, **body}
        body.setdefault("id", me)
        rows[:] = [r for r in rows if r["id"] != body["id"]] + [body]
    reply(None)

def serve(route):
    url = route.request.url
    if url.startswith("https://fltevkopvuvumlxuqwud.supabase.co/"): return backend(route, url)
    if url.startswith(ORIGIN):
        path = urlparse(url).path.lstrip("/") or "index.html"
        if path in FILES: return route.fulfill(path=ROOT / path)
    unexpected.append(url)
    route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None)
    page = browser.new_page(viewport={"width":1280,"height":900})
    page.set_default_timeout(5000)
    page.route("**/*", serve)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("dialog", lambda d: d.accept())
    shots = os.environ.get("SHOTS")
    def shot(name):
        if shots: page.screenshot(path=f"{shots}/{name}.png")
    def account(role, new=True):
        page.click("#account")
        if new:
            page.click("#switchAuth")
            page.select_option("[name=kind]", role)
        page.fill("#auth [name=email]", role + "@example.org")
        page.fill("#auth [name=password]", "synthetic testing only")
        page.click("#authGo")
        page.wait_for_selector("#create")
    def fill(values):
        for k,v in values.items(): page.fill(f"#record [name={k}]", v)

    page.goto(ORIGIN)
    expect(page.locator("#summary")).to_contain_text("No celebrities have published")

    account("celebrity")
    page.click("#create")
    page.set_input_files("#cv", {"name":"cv.txt","mimeType":"text/plain","buffer":b"Asha Example\nasha@example.org\nCity: Chennai\nAbout me\nPlayback singer."})
    expect(page.locator("#record [name=name]")).to_have_value("Asha Example")
    page.click("#commitRecord")
    expect(page.locator("#saveMsg")).to_contain_text("at least one")
    for t in ("Singer","Dancer"): page.check(f"input[value={t}]")
    page.check("#share")
    shot("1-profile-form")
    page.click("#commitRecord")
    page.wait_for_selector("text=Public in the directory")
    page.reload()                       # still logged in afterwards
    expect(page.locator("#account")).to_have_text("Log out")
    page.click("#mine")
    page.wait_for_selector("text=Public in the directory")
    page.click("#account")

    expect(page.locator("article")).to_have_count(1)
    page.click(".name")
    expect(page.locator("#detail")).not_to_contain_text("asha@example.org")
    expect(page.locator("#editor")).to_be_hidden()
    page.click("[data-book=one_to_one]")
    expect(page.locator("#authMsg")).to_contain_text("Log in or sign up")
    page.click("#entry .exit")

    account("place")
    page.click("#browse")
    shot("2-place-directory")
    page.click(".name")
    shot("3-profile-panel")
    page.click("[data-book=one_to_one]")
    fill(dict(place_name="Sample Hall", booking_date="2099-01-05", start_time="10:00", topic="Voice coaching", message="Could we meet?"))
    page.select_option("[name=mode]", "in_person")
    page.click("#commitRecord")   # blocked: in person needs a meeting place
    expect(page.locator("#workspace")).to_be_visible()
    page.select_option("[name=mode]", "online")
    shot("4-one-to-one-form")
    page.click("#commitRecord")
    expect(page.locator("#requests")).to_contain_text("Pending")
    page.click("#browse")
    page.click(".name")
    page.click("[data-book=event]")
    fill(dict(booking_date="2099-02-10", start_time="18:00", venue="Main auditorium", city="Chennai", audience="500", budget="0", description="Annual day evening"))
    shot("5-event-form")
    page.click("#commitRecord")
    expect(page.locator("#requests article")).to_have_count(2)
    expect(page.locator("#requests")).not_to_contain_text("asha@example.org")
    page.click("#create")
    fill(dict(name="Spring fest", org="Sample Hall", event_date="2099-03-01", city="Chennai", bio="Open stage"))
    page.check("#share")
    page.click("#commitRecord")
    page.wait_for_selector("text=Open to celebrities")
    page.click("#account")

    account("celebrity", False)
    expect(page.locator("#requests article")).to_have_count(2)
    expect(page.locator("#events")).to_contain_text("Spring fest")
    shot("6-celebrity-inbox")
    page.locator("#requests article", has_text="1-to-1").locator("[data-status=accepted]").click()
    page.locator("#requests article", has_text="Event at").locator("[data-status=declined]").click()
    expect(page.locator("#requests")).to_contain_text("Declined")
    page.click("#account")

    account("place", False)
    expect(page.locator("#requests")).to_contain_text("asha@example.org")
    shot("7-place-accepted")
    page.click("[data-write]")
    expect(page.locator("#to")).to_have_value("asha@example.org")
    page.click("#close")
    page.locator("[data-status=cancelled]").first.click()
    expect(page.locator("#requests")).to_contain_text("Cancelled")
    page.click("#account")

    # Admin, with enough profiles to need a second page from the API.
    towns = ("Mumbai","Chennai","Delhi")
    tables["celebrities"] += [dict(id=f"s{i}", owner=None, is_demo=True, published=True, name=f"Sample {i:04}", types=["Comedian"],
        skills=[], role="", org="", city=towns[i % 3], bio="Sample.", experience="", linkedin="",
        accomplishments=["Won a sample award"], past_events=["Sample fest"], languages=["Hindi"], followers=5000, popularity=i % 90) for i in range(1005)]
    users["admin@example.org"] = {"id":"adm", "user_metadata":{}}
    tables["members"].append({"id":"adm", "kind":"admin"})
    page.reload()
    expect(page.locator("#summary")).to_contain_text("of 1,006")
    page.select_option("#sort", "popular")
    expect(page.locator("article").first.locator(".pop b")).to_have_text("89")
    shot("12-popular")
    page.locator(".name").first.click()
    expect(page.locator("#detail")).to_contain_text("Won a sample award")
    expect(page.locator("#detail")).to_contain_text("Past events")
    shot("11-detail")
    page.keyboard.press("Escape")
    page.select_option("#sort", "score")
    page.select_option("#near", "Chennai")
    expect(page.locator("article").first).to_contain_text("Chennai · here")
    page.select_option("#near", "")
    page.select_option("#sort", "location")
    expect(page.locator("article").first).to_contain_text("Chennai")
    page.click("#typeChips >> text=Singer")
    expect(page.locator("article")).to_have_count(1)
    page.click("#typeChips >> text=All")
    shot("9-directory")
    account("admin", False)
    expect(page.locator("#adminCount")).to_contain_text("1,006")
    page.click("#create")
    page.check("input[value=Actor]")
    fill(dict(name="Added By Admin", city="bangalore", bio="Direct entry.", accomplishments="First\nSecond", languages="Hindi, English", followers="1200"))
    page.click("#commitRecord")
    expect(page.locator("#adminCount")).to_contain_text("1,007")
    page.fill("#adminFind", "Added By")
    expect(page.locator("#adminList .own")).to_have_count(1)
    expect(page.locator("#adminList")).to_contain_text("Bengaluru")
    page.click("#adminList [data-edit]")
    page.fill("#record [name=city]", "Pune")
    page.click("#commitRecord")
    expect(page.locator("#adminList")).to_contain_text("Pune")
    shot("10-admin")
    page.click("#account")

    for width in (375, 1280):
        page.set_viewport_size({"width":width,"height":800})
        for layout in ("Directory","Split","Spotlight","Gallery"):
            page.click("#customize")
            page.click(f'[data-key="template"][data-value="{layout}"]')
            page.click("#save")
            assert page.evaluate("document.body.scrollWidth") <= width, (layout, width)
    page.set_viewport_size({"width":375,"height":800})
    shot("8-mobile")
    browser.close()
    assert not errors and not unexpected, (errors, unexpected)
    print("Signup, publish, both booking types, accept/decline, contact reveal and layout checks passed")
