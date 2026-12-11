#!/usr/bin/env python3
"""MOTORPG browser acceptance checks.

Run against an isolated local origin, never a real user's garage:
  python tests/acceptance.py --base-url http://127.0.0.1:8137/

Requires Playwright and an installed Chromium headless browser. The default
browser is Playwright's managed Chromium; --browser-executable accepts an
already installed executable. Test setup imports an explicit v2 fixture using
the application's UI. Assertions inspect the persisted record and downloaded
files, without using the Fitting implementation to calculate expected results.

These are technical acceptance tests, not a rider study or a physical-device
test. Failures retain a screenshot and the visible text in the output folder.
"""

from __future__ import annotations

import argparse
import copy
import json
import re
import time
import traceback
from pathlib import Path
from typing import Callable

from playwright.sync_api import Browser, Page, expect, sync_playwright


GEAR = ("helmet", "jacket", "gloves", "pants", "boots")
PRIVATE_NOTE = "QA_PRIVATE_NOTE_DO_NOT_SHARE"
PRIVATE_SIZE = "QA_SIZE_43"
FUTURE_NAME = "QA будущие серые мотоботы"


def item(key: str, slot: str, name: str, shape: str, color: str = "auto") -> dict:
    return {"id": key, "slot": slot, "name": name, "type": shape,
            "color": color, "size": PRIVATE_SIZE if slot == "boots" else "",
            "note": PRIVATE_NOTE if slot == "boots" else ""}


def fixture_v2() -> dict:
    items = [
        item("bike-white", "bike", "Triumph Speed Triple 1050 R, 2016", "road", "white"),
        item("helmet-city", "helmet", "Arai Quantic", "city", "black"),
        item("jacket-city", "jacket", "LS2 Apex", "sport", "black"),
        item("gloves-city", "gloves", "FIVE RFX1", "sport", "bw"),
        item("pants-city", "pants", "LS2 MP156 Travel", "tour", "black"),
        item("boots-city", "boots", "TCX Street 3 WP", "city"),
        item("boots-sport", "boots", "TCX S-TR1 WP", "sport"),
        item("jacket-spare", "jacket", "REV’IT! Sand 4 H2O", "tour"),
    ]
    city = {"bike": "bike-white", "helmet": "helmet-city", "jacket": "jacket-city",
            "gloves": "gloves-city", "pants": "pants-city", "boots": "boots-city"}
    return {"format": "motorpg-garage", "version": 2, "id": "qa-garage",
            "revision": 0, "active": "set-city", "items": items,
            "sets": [{"id": "set-city", "name": "Город", "slots": city},
                     {"id": "set-sport", "name": "Спорт", "slots": {**city, "boots": "boots-sport"}}]}


READ_OWN = """() => new Promise((resolve, reject) => {
  const req = indexedDB.open('motorpg-armory-beta', 1);
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('garages')) { db.close(); resolve(null); return; }
    const tx = db.transaction('garages', 'readonly');
    const get = tx.objectStore('garages').get('own');
    get.onsuccess = () => { const value = get.result || null; db.close(); resolve(value); };
    get.onerror = () => { db.close(); reject(get.error); };
  };
})"""


class Acceptance:
    def __init__(self, browser: Browser, base_url: str, output: Path):
        self.browser, self.base_url, self.output = browser, base_url, output
        self.results: list[dict] = []
        self.contexts = []
        self.pages: list[Page] = []
        self.errors: list[str] = []

    def context(self, width: int = 390, height: int = 844):
        context = self.browser.new_context(viewport={"width": width, "height": height},
                                           accept_downloads=True, locale="ru-RU")
        self.contexts.append(context)
        def add_page(page: Page):
            self.pages.append(page)
            page.set_default_timeout(6000)
            page.on("pageerror", lambda error: self.errors.append(str(error)))
        context.on("page", add_page)
        return context

    def page(self, query: str = "?garage=own", width: int = 390, height: int = 844) -> Page:
        page = self.context(width, height).new_page()
        self.goto(page, query)
        return page

    def goto(self, page: Page, query: str):
        page.goto(self.base_url + query, wait_until="networkidle")
        expect(page.locator("#app h1")).to_be_visible()

    @staticmethod
    def act(page: Page, name: str, suffix: str = "", within: str = ""):
        locator = page.locator(f'{within} [data-act="{name}"]{suffix}'.strip())
        for detail in locator.first.locator("xpath=ancestor::details[not(@open)]").all():
            detail.locator(":scope > summary").click()
        expect(locator.first).to_be_visible()
        locator.first.click()

    def close(self, page: Page):
        if page.locator("#panel[open]").count():
            self.act(page, "close", within="#panel")
            expect(page.locator("#panel")).not_to_be_visible()

    @staticmethod
    def saved(page: Page):
        return page.evaluate(READ_OWN)

    def wait_saved(self, page: Page, predicate: Callable[[dict], bool], message: str) -> dict:
        deadline = time.monotonic() + 8
        last = None
        while time.monotonic() < deadline:
            last = self.saved(page)
            if last is not None and predicate(last):
                return last
            page.wait_for_timeout(60)
        raise AssertionError(f"{message}; last persisted state: {json.dumps(last, ensure_ascii=False)[:1400]}")

    def import_file(self, page: Page, value: dict, merge: bool = False):
        self.close(page)
        self.act(page, "transfer")
        page.locator("#import").set_input_files({"name": "qa-garage.json", "mimeType": "application/json",
                                               "buffer": json.dumps(value, ensure_ascii=False).encode()})
        self.act(page, "merge" if merge else "restore", within="#panel")
        expect(page.locator("#panel")).not_to_be_visible()

    def seeded(self, value: dict | None = None, width: int = 390, height: int = 844) -> Page:
        page = self.page(width=width, height=height)
        fixture = value or fixture_v2()
        self.import_file(page, fixture)
        self.wait_saved(page, lambda g: g.get("id") == fixture["id"], "fixture import did not persist")
        return page

    def download_json(self, page: Page, action: str = "backup", within: str = "") -> dict:
        with page.expect_download() as download_info:
            self.act(page, action, within=within)
        path = download_info.value.path()
        return json.loads(Path(path).read_text())

    def open_plan(self, page: Page, plan_id: str | None = None):
        self.close(page)
        self.act(page, "plans")
        suffix = f'[data-id="{plan_id}"]' if plan_id else ""
        self.act(page, "open-plan", suffix, within="#panel")
        expect(page.locator("#panel")).to_be_visible()

    def save_plan(self, page: Page, count: int = 1) -> dict:
        self.act(page, "save-plan", within="#panel")
        return self.wait_saved(page, lambda g: len(g.get("plans", [])) == count, "plan was not persisted")

    def choose_candidate(self, page: Page, name: str):
        if not page.locator("#query").is_visible():
            self.act(page, "fit-search", within="#panel")
        page.locator("#query").fill(name)
        self.act(page, "candidate", within="#panel")

    def run(self, name: str, fn: Callable):
        self.contexts, self.pages, self.errors = [], [], []
        started = time.monotonic()
        result = {"case": name, "status": "PASS"}
        try:
            fn()
            assert not self.errors, "Uncaught browser errors: " + " | ".join(self.errors)
        except Exception as error:
            result.update(status="FAIL", error=str(error), traceback=traceback.format_exc())
            if self.pages and not self.pages[-1].is_closed():
                page = self.pages[-1]
                try:
                    shot = self.output / f"{name}.png"
                    page.screenshot(path=str(shot), full_page=True)
                    (self.output / f"{name}.txt").write_text(page.locator("body").inner_text())
                    result["screenshot"] = str(shot)
                except Exception as screenshot_error:
                    result["capture_error"] = str(screenshot_error)
        finally:
            for context in self.contexts:
                context.close()
        result["seconds"] = round(time.monotonic() - started, 2)
        self.results.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)

    def direct_empty_plan(self):
        page = self.page("?try=tcx-s-tr1-wp")
        expect(page.locator("#app")).to_contain_text("Мой гараж")
        expect(page.locator("#panel")).to_contain_text("TCX S-TR1 WP")
        state = self.save_plan(page)
        assert not state["items"], "a wish created an owned item"
        assert all(not s["slots"] for s in state["sets"])
        plan_id = state["plans"][0]["id"]
        self.goto(page, "?garage=own")
        self.open_plan(page, plan_id)
        expect(page.locator("#panel")).to_contain_text("На момент сохранения")
        expect(page.locator("#panel")).to_contain_text("TCX S-TR1 WP")
        self.save_plan(page)
        assert self.saved(page)["plans"][0]["id"] == plan_id, "identical save duplicated a plan"

    def own_pair_plan_apply(self):
        page = self.seeded()
        old = self.saved(page)
        assert old["version"] == 3
        assert old["items"] == fixture_v2()["items"]
        assert old["sets"] == fixture_v2()["sets"]
        self.act(page, "proposal")
        expect(page.locator("#panel [data-act='apply-owned']")).to_be_visible()
        planned = self.save_plan(page)
        assert planned["items"] == old["items"]
        assert planned["sets"] == old["sets"]
        self.open_plan(page, planned["plans"][0]["id"])
        self.act(page, "apply-owned", within="#panel")
        state = self.wait_saved(page, lambda g: not g.get("plans"), "applied plan was not completed atomically")
        assert len(state["items"]) == len(old["items"])
        assert next(s for s in state["sets"] if s["id"] == "set-city")["slots"]["boots"] == "boots-sport"
        assert next(s for s in state["sets"] if s["id"] == "set-sport")["slots"]["boots"] == "boots-sport"
        assert any(i["id"] == "boots-city" for i in state["items"])

    def saved_snapshot_and_rebase(self):
        page = self.seeded()
        self.act(page, "proposal")
        saved = self.save_plan(page)
        original_plan = copy.deepcopy(saved["plans"][0])
        self.close(page)
        self.act(page, "edit", '[data-slot="jacket"]')
        self.choose_candidate(page, "REV’IT! Sand 4 H2O")
        self.act(page, "apply-owned", within="#panel")
        self.wait_saved(page, lambda g: next(s for s in g["sets"] if s["id"] == "set-city")["slots"]["jacket"] == "jacket-spare",
                        "new real jacket was not equipped")
        assert self.saved(page)["plans"][0] == original_plan, "editing the real set rewrote an old plan"
        self.open_plan(page, original_plan["id"])
        expect(page.locator("#panel")).to_contain_text("изменился")
        self.act(page, "fit-view", '[data-view="base"]', within="#panel")
        assert self.saved(page)["plans"][0]["base"]["items"]["jacket"]["name"] == "LS2 Apex"
        self.act(page, "rebase-plan", within="#panel")
        self.act(page, "save-plan", within="#panel")
        state = self.wait_saved(page, lambda g: "REV’IT! Sand 4 H2O" in json.dumps(g["plans"][0], ensure_ascii=False),
                                "explicit rebase was not saved")
        assert len(state["plans"]) == 1 and state["plans"][0]["id"] == original_plan["id"]

    def full_look_without_ownership(self):
        page = self.page("?look=sport")
        expect(page.locator("#app")).to_contain_text("Мой гараж")
        expect(page.locator("#panel")).to_contain_text("Спорт")
        assert page.locator('#panel [data-act="fit-slot"]').count() == 5
        state = self.save_plan(page)
        assert not state["items"]
        serialized = json.dumps(state["plans"][0], ensure_ascii=False)
        for model in ("SHOEI XR-1100", "Rebelhorn Vandal II", "FIVE RFX1 EVO", "Apex", "TCX S-TR1 WP"):
            assert model in serialized

    def comparison_only_unknown(self):
        page = self.page("?try=tcx-s-tr1-wp")
        self.act(page, "compare-reference", within="#panel")
        unknown = "Мои серые ботинки <img src=x onerror=alert(1)>"
        page.locator("#referenceName").fill(unknown)
        self.act(page, "set-reference", within="#panel")
        expect(page.locator("#panel")).to_contain_text("Для сравнения")
        page.locator("#fit-condition").select_option("waterproof")
        expect(page.locator("#fit-comparison")).to_contain_text("Нет данных")
        state = self.save_plan(page)
        assert not state["items"], "comparison-only name became an owned item"
        assert unknown in json.dumps(state["plans"], ensure_ascii=False)
        assert page.locator('img[src="x"]').count() == 0

    def cancel_keep_hide(self):
        page = self.seeded()
        initial = self.saved(page)
        self.act(page, "proposal")
        page.keyboard.press("Escape")
        expect(page.locator("#panel")).not_to_be_visible()
        self.goto(page, "?garage=own")
        expect(page.locator('[data-act="proposal"]')).to_be_visible()
        self.act(page, "proposal")
        page.go_back()
        expect(page.locator("#panel")).not_to_be_visible()
        expect(page.locator("#app")).to_contain_text("Мой гараж")
        assert self.saved(page)["items"] == initial["items"]
        self.act(page, "proposal")
        self.act(page, "keep", within="#panel")
        expect(page.locator("#panel")).not_to_be_visible()
        self.goto(page, "?garage=own")
        assert page.locator('[data-act="proposal"]').count() == 0
        assert not self.saved(page).get("plans")
        self.act(page, "ideas")
        self.act(page, "task-picker", within="#panel")
        self.act(page, "task", '[data-goal="boots-no-laces"]', within="#panel")
        expect(page.locator("#panel")).to_contain_text("TCX S-TR1 WP")

    def guest_privacy_and_file_roundtrip(self):
        page = self.seeded()
        self.act(page, "edit", '[data-slot="boots"]')
        self.choose_candidate(page, FUTURE_NAME)
        self.save_plan(page)
        self.close(page)
        personal = self.download_json(page)
        assert personal["version"] == 3 and len(personal["plans"]) == 1
        serialized = json.dumps(personal, ensure_ascii=False)
        assert PRIVATE_NOTE in serialized and FUTURE_NAME in serialized
        self.act(page, "share")
        page.locator('input[name="scope"][value="all"]').check()
        guest = self.download_json(page, "guestfile", "#panel")
        shared_text = json.dumps(guest, ensure_ascii=False)
        for forbidden in (PRIVATE_NOTE, PRIVATE_SIZE, FUTURE_NAME, '"plans"', '"dismissed"', '"goal"', '"constraint"', '"baseSetId"'):
            assert forbidden not in shared_text, f"guest data leaks {forbidden}"
        new_page = self.page()
        self.import_file(new_page, personal)
        restored = self.wait_saved(new_page, lambda g: len(g.get("plans", [])) == 1, "import lost plans")
        assert restored["items"] == personal["items"] and restored["sets"] == personal["sets"]
        assert restored["plans"] == personal["plans"]
        self.import_file(new_page, personal, merge=True)
        again = self.wait_saved(new_page, lambda g: g["revision"] > restored["revision"], "repeat import not persisted")
        assert len(again["plans"]) == 1 and len(again["sets"]) == len(restored["sets"])

    def bad_import_is_non_destructive(self):
        page = self.seeded()
        before = self.saved(page)
        self.act(page, "transfer")
        invalid = {**fixture_v2(), "version": 99}
        page.locator("#import").set_input_files({"name": "future.json", "mimeType": "application/json",
                                               "buffer": json.dumps(invalid).encode()})
        expect(page.locator("#importPreview")).to_contain_text("не поддерживается")
        assert self.saved(page) == before

    def storage_failure_preserves_download(self):
        page = self.page("?try=tcx-s-tr1-wp")
        page.evaluate("""() => { IDBObjectStore.prototype.put = function() {
          throw new DOMException('QA simulated quota failure', 'QuotaExceededError');
        }; }""")
        self.act(page, "save-plan", within="#panel")
        expect(page.locator("#panel")).to_contain_text("только в этой вкладке")
        assert "Вариант сохранён" not in page.locator("#panel").inner_text()
        backup = self.download_json(page, "backup", "#panel")
        assert len(backup.get("plans", [])) == 1
        persisted = self.saved(page)
        assert persisted is None or not persisted.get("plans")

    def two_tab_conflict_preserves_both_versions(self):
        one = self.seeded()
        two = one.context.new_page()
        self.goto(two, "?try=tcx-s-tr1-wp")
        self.act(one, "proposal")
        first = self.save_plan(one)
        self.act(two, "color", '[data-color="red"]', within="#panel")
        self.act(two, "save-plan", within="#panel")
        expect(two.locator("#panel")).to_contain_text("Другая вкладка")
        assert self.saved(two)["plans"] == first["plans"], "stale tab overwrote the saved version"
        backup = self.download_json(two, "backup", "#panel")
        assert len(backup.get("plans", [])) == 1
        assert '"red"' in json.dumps(backup["plans"][0])

    def responsive_five_slots(self):
        for width, height in ((360, 844), (390, 844), (1440, 900)):
            page = self.seeded(width=width, height=height)
            assert not page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"), f"horizontal page overflow at {width}"
            for slot in GEAR:
                card = page.locator(f'#app [data-act="edit"][data-slot="{slot}"]')
                expect(card).to_be_visible()
                bounds = card.bounding_box()
                assert bounds and bounds["x"] >= -1 and bounds["x"] + bounds["width"] <= width + 1
                if width < 600:
                    assert bounds["y"] + bounds["height"] <= height + 1, f"{slot} below initial screen at {width}"
            page.screenshot(path=str(self.output / f"garage-{width}.png"), full_page=True)
            self.act(page, "proposal")
            expect(page.locator('#panel [data-act="fit-view"][data-view="base"]')).to_be_visible()
            expect(page.locator('#panel [data-act="fit-view"][data-view="preview"]')).to_be_visible()
            assert not page.evaluate("document.querySelector('#panel').scrollWidth > document.querySelector('#panel').clientWidth + 1"), f"horizontal dialog overflow at {width}"
            page.screenshot(path=str(self.output / f"fitting-{width}.png"), full_page=True)


CASES = (
    "direct_empty_plan", "own_pair_plan_apply", "saved_snapshot_and_rebase",
    "full_look_without_ownership", "comparison_only_unknown", "cancel_keep_hide",
    "guest_privacy_and_file_roundtrip", "bad_import_is_non_destructive",
    "storage_failure_preserves_download", "two_tab_conflict_preserves_both_versions",
    "responsive_five_slots",
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:8137/")
    parser.add_argument("--output", default="/tmp/motorpg-acceptance")
    parser.add_argument("--browser-executable")
    parser.add_argument("--case", action="append", choices=CASES)
    args = parser.parse_args()
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        options = {"headless": True}
        if args.browser_executable:
            options["executable_path"] = args.browser_executable
        browser = pw.chromium.launch(**options)
        suite = Acceptance(browser, args.base_url, output)
        for name in args.case or CASES:
            suite.run(name, getattr(suite, name))
        browser.close()
    report = {"kind": "technical browser acceptance", "real_device": False,
              "base_url": args.base_url, "results": suite.results,
              "passed": sum(r["status"] == "PASS" for r in suite.results),
              "failed": sum(r["status"] == "FAIL" for r in suite.results)}
    (output / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(json.dumps({k: v for k, v in report.items() if k != "results"}, ensure_ascii=False))
    raise SystemExit(1 if report["failed"] else 0)


if __name__ == "__main__":
    main()
