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
    with webdriver.Firefox(options=opts) as driver:
        wait = WebDriverWait(driver, 15)
        def element(selector):
            return driver.find_element(By.CSS_SELECTOR, selector)
        driver.install_addon(str(package), temporary=True)
        wait.until(lambda d: len(d.window_handles) > 1)
        driver.switch_to.window(driver.window_handles[-1])
        wait.until(lambda d: element("#save").is_enabled())
        element("#domain").send_keys("localhost.test")
        element("#add button").click()
        Select(element("#access")).select_by_value("free")
        element("#save").click()
        wait.until(lambda d: "Saved and locked" in element("#status").text)
        address = f"http://localhost.test:{server.server_port}/test"
        driver.get(address)
        wait.until(lambda d: "/502.html" in d.current_url)
        target = element("#footer")
        ActionChains(driver).move_to_element(target).click().click().click().perform()
        wait.until(lambda d: d.title == "Mirage fixture")
        driver.switch_to.new_window("tab")
        driver.get(address)
        wait.until(lambda d: "/502.html" in d.current_url)
    server.shutdown()
