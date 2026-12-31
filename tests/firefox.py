"""Isolated Firefox smoke test. A fixture grants only localhost.test via a local mapping."""
import json
import threading
import tempfile
import zipfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.support.ui import Select, WebDriverWait

root = Path(__file__).resolve().parents[1] / "extension"

class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(b"<title>Mirage fixture</title><p>Unlocked</p>")

with tempfile.TemporaryDirectory() as tmp, ThreadingHTTPServer(("127.0.0.1", 0), Site) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    package = Path(tmp) / "test.xpi"
    with zipfile.ZipFile(package, "w") as archive:
        for path in root.iterdir():
            if path.name != "manifest.json":
                archive.write(path, path.name)
        manifest = json.loads((root / "manifest.json").read_text())
        manifest["permissions"].append("*://*.localhost.test/*")
        archive.writestr("manifest.json", json.dumps(manifest))
    opts = webdriver.FirefoxOptions()
    opts.add_argument("-headless")
    opts.set_preference("network.dns.localDomains", "localhost.test")
    opts.set_preference("network.proxy.type", 0)
    # Give the disposable installation a known settings URL. Firefox can reuse
    # the first blank tab, or skip onboarding on temporary installation.
    fixture_id = "54cfbcd4-0869-4530-8709-2a989143a774"
    opts.set_preference("extensions.webextensions.uuids", json.dumps({
        manifest["browser_specific_settings"]["gecko"]["id"]: fixture_id
    }))
    with webdriver.Firefox(options=opts) as driver:
        wait = WebDriverWait(driver, 15)
        def element(selector):
            return driver.find_element(By.CSS_SELECTOR, selector)
        driver.install_addon(str(package), temporary=True)
        for handle in driver.window_handles:
            driver.switch_to.window(handle)
            if driver.current_url.endswith("/settings.html"):
                break
        else:
            driver.get(f"moz-extension://{fixture_id}/settings.html")
        print("Settings page:", driver.title, flush=True)
        wait.until(lambda d: element("#save").is_enabled())
        element("#domain").send_keys("localhost.test")
        element("#add button").click()
        Select(element("#access")).select_by_value("free")
        element("#save").click()
        wait.until(lambda d: element("#status").text != "Unsaved changes")
        assert "Saved and locked" in element("#status").text, element("#status").text
        address = f"http://localhost.test:{server.server_port}/test"
        driver.get(address)
        print("First navigation:", driver.current_url, driver.title, flush=True)
        wait.until(lambda d: "/502.html" in d.current_url)
        assert not driver.find_elements(By.ID, "notice"), element("#notice").text
        target = element("#footer")
        ActionChains(driver).move_to_element(target).click().click().click().perform()
        wait.until(lambda d: d.title == "Mirage fixture")
        driver.switch_to.new_window("tab")
        driver.get(address)
        wait.until(lambda d: "/502.html" in d.current_url)
    server.shutdown()
