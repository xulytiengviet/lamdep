"""Run with Python + Playwright after building the extension."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

path = Path("build/lamdep").resolve()
import json, threading, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        policy=json.loads((path/"manifest.json").read_text())["content_security_policy"]
        self.send_header("Content-Security-Policy",policy["extension_pages"])
        super().end_headers()

with sync_playwright() as pw:
    if "--web" in sys.argv:
        server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(path)))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv("CHROME"))
        page=browser.new_page()
        page.goto(f"http://127.0.0.1:{server.server_port}")
    else:
        browser=pw.chromium.launch_persistent_context("",channel="chromium",
            executable_path=os.getenv("CHROME"), headless=True,
            args=[f"--load-extension={path}",f"--disable-extensions-except={path}"])
        sw=browser.service_workers[0] if browser.service_workers else browser.wait_for_event("serviceworker",timeout=10000)
        page=browser.new_page()
        page.goto(sw.url.replace("open.js","index.html"))
        browser.set_offline(True)
    page.on("pageerror",lambda err:print(err))
    for mode in ("fp16","fp32"):
        page.select_option("#mode",mode)
        for sample in ("soft","hard"):
            page.set_input_files("#file",f"samples/{sample}_input.jpg")
            page.wait_for_function("()=>document.querySelector('#status').textContent.includes('px') || document.querySelector('#status').textContent.includes('thử')")
            print(mode,sample,page.inner_text("#status"))
            assert page.is_enabled("#save")
            if mode=="fp16" and sample=="hard":
                page.screenshot(path="build/preview.png",full_page=True)
            diff=page.evaluate("""()=> {
             const pixels=id=>{const c=document.getElementById(id);return c.getContext('2d').getImageData(0,0,c.width,c.height).data}
             const a=pixels('before'), b=pixels('after')
             let delta=0
             for(let i=1;i<a.length;i+=4)delta+=b[i]-a[i]
             return 4*delta/a.length
            }""")
            print('Mean green gain',diff)
            assert diff>1
            with page.expect_download() as item:
                page.click('#save')
            assert item.value.path().read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
            page.evaluate("""()=>{for(const id of ['power','white']){
                const el=document.getElementById(id); el.value=0; el.dispatchEvent(new Event('input'))
            }}""")
            page.wait_for_function("()=>!document.querySelector('#save').disabled")
            assert page.evaluate("()=>document.getElementById('before').toDataURL()===document.getElementById('after').toDataURL()")
            page.click('#reset')
    browser.close()

