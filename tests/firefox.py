"""Firefox integration test on a loopback site, using an isolated temporary profile."""
import json
import tempfile
import threading
import zipfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from selenium import webdriver
from selenium.webdriver.support.ui import WebDriverWait

root = Path(__file__).resolve().parents[1] / "extension"
requests = []


class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        requests.append(self.path)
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
        manifest["background"]["scripts"].append("fixture.js")
        archive.writestr("manifest.json", json.dumps(manifest))
        # WebDriver cannot interact with privileged extension documents. Run
        # the test setup and reveal action inside the disposable fixture.
        archive.writestr("fixture.js", """
const base = 'http://localhost.test:PORT';
const report = path => fetch(base+path).catch(console.error);
let seen = 0;
browser.runtime.onMessage.addListener((msg,sender)=>{
 if(msg.action!=='gesture'||sender.url.split('#')[0]!==page('502'))return;
 const n=++seen;
 setTimeout(async()=>{
  try {
   if(n===1){
    await report('/covered');
    const result=await handle({action:'reveal',host:'localhost.test'},sender);
    if(result!==true)throw Error(String(result));
   }else if(n===2)await report('/second-covered');
  }catch(err){await report('/error/'+encodeURIComponent(err.message))}
 },100);
});
ready.then(async()=>{
 const result=await handle({action:'save',minutes:5,rules:[
  {...sample('localhost.test'),password:false}
 ]},{url:page('settings')});
 if(result!==true)throw Error(String(result));
 await report('/ready');
 await browser.tabs.create({url:base+'/first'});
}).catch(err=>report('/error/'+encodeURIComponent(err.message)));
""".replace("PORT", str(server.server_port)))
    opts = webdriver.FirefoxOptions()
    opts.add_argument("-headless")
    opts.set_preference("network.dns.localDomains", "localhost.test")
    opts.set_preference("network.proxy.type", 0)
    opts.set_preference("dom.security.https_first", False)
    with webdriver.Firefox(options=opts) as driver:
        wait = WebDriverWait(driver, 20)
        driver.install_addon(str(package), temporary=True)
        def received(path):
            def check(_):
                assert not any(p.startswith("/error/") for p in requests), requests
                return path in requests
            wait.until(check, message="Expected " + path)
        received("/ready")
        received("/first")
        assert requests.index("/covered") < requests.index("/first"), requests
        driver.switch_to.new_window("tab")
        driver.get(f"http://localhost.test:{server.server_port}/second")
        received("/second-covered")
        assert "/second" not in requests, requests
        print("First navigation intercepted, restored, second tab covered", flush=True)
    server.shutdown()
