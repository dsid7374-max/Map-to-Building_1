#!/usr/bin/env python3
"""Creates a real 2-page architectural PDF (with embedded text labels & thick walls)
and tests Map-to-Building_1's PDF scanner, room labeling, floor-by-floor animated build,
smooth modal scrolling, mobile portrait layout, and strict CSP (connect-src 'none')."""
import http.server, os, socketserver, threading
from playwright.sync_api import sync_playwright

DIST = "/home/antigravity/map-to-building-1/dist"
QA = "/home/antigravity/map-to-building-1/qa"
PDF_PATH = os.path.join(QA, "sample_2floor_plan.pdf")
CHROME = "/usr/bin/google-chrome"
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"]

def make_2page_pdf(out_path):
    """Minimal valid 2-page PDF 1.4 with vector floor-plan walls and Helvetica room labels."""
    def page_stream(title, rooms, walls):
        cmds = ["0 0 0 RG 0 0 0 rg 6 w"]
        for (x0, y0, x1, y1) in walls:
            cmds.append(f"{x0} {y0} m {x1} {y1} l S")
        cmds.append("BT /F1 18 Tf 60 540 Td (" + title + ") Tj ET")
        for (tx, ty, label) in rooms:
            cmds.append(f"BT /F1 13 Tf {tx} {ty} Td ({label}) Tj ET")
        return "\n".join(cmds).encode("latin-1")

    # Page 1: Ground Floor (wide 5 bay layout)
    s1 = page_stream(
        "GROUND FLOOR",
        [(130, 390, "LIVING"), (410, 390, "DINING"), (140, 180, "KITCHEN"), (410, 180, "BEDROOM"), (565, 180, "BATH")],
        [
            (60, 80, 680, 80), (60, 500, 680, 500), (60, 80, 60, 500), (680, 80, 680, 500),  # outer
            (60, 290, 680, 290),   # mid horizontal
            (320, 80, 320, 500),   # main vertical
            (535, 80, 535, 290),   # bath divider
        ],
    )
    # Page 2: First Floor (different 3-room layout!)
    s2 = page_stream(
        "FIRST FLOOR",
        [(150, 320, "MASTER SUITE"), (460, 380, "STUDY"), (460, 180, "LOUNGE")],
        [
            (90, 100, 640, 100), (90, 480, 640, 480), (90, 100, 90, 480), (640, 100, 640, 480),
            (360, 100, 360, 480),
            (360, 290, 640, 290),
        ],
    )

    objs = []
    def add_obj(body: bytes):
        objs.append(body)
        return len(objs)

    o_cat = add_obj(b"")
    o_pages = add_obj(b"")
    o_font = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    o_s1 = add_obj(b"<< /Length " + str(len(s1)).encode() + b" >>\nstream\n" + s1 + b"\nendstream")
    o_s2 = add_obj(b"<< /Length " + str(len(s2)).encode() + b" >>\nstream\n" + s2 + b"\nendstream")
    o_p1 = add_obj(f"<< /Type /Page /Parent {o_pages} 0 R /MediaBox [0 0 740 580] /Resources << /Font << /F1 {o_font} 0 R >> >> /Contents {o_s1} 0 R >>".encode())
    o_p2 = add_obj(f"<< /Type /Page /Parent {o_pages} 0 R /MediaBox [0 0 740 580] /Resources << /Font << /F1 {o_font} 0 R >> >> /Contents {o_s2} 0 R >>".encode())
    objs[o_cat - 1] = f"<< /Type /Catalog /Pages {o_pages} 0 R >>".encode()
    objs[o_pages - 1] = f"<< /Type /Pages /Kids [{o_p1} 0 R {o_p2} 0 R] /Count 2 >>".encode()

    buf = bytearray(b"%PDF-1.4\n")
    offs = [0]
    for i, body in enumerate(objs, 1):
        offs.append(len(buf))
        buf += f"{i} 0 obj\n".encode() + body + b"\nendobj\n"
    xref_pos = len(buf)
    buf += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
    for off in offs[1:]:
        buf += f"{off:010d} 00000 n \n".encode()
    buf += f"trailer\n<< /Size {len(objs)+1} /Root {o_cat} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()
    with open(out_path, "wb") as f:
        f.write(buf)
    print(f"[pdf] Generated {out_path} ({len(buf)} bytes, 2 pages)")

class CSPHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=DIST, **kw)
    def end_headers(self):
        self.send_header("Content-Security-Policy", "default-src 'self' 'unsafe-inline' 'unsafe-eval'; img-src 'self' data: blob:; connect-src 'none';")
        super().end_headers()
    def log_message(self, *a): pass

def main():
    os.makedirs(QA, exist_ok=True)
    make_2page_pdf(PDF_PATH)
    srv = socketserver.TCPServer(("127.0.0.1", 0), CSPHandler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=CHROME, args=ARGS)
            page = b.new_page(viewport={"width": 1280, "height": 720})
            page.on("pageerror", lambda e: errs.append(f"PAGEERR: {e}"))
            page.on("console", lambda m: errs.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
            page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded", timeout=60000)
            page.wait_for_function("() => window.__ready === true", timeout=45000)
            page.wait_for_timeout(300)

            # Open Upload Studio and upload real 2-page PDF!
            page.click("#btn-upload-open")
            page.wait_for_timeout(200)
            page.set_input_files("#inp-multi-file", PDF_PATH)
            page.wait_for_function("() => document.getElementById('floor-count').textContent === '2'", timeout=20000)
            page.wait_for_timeout(500)
            status_txt = page.text_content("#parse-status")
            print("[pdf-qa] Ground status:", status_txt)
            page.screenshot(path=os.path.join(QA, "pdf_studio_page1.png"))

            # Click Floor 2 slot to verify Page 2 scanned separately!
            page.locator(".floor-slot").nth(1).click()
            page.wait_for_timeout(350)
            status2 = page.text_content("#parse-status")
            print("[pdf-qa] Floor 2 status:", status2)
            page.screenshot(path=os.path.join(QA, "pdf_studio_page2.png"))

            # Click Build 3D Home -> check animated floor-by-floor rise!
            page.click("#btn-build-3d")
            page.wait_for_timeout(900)
            toast_txt = page.text_content("#build-toast-text")
            floor_cnt = page.evaluate("() => window.getFloorCount()")
            print(f"[pdf-qa] Mid-build toast={toast_txt!r}, floors={floor_cnt}")
            page.screenshot(path=os.path.join(QA, "pdf_building_anim.png"))

            page.wait_for_timeout(2000)
            page.evaluate("() => { window.setViewpoint('aerial'); window.renderFrame(2.0); }")
            page.wait_for_timeout(200)
            page.screenshot(path=os.path.join(QA, "pdf_built_aerial.png"))

            # Mobile scrollable upload modal check!
            mp = b.new_page(viewport={"width": 390, "height": 844})
            mp.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded", timeout=60000)
            mp.wait_for_function("() => window.__ready === true", timeout=45000)
            mp.click("#btn-upload-open")
            mp.wait_for_timeout(250)
            mp.evaluate("() => { const m = document.getElementById('upload-modal'); m.scrollTop = 260; }")
            mp.wait_for_timeout(250)
            scroll_y = mp.evaluate("() => document.getElementById('upload-modal').scrollTop")
            print("[pdf-qa] Mobile modal scrollTop:", scroll_y)
            mp.screenshot(path=os.path.join(QA, "pdf_mobile_scroll.png"))
            b.close()
    finally:
        srv.shutdown()
    print(f"[pdf-qa] DONE errors={len(errs)}", errs)

if __name__ == "__main__":
    main()
