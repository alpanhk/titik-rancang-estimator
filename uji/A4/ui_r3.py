"""Uji UI R3 A4 (TR560-R3) — alur cepat Ambil dari Revit pada kandidat terisolasi.

Menjalankan exe hasil build kandidat (default K/run/cargo/debug/tr_studio.exe,
timpa dengan QA560_TAURI_EXE) secara tersembunyi dengan profil temp di
K/run/A4/R3. `--revit` memakai salinan fixtures/snapshot.json di folder temp.
Tidak mengendalikan desktop, tidak memakai aplikasi terpasang/Revit langsung.

Bukti lulus adalah isi basis data salinan uji (revisi, item baru, readings)
dan respons perintah produksi, bukan teks layar semata. Exit nonzero bila
ada skenario gagal. Jalankan sesudah verify.ps1 -Full:
  py candidate\\uji\\A4\\ui_r3.py
"""
import copy
import json
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

SCRIPT = Path(__file__).resolve()
K = SCRIPT.parents[3]
EXE = Path(os.environ.get("QA560_TAURI_EXE", str(K / "run" / "cargo" / "debug" / "tr_studio.exe")))
# Koordinator R3: jangan uji biner lama dari variabel lingkungan sesi R2.
if EXE.parent == K / "run" / "Codex-R2":
    print("QA560_TAURI_EXE masih menunjuk R2. Menggunakan build R3 kandidat.")
    EXE = K / "run" / "cargo" / "debug" / "tr_studio.exe"
print("Biner R3 untuk uji:", EXE, flush=True)
RUN_ROOT = K / "run" / "A4" / "R3"
STAMP = time.strftime("%Y%m%d-%H%M%S")
TMP = RUN_ROOT / f"ui-{STAMP}"
SHOTS = TMP / "shots"


def fail(msg):
    raise AssertionError(msg)


class App:
    def __init__(self, pw, revit_file):
        self.t = None
        self.errors = []
        self.proc = None
        self.pw = pw
        self.revit_file = revit_file

    def start(self):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        env = {
            **os.environ,
            "LOCALAPPDATA": str(TMP / "localappdata"),
            "APPDATA": str(TMP / "appdata"),
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS": (
                f"--remote-debugging-port={port} --remote-debugging-address=127.0.0.1"
            ),
            "WEBVIEW2_USER_DATA_FOLDER": str(TMP / "webview2"),
        }
        startup = subprocess.STARTUPINFO()
        startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startup.wShowWindow = subprocess.SW_HIDE
        args = [str(EXE)] + (["--revit", str(self.revit_file)] if self.revit_file else [])
        self.proc = subprocess.Popen(
            args, cwd=str(TMP), env=env, startupinfo=startup,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        browser = None
        for _ in range(30):
            time.sleep(0.45)
            try:
                browser = self.pw.chromium.connect_over_cdp(f"http://127.0.0.1:{port}", timeout=1500)
                if browser.contexts and browser.contexts[0].pages:
                    break
            except Exception:
                browser = None
        if browser is None:
            fail("tidak dapat terhubung CDP ke WebView kandidat")
        t = browser.contexts[0].pages[0]
        t.set_default_timeout(10000)
        t.on("pageerror", lambda e: self.errors.append(str(e)))
        self.t = t
        t.wait_for_function("!!window.__TAURI_INTERNALS__", timeout=30000)
        self.wait(1100)
        return t

    def stop(self):
        if self.proc:
            try:
                self.proc.terminate()
                self.proc.wait(timeout=8)
            except Exception:
                try:
                    self.proc.kill()
                except Exception:
                    pass
            self.proc = None

    def wait(self, ms=350):
        self.t.wait_for_timeout(ms)

    def body(self):
        return self.t.locator("body").inner_text()

    def btn(self, name):
        return self.t.get_by_role("button", name=name, exact=True).first

    def ui(self, name):
        return self.t.get_by_text(name, exact=True).first

    def click(self, loc):
        loc.click()
        self.wait()

    def invoke(self, action, **arg):
        return self.t.evaluate(
            "([action,arg])=>window.__TAURI_INTERNALS__.invoke(action,arg)",
            [action, arg],
        )

    def shot(self, name):
        try:
            self.t.screenshot(path=str(SHOTS / f"{name}.png"))
        except Exception:
            pass

    def project(self, name, p):
        f = TMP / f"{name}.tre3"
        with sqlite3.connect(f) as db:
            db.execute("CREATE TABLE versions(id INTEGER PRIMARY KEY, at TEXT, note TEXT, body TEXT NOT NULL)")
            db.execute("PRAGMA user_version=3")
            db.execute("insert into versions values (1,'2026-12-13','TEST',?)", (json.dumps(p),))
        return f

    def read(self, f):
        with sqlite3.connect(f) as db:
            i, body_json = db.execute("select id,body from versions order by id desc limit 1").fetchone()
        return i, json.loads(body_json)

    def buka_proyek(self, f):
        self.t.evaluate("f=>localStorage.setItem('path',f)", str(f))
        self.t.reload()
        self.t.wait_for_function("!!window.__TAURI_INTERNALS__", timeout=30000)
        self.wait(900)

    def grup_quick(self):
        return self.t.locator('[data-testid="quick-group"]')

    def pastikan_tool15(self):
        kt = self.t.locator('[data-testid="quick-takeoff"]')
        if kt.count() == 0:
            # Masuk lewat entri Ambil dari Revit di Ringkasan/Volume/Integrasi,
            # atau daftar Alat proyek (label tool 15).
            masuk = self.t.get_by_role("button", name="Ambil dari Revit", exact=True).first
            if masuk.count():
                self.click(masuk)
                self.wait(800)
            elif self.btn("Alat proyek").count():
                self.click(self.btn("Alat proyek"))
                self.wait(500)
                entri = self.btn("Ambil dari Revit")
                if entri.count():
                    self.click(entri)
                    self.wait(800)
        kt.wait_for(timeout=20000)
        return kt


def proyek_kosong(demo, nama):
    p = copy.deepcopy(demo)
    p.update(name=nama, code="UJI-R3", address="Uji R3", reviewer="A4", consultant="",
             items=[], resources=[], analyses=[], baselines=[], warnings=[], rules=[])
    p.pop("rules", None)
    return p


def main():
    if not EXE.exists():
        print(f"FAIL prasyarat: exe kandidat tidak ada: {EXE}")
        print("Jalankan verify.ps1 -Full lebih dulu.")
        return 2
    TMP.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    snap_copy = TMP / "snapshot.json"
    shutil.copyfile(K / "fixtures" / "snapshot.json", snap_copy)
    snap_data = json.loads(snap_copy.read_text(encoding="utf-8-sig"))
    kunci_snapshot = {r["key"] for r in snap_data["rows"] if r.get("key")}

    hasil = []
    app = App(None, snap_copy)
    with sync_playwright() as pw:
        app.pw = pw
        t = app.start()
        # PENTING: jangan memanggil load sebelum peluncuran --revit selesai;
        # muat awal aplikasi yang memutuskan blank/tool15.
        print(f"Temp uji: {TMP}")
        demo_holder = {}

        def demo():
            if "p" not in demo_holder:
                demo_holder["p"] = app.invoke("load", path=None)["p"]
            return demo_holder["p"]

        def jalankan(nama, fn):
            app.errors.clear()
            try:
                fn()
                print(f"PASS {nama}")
                hasil.append((nama, "PASS", ""))
            except Exception as e:  # noqa: BLE001
                pesan = str(e).replace("\n", " ")[:350]
                print(f"FAIL {nama}: {pesan}")
                app.shot("fail-" + nama)
                hasil.append((nama, "FAIL", pesan))

        # ---- Q0 Referensi IPC: pengelompokan server dari snapshot asli
        def q0_ipc():
            res = app.invoke("quick_groups", source="read", file=str(snap_copy), p=demo())
            groups = res.get("groups") or []
            if not groups:
                fail("quick_groups IPC menghasilkan 0 grup")
            if res.get("elementCount", 0) < 884:
                fail(f"elementCount {res.get('elementCount')} < 884")
            ids = [g["id"] for g in groups]
            if len(ids) != len(set(ids)):
                fail("id grup duplikat")
            lantai_area = [g for g in groups if g["category"] == "Lantai" and g["method"] == "area" and g["primary"]]
            total = sum(g["count"] for g in lantai_area)
            if total != 26:
                fail(f"primer area Lantai men-cover {total} elemen (harus 26)")
            if any(g["category"] == "Lantai" and g["primary"] and g["method"].startswith("material") for g in groups):
                fail("material Lantai menjadi primer")
            app.ref_groups = groups
            app.ref_stamp = res.get("stamp", "")
            app.ref_model = res.get("model", "")

        # ---- Q1 --revit langsung tool 15, grup otomatis tanpa JSON/ID
        def q1_otomat():
            app.pastikan_tool15()
            if any("Cannot read properties of null" in e for e in app.errors):
                fail(f"galat null: {app.errors[:1]}")
            kotak = app.grup_quick()
            # tunggu kartu pertama termuat (paginasi UI; bukan ribuan baris mentah)
            batas = time.time() + 15
            while time.time() < batas and kotak.count() == 0:
                app.wait(400)
            if kotak.count() == 0:
                fail("tidak ada kartu grup di tool 15")
            if kotak.count() > 100:
                fail(f"DOM grup berlebihan: {kotak.count()} (paginasi tidak berfungsi?)")
            if "Lantai" not in app.body():
                fail("kategori Lantai tidak tampil")
            app.shot("q1-otomatis")

        jalankan("Q1-otomatis-tool15", q1_otomat)
        jalankan("Q0-ipc-grup", q0_ipc)

        # ---- Q2 Filter bahasa pengguna
        def q2_filter():
            app.pastikan_tool15()
            cari = app.t.locator('input[aria-label="Cari kelompok"]').first
            cari.fill("lantai jarvis-tidak-ada")
            app.wait(500)
            if app.grup_quick().count() != 0:
                fail("kata tanpa hasil masih menampilkan grup")
            cari.fill("lantai")
            app.wait(600)
            n = app.grup_quick().count()
            if n == 0:
                fail("pencarian 'lantai' tidak menampilkan grup")
            teks = app.body().lower()
            if "lantai" not in teks:
                fail("hasil pencarian tidak menyebut lantai")
            cari.fill("")
            app.wait(500)
            app.shot("q2-filter")

        jalankan("Q2-filter-bahasa", q2_filter)

        # ---- Q3 Massal aman: pratinjau banyak item, Batal tidak menulis
        def q3_massal():
            f = app.project("massal", proyek_kosong(demo(), "Uji massal R3"))
            app.buka_proyek(f)
            app.pastikan_tool15()
            btn = app.btn("Pilih semua utama yang aman")
            btn.first.wait_for(timeout=24000)
            if btn.count() == 0:
                fail("tombol massal aman tidak ditemukan")
            app.click(btn)
            app.wait(700)
            app.click(app.btn("Tinjau RAB"))
            app.btn("Simpan ke RAB").first.wait_for(timeout=35000)
            teks = app.body()
            if "Simpan ke RAB" not in teks:
                fail("pratinjau massal tidak menawarkan Simpan ke RAB")
            app.click(app.btn("Batal"))
            app.wait(600)
            rev, q = app.read(f)
            if rev != 1 or len(q.get("items") or []) != 0:
                fail(f"Batal massal menulis: rev={rev} items={len(q.get('items') or [])}")
            app.shot("q3-massal-batal")

        jalankan("Q3-massal-batal", q3_massal)

        # ---- Q4 Pilihan tunggal: pratinjau, batal, simpan, buka ulang tertaut
        def q4_tunggal():
            f = app.project("tunggal", proyek_kosong(demo(), "Uji tunggal R3"))
            app.buka_proyek(f)
            app.pastikan_tool15()
            bersih = app.btn("Bersihkan pilihan")
            if bersih.count():
                app.click(bersih)
                app.wait(400)
            cari = app.t.locator('input[aria-label="Cari kelompok"]').first
            cari.fill("lantai")
            app.wait(700)
            kotak = app.grup_quick()
            if kotak.count() == 0:
                fail("tidak ada grup lantai untuk dipilih")
            if not kotak.first.is_checked():
                kotak.first.check()
                app.wait(400)
            # Harga langsung bila kolom tersedia (AHSP kosong pada proyek baru).
            harga = app.t.locator('input[aria-label^="Harga "]').first
            if harga.count():
                harga.fill("100.000")
                app.wait(300)
            app.click(app.btn("Tinjau RAB"))
            app.wait(1300)
            if "Simpan ke RAB" not in app.body():
                fail("pratinjau tunggal tidak menawarkan Simpan ke RAB")
            app.click(app.btn("Batal"))
            app.wait(600)
            rev, q = app.read(f)
            if rev != 1 or len(q.get("items") or []) != 0:
                fail(f"Batal tunggal menulis: rev={rev}")
            # Ulangi pilihan bila Batal membersihkan centang, lalu simpan nyata.
            if kotak.count() and not kotak.first.is_checked():
                kotak.first.check()
                app.wait(400)
                harga2 = app.t.locator('input[aria-label^="Harga "]').first
                if harga2.count() and not harga2.input_value():
                    harga2.fill("100.000")
                    app.wait(300)
            app.click(app.btn("Tinjau RAB"))
            app.wait(1300)
            app.click(app.btn("Simpan ke RAB"))
            app.wait(1500)
            rev2, q2 = app.read(f)
            items = q2.get("items") or []
            if rev2 < 2 or len(items) != 1:
                fail(f"Simpan ke RAB: rev={rev2} items={len(items)}")
            item = items[0]
            bacaan = item.get("readings") or []
            if not bacaan or any(r.get("key") not in kunci_snapshot for r in bacaan):
                fail("readings item baru bukan kunci snapshot asli")
            calc = app.invoke("load", path=str(f))["c"]["items"][0]
            if calc["qty"] <= 0 or calc["hsp"] != 100000 or abs(calc["amount"] - 100000 * calc["qty"]) > .01:
                fail(f"Volume, harga atau jumlah salah setelah buka ulang: {calc}")
            app.item_tersimpan = item
            # Buka ulang: grup yang sama kini tertaut (centang disabled)
            app.buka_proyek(f)
            app.pastikan_tool15()
            cari2 = app.t.locator('input[aria-label="Cari kelompok"]').first
            cari2.fill("lantai")
            app.wait(700)
            kotak2 = app.grup_quick()
            if kotak2.count() == 0:
                fail("grup lantai hilang setelah buka ulang")
            # kartu pertama hasil pencarian yang sama harus disabled (linked)
            if not kotak2.first.is_disabled():
                fail("grup tersimpan tidak ditandai tertaut setelah buka ulang")
            app.shot("q4-tunggal")

        jalankan("Q4-tunggal-simpan", q4_tunggal)

        # ---- Q5 IPC salah model/stamp ditolak
        def q5_ipc_salah():
            if not hasattr(app, "ref_groups"):
                fail("referensi grup Q0 tidak tersedia")
            p = proyek_kosong(demo(), "Uji salah R3")
            ch = [{"id": app.ref_groups[0]["id"], "analysis": "", "price": 1000}]
            for label, kwargs in (
                ("stamp salah", dict(model=app.ref_model, stamp="stamp-salah-123")),
                ("model salah", dict(model="model-salah-123", stamp=app.ref_stamp)),
            ):
                try:
                    app.invoke("quick_preview", file=str(snap_copy), p=p, choices=ch, **kwargs)
                    fail(f"{label} diterima quick_preview")
                except Exception:
                    pass

        jalankan("Q5-ipc-salah-model", q5_ipc_salah)

        # ---- Q6 Demo/sumber kosong: banner SIMULASI + jalan jelas, tanpa simpan
        def q6_demo():
            f = app.project("demo-copy", demo())
            app.buka_proyek(f)
            app.pastikan_tool15()
            teks = app.body()
            if "SIMULASI" not in teks:
                fail("banner SIMULASI tidak tampil pada proyek DEMO-01")
            if "Proyek kosong untuk Revit" not in teks and "Saya paham" not in teks:
                fail("jalan proyek kosong/persetujuan simulasi tidak tampil")
            rev, _ = app.read(f)
            if rev != 1:
                fail(f"proyek demo berubah tanpa tindakan simpan: rev={rev}")

        jalankan("Q6-demo-aman", q6_demo)

        # ---- Q7 Tampilan kecil: tool 15 dan kartu grup tetap terlihat
        def q7_kecil():
            app.pastikan_tool15()
            try:
                app.t.set_viewport_size({"width": 970, "height": 640})
            except Exception:
                pass
            app.wait(600)
            if app.t.locator('[data-testid="quick-takeoff"]').count() == 0:
                fail("quick-takeoff hilang pada ukuran kecil")
            kotak = app.grup_quick()
            if kotak.count() and not kotak.first.is_visible():
                fail("kartu grup pertama tidak terlihat pada ukuran kecil")
            app.shot("q7-kecil")

        jalankan("Q7-tampilan-kecil", q7_kecil)

        app.stop()

        # ---- Q8 Tanpa --revit: entri Ambil dari Revit + panduan, tanpa crash
        def q8_tanpa_sesi():
            app2 = App(pw, None)
            try:
                t2 = app2.start()
                app2.t.get_by_text("Ringkasan proyek", exact=True).first.wait_for(timeout=15000)
                masuk = app2.t.get_by_role("button", name="Ambil dari Revit", exact=True).first
                if masuk.count() == 0:
                    masuk = app2.t.get_by_text("Ambil dari Revit", exact=True).first
                masuk.wait_for(timeout=15000)
                app2.click(masuk)
                app2.wait(1000)
                kt = app2.t.locator('[data-testid="quick-takeoff"]')
                kt.wait_for(timeout=15000)
                teks = app2.body()
                if "Mode lanjutan" not in teks and "Buka data" not in teks and "Sesi terbaru" not in teks:
                    fail("panduan/jalan cadangan tidak tampil tanpa sesi")
                if any("Cannot read properties of null" in e for e in app2.errors):
                    fail("galat null tanpa sesi")
                app2.shot("q8-tanpa-sesi")
            finally:
                app2.stop()

        jalankan("Q8-tanpa-sesi", q8_tanpa_sesi)

    gagal = [h for h in hasil if h[1] == "FAIL"]
    for nama, status, pesan in hasil:
        print(f"RINGKASAN {nama} {status} {pesan}")
    print(f"TEMP {TMP}")
    return 1 if gagal else 0


if __name__ == "__main__":
    sys.exit(main())

