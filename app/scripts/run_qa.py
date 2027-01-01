#!/usr/bin/env python3
"""Comprehensive QA for Map-to-Building_1: realism shots, guided tour, floor-plan upload, strict CSP, and mobile."""
import http.server, os, socketserver, threading
from PIL import Image
from playwright.sync_api import sync_playwright

DIST = "/home/antigravity/map-to-building-1/dist"
QA = "/home/antigravity/map-to-building-1/qa"
CHROME = "/usr/bin/google-chrome"
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"]

class CSPHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=DIST, **kw)
    def end_headers(self):
        self.send_header("Content-Security-Policy", "default-src 'self' 'unsafe-inline' 'unsafe-eval'; img-src 'self' data: blob:; connect-src 'none';")
        super().end_headers()
    def log_message(self, *a): pass

def main():
    os.makedirs(QA, exist_ok=True)
    srv = socketserver.TCPServer(("127.0.0.1", 0), CSPHandler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errs = []
    saved = []

    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=CHROME, args=ARGS)
            # 1. Desktop 1280x720 views
            page = b.new_page(viewport={"width": 1280, "height": 720})
            page.on("pageerror", lambda e: errs.append(f"PAGEERR: {e}"))
            page.on("console", lambda m: errs.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
            page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded", timeout=60000)
            page.wait_for_function("() => window.__ready === true", timeout=45000)
            page.wait_for_timeout(500)

            shots = [
                ("day", "gallery", False, "day_gallery.png"),
                ("day", "island", True, "day_island_drawers.png"),
                ("day", "master", False, "day_master_f1.png"),
                ("day", "rooftop", False, "day_rooftop.png"),
                ("day", "aerial", False, "day_aerial_3fl.png"),
                ("evening", "pool_terrace", False, "evening_pool.png"),
                ("night", "rooftop", False, "night_rooftop.png"),
            ]
            for i, (m, v, dr, fn) in enumerate(shots):
                page.evaluate(f"() => {{ window.setMode('{m}'); window.setViewpoint('{v}'); window.openDrawers({str(dr).lower()}); window.renderFrame({1.2+i*0.5}); }}")
                page.wait_for_timeout(180)
                out = os.path.join(QA, fn)
                page.screenshot(path=out)
                saved.append(out)
                print("[qa]", fn)

            # Guided Agent Tour screenshot (Stop 3 = Kitchen & Island with drawers & narration card!)
            page.evaluate("() => { window.setMode('day'); window.triggerTourStop(3); window.renderFrame(4.0); }")
            page.wait_for_timeout(200)
            out_t = os.path.join(QA, "tour_agent_card.png")
            page.screenshot(path=out_t); saved.append(out_t)
            print("[qa] tour_agent_card.png")

            # Upload Floor Plan Studio test with real floor_plan.png!
            page.click("#btn-upload-open")
            page.wait_for_timeout(200)
            page.set_input_files(".floor-slot input[type='file']", "/home/antigravity/sora-villa-sample/public/assets/floor_plan.png")
            page.wait_for_timeout(600)
            page.click("#btn-add-floor")
            page.wait_for_timeout(200)
            out_u = os.path.join(QA, "upload_studio_parsed.png")
            page.screenshot(path=out_u); saved.append(out_u)
            print("[qa] upload_studio_parsed.png")

            page.click("#btn-build-3d")
            page.wait_for_timeout(700)
            page.evaluate("() => { window.setViewpoint('aerial'); window.renderFrame(6.0); }")
            page.wait_for_timeout(200)
            out_b = os.path.join(QA, "uploaded_built_3d.png")
            page.screenshot(path=out_b)
            print("[qa] uploaded_built_3d.png")

            # 2. Mobile 390x844
            mp = b.new_page(viewport={"width": 390, "height": 844})
            mp.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded", timeout=60000)
            mp.wait_for_function("() => window.__ready === true", timeout=45000)
            mp.wait_for_timeout(400)
            mp.screenshot(path=os.path.join(QA, "mobile_portrait.png"))
            print("[qa] mobile_portrait.png")
            b.close()
    finally:
        srv.shutdown()

    # Build 3x3 contact grid
    imgs = [Image.open(x).convert("RGB").resize((640, 360)) for x in saved[:9]]
    grid = Image.new("RGB", (1920, 1080), (18, 17, 15))
    for i, im in enumerate(imgs):
        r, c = divmod(i, 3)
        grid.paste(im, (c * 640, r * 360))
    grid.save(os.path.join(QA, "qa_grid.png"))
    print(f"[qa] DONE errors={len(errs)}", errs)

if __name__ == "__main__":
    main()
