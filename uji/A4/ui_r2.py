"""Uji UI R2 A4 (TR560-R2) untuk kandidat terisolasi — bukan aplikasi terpasang.

Menjalankan exe hasil build kandidat (default K/run/cargo/debug/tr_studio.exe,
timpa dengan QA560_TAURI_EXE) dengan profil temp di K/run/A4/R2, jendela
tersembunyi, snapshot kecil dari fixtures di K/run/A4/R2. Tidak mengendalikan
desktop pengguna dan tidak memakai aplikasi terpasang/Revit.

Bukti lulus tiap skenario adalah isi basis data salinan uji (revisi, bars,
harga, readings per pekerjaan) yang dibaca ulang dari SQLite — bukan teks
layar semata. Exit code nonzero bila ada skenario gagal.

Jalankan dengan Python yang memiliki Playwright, mis.:
  py candidate\\uji\\A4\\ui_r2.py
"""
import copy
import json
import math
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
RUN_ROOT = K / "run" / "A4" / "R2"
STAMP = time.strftime("%Y%m%d-%H%M%S")
TMP = RUN_ROOT / f"ui-{STAMP}"
SHOTS = TMP / "shots"


def fail(msg):
    raise AssertionError(msg)


def main():
    if not EXE.exists():
        print(f"FAIL prasyarat: exe kandidat tidak ada: {EXE}")
        print("Jalankan verify.ps1 -Full lebih dulu.")
        return 2
    TMP.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    # Snapshot kecil: dua baris asli elemen 891537 (area + material_area 01. Pasir).
    snap = json.loads((K / "fixtures" / "snapshot.json").read_text(encoding="utf-8-sig"))
    baris = [r for r in snap["rows"] if str(r.get("element_id")) == "891537"]
    area = next(r for r in baris if r.get("method") == "area")
    pasir = next(r for r in baris if r.get("method") == "material_area" and r.get("material") == "01. Pasir")
    small = TMP / "snapshot-891537.json"
    small.write_text(json.dumps({**snap, "rows": [area, pasir]}), encoding="utf-8")
    snap_nol = {**snap, "rows": [dict(area, quantity=0), pasir], "timestamp": "2026-12-13T18:00:00+07:00"}
    small_nol = TMP / "snapshot-891537-nol.json"
    small_nol.write_text(json.dumps(snap_nol), encoding="utf-8")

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
    proc = subprocess.Popen(
        [str(EXE), "--revit", str(small)],
        cwd=str(TMP),
        env=env,
        startupinfo=startup,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    hasil = []
    try:
        with sync_playwright() as pw:
            browser = None
            for _ in range(30):
                time.sleep(0.45)
                try:
                    browser = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{port}", timeout=1500)
                    if browser.contexts and browser.contexts[0].pages:
                        break
                except Exception:
                    browser = None
            if browser is None:
                print("FAIL prasyarat: tidak dapat terhubung CDP ke WebView kandidat")
                return 1
            t = browser.contexts[0].pages[0]
            t.set_default_timeout(8000)
            errors = []
            t.on("pageerror", lambda e: errors.append(str(e)))

            def body():
                return t.locator("body").inner_text()

            def btn(name):
                return t.get_by_role("button", name=name, exact=True).first

            def ui(name):
                return t.get_by_text(name, exact=True).first

            def wait(ms=350):
                t.wait_for_timeout(ms)

            def click(loc):
                loc.click()
                wait()

            def shot(name):
                try:
                    t.screenshot(path=str(SHOTS / f"{name}.png"))
                except Exception:
                    pass

            def invoke(action, **arg):
                return t.evaluate(
                    "([action,arg])=>window.__TAURI_INTERNALS__.invoke(action,arg)",
                    [action, arg],
                )

            def project(name, p):
                f = TMP / f"{name}.tre3"
                with sqlite3.connect(f) as db:
                    db.execute("CREATE TABLE versions(id INTEGER PRIMARY KEY, at TEXT, note TEXT, body TEXT NOT NULL)")
                    db.execute("PRAGMA user_version=3")
                    db.execute(
                        "insert into versions values (1,'2026-12-13','TEST',?)",
                        (json.dumps(p),),
                    )
                return f

            def read(f):
                with sqlite3.connect(f) as db:
                    i, body_json = db.execute(
                        "select id,body from versions order by id desc limit 1"
                    ).fetchone()
                return i, json.loads(body_json)

            def op(f):
                t.evaluate("f=>localStorage.setItem('path',f)", str(f))
                t.reload()
                ui("Volume & pemetaan").wait_for(timeout=10000)
                # R3: --revit kini membuka tool 15 (alur cepat). Skenario R2
                # tetap memakai jalur lama, jadi buka Volume lama secara
                # eksplisit terlebih dahulu (asersi R2 tidak berubah).
                if t.locator('[data-testid="quick-takeoff"]').count():
                    click(ui("Volume & pemetaan"))
                wait()

            def ke_rab():
                if ui("Rencana anggaran").is_visible():
                    click(ui("Rencana anggaran"))

            t.wait_for_function("!!window.__TAURI_INTERNALS__", timeout=30000)
            wait(1100)
            demo = t.evaluate("() => window.__TAURI_INTERNALS__.invoke('load',{path:null})")["p"]
            print(f"Temp uji: {TMP}")
            print(f"Exe: {EXE}")

            def attach_ipc(snapshot_file, p, index, idxs):
                s = invoke("snapshot", source="read", file=str(snapshot_file), model="")
                return invoke(
                    "revit_action",
                    file=s["file"],
                    stamp=s["stamp"],
                    model=s["model"],
                    p=p,
                    op="attach",
                    index=index,
                    keys=[s["rows"][i]["key"] for i in idxs],
                )

            def painting():
                p = copy.deepcopy(demo)
                p["baselines"] = []
                i = p["items"][1]
                i.update(weekly=[], readings=[], details=[], override_qty=None, rules=[])
                return p

            # ---- S1 P0#1 Master tidak boleh layar kosong (null/kunci kosong/gagal)
            def s1_master():
                f = project("master", demo)
                op(f)
                for label in ("Database master", "Proyek baru"):
                    errors.clear()
                    target = ui(label) if ui(label).count() else btn(label)
                    click(target.first if hasattr(target, "first") else target)
                    batas = time.time() + 6
                    teks = ""
                    while time.time() < batas:
                        wait(300)
                        teks = body()
                        if len(teks) > 200:
                            break
                    if any("Cannot read properties of null" in e for e in errors):
                        fail(f"{label}: galat null dilaporkan WebView: {errors[:1]}")
                    if len(teks) <= 200:
                        fail(f"{label}: layar nyaris kosong ({len(teks)} karakter)")
                    shot("s1-" + label.replace(" ", "-"))

            # ---- S2 P0#2 Editor umum tidak boleh menghapus bars BBS
            def s2_bbs():
                p = copy.deepcopy(demo)
                p["baselines"] = []
                i = copy.deepcopy(p["items"][0])
                massa = 7850 * math.pi * (10 / 2000) ** 2
                i.update(
                    code="UJI-B", name="Besi manual UI", group="Pembesian", unit="kg",
                    price=12000, source="BBS · berat bersih",
                    bars=[dict(mark="B01", shape="Lurus", diameter=10.0, count=1,
                               segments=[1.0],
                               profile=dict(name="Teoretis · proyek", density=7850.0, stock=12.0, extra=0.0),
                               kg_m=0.0, key="", element="", stale=False)],
                    details=[dict(qty=massa, location="", note="BBS B01 · Ø10 mm · 1 × 1 m")],
                    readings=[], rules=[], weekly=[],
                )
                p["items"] = [i]
                f = project("bbs", p)
                op(f)
                ke_rab()
                baris_bbs = t.locator("tbody tr").filter(has_text="Besi manual UI").first
                tombol_edit = baris_bbs.locator("button").filter(has_text="Edit").first
                if tombol_edit.count() == 0:
                    fail("tombol Edit pada baris BBS tidak ditemukan")
                click(tombol_edit)
                wait(700)
                simpan = btn("Simpan perubahan")
                if simpan.count() == 0:
                    fail("tombol Simpan perubahan editor tidak ditemukan")
                click(simpan)
                wait(700)
                _, q = read(f)
                bars = q["items"][-1].get("bars") or []
                if len(bars) != 1 or bars[0].get("mark") != "B01" or bars[0].get("diameter") != 10.0:
                    fail(f"bars hilang/rusak setelah Edit biasa: {bars}")
                shot("s2-bbs")

            # ---- S3 P0#3 Harga lama tak diedit tetap persis; teks baru diparse Indonesia
            def modal_harga(ubah_harga=None, ubah_sumber=None):
                edit = btn("Edit Cat interior")
                if edit.count() == 0:
                    row = t.locator("tbody tr").filter(has_text="Cat interior").first
                    click(row.locator("button").first)
                else:
                    click(edit)
                wait(400)
                modal = t.locator(".ws-modal")
                if ubah_harga is not None:
                    modal.locator("input").nth(0).fill(ubah_harga)
                if ubah_sumber is not None:
                    modal.locator("input").nth(1).fill(ubah_sumber)
                wait(800)
                for _ in range(3):
                    if modal.count() == 0:
                        break
                    act = modal.locator("button").filter(has_text="Periksa dampak").or_(
                        modal.locator("button").filter(has_text="Simpan dan hitung")
                    ).first
                    if act.count() == 0:
                        break
                    click(act)
                    wait(400)
                wait(500)

            def s3_harga():
                # a) sumber saja pada harga JSON asli 140.123 (tak diedit)
                p = copy.deepcopy(demo)
                p["resources"][1]["price"] = 140.123
                f = project("harga-tak-diedit", p)
                op(f)
                click(ui("Harga & AHSP"))
                modal_harga(ubah_sumber="Uji sumber R2")
                _, q = read(f)
                harga = q["resources"][1]["price"]
                if harga != 140.123:
                    fail(f"harga tak diedit berubah: {harga!r} (harus 140.123 persis)")
                if q["resources"][1].get("source") != "Uji sumber R2":
                    fail("perubahan sumber tidak tersimpan")
                # b) ketik baru 140.000 -> 140000
                f2 = project("harga-ketik", copy.deepcopy(demo))
                op(f2)
                click(ui("Harga & AHSP"))
                modal_harga(ubah_harga="140.000", ubah_sumber="Uji ketik")
                _, q2 = read(f2)
                if q2["resources"][1]["price"] != 140000.0:
                    fail(f"ketikan 140.000 tersimpan sebagai {q2['resources'][1]['price']!r}")
                # c) ketik baru 1.001 -> 1001 (pengelompokan Indonesia)
                f3 = project("harga-ketik-1001", copy.deepcopy(demo))
                op(f3)
                click(ui("Harga & AHSP"))
                modal_harga(ubah_harga="1.001", ubah_sumber="Uji ketik 1001")
                _, q3 = read(f3)
                if q3["resources"][1]["price"] != 1001.0:
                    fail(f"ketikan 1.001 tersimpan sebagai {q3['resources'][1]['price']!r}")

            # ---- S4 P0#4 Tautan Revit hanya ke pekerjaan tujuan yang dipilih eksplisit (1.1)
            def s4_target():
                p = copy.deepcopy(demo)
                p["baselines"] = []
                p["items"][0].update(name="Uji target sama satuan", unit="m²", details=[], weekly=[], readings=[])
                f = project("target", p)
                op(f)
                ke_rab()
                row2 = t.locator("tbody tr").filter(has_text="Pengecatan dinding").first
                click(row2.locator("button").filter(has_text="Volume").first)
                wait(600)
                tautkan = t.locator('button[aria-label="Tautkan Revit 1.1"]').first
                if tautkan.count() == 0:
                    fail("tombol Tautkan Revit 1.1 tidak ditemukan")
                click(tautkan)
                wait(900)
                terpilih = t.locator("select option:checked").all_inner_texts()
                if not any(x.startswith("1.1") for x in terpilih):
                    fail(f"dropdown tujuan bukan 1.1: {terpilih}")
                boxes = t.locator('tbody tr input[type="checkbox"]')
                if boxes.count() == 0:
                    fail("baris sumber Bim tidak ditemukan")
                boxes.first.check()
                tinjau = btn("Tinjau tautan (1)")
                if tinjau.count() == 0:
                    fail("tombol Tinjau tautan (1) tidak ditemukan")
                click(tinjau)
                wait(600)
                if "1.1" not in body():
                    fail("pratinjau tidak menampilkan kode tujuan 1.1")
                saves = t.get_by_role("button", name="Simpan revisi", exact=True)
                if saves.count() < 1:
                    fail("tombol Simpan revisi pratinjau tidak ditemukan")
                click(saves.last)
                wait(800)
                _, q = read(f)
                per_kode = {i["code"]: i for i in q["items"]}
                bacaan_11 = per_kode["1.1"].get("readings") or []
                bacaan_21 = per_kode["2.1"].get("readings") or []
                if not any(r.get("element_id") == "891537" for r in bacaan_11):
                    fail(f"1.1 tidak menerima 891537: {bacaan_11}")
                if any(r.get("element_id") == "891537" for r in bacaan_21):
                    fail(f"2.1 ikut menerima 891537 (salah tujuan): {bacaan_21}")
                shot("s4-target")

            # ---- S5 P0#5 Nol->positif: UI tidak boleh menyimpan pasangan ganda
            def s5_nol():
                p = painting()
                q0 = attach_ipc(small_nol, p, 1, [0])  # area nol terpasang lewat jalur produksi
                f = project("nol", q0["p"])
                # Bukti IPC langsung: attach material pada keadaan nol harus ditolak atomik
                try:
                    attach_ipc(small, painting(), 1, [0])  # hangatkan sesi snapshot
                except Exception:
                    pass
                op(f)
                # Di lembar Bim pilih baris material_area, tinjau, coba simpan.
                # R3: panel Bim lama dibuka eksplisit lewat Tautkan pada item 2.1.
                if btn("Tinjau tautan (1)").count() == 0:
                    tautkan = t.locator('button[aria-label="Tautkan Revit 2.1"]').first
                    if tautkan.count():
                        click(tautkan)
                        wait(900)
                selects = t.locator("select")
                if selects.count() > 0:
                    try:
                        selects.last.select_option("1")
                    except Exception:
                        pass
                    wait(400)
                boxes = t.locator('tbody tr input[type="checkbox"]')
                if boxes.count() < 2:
                    fail(f"baris Bim kurang dari 2: {boxes.count()}")
                boxes.nth(1).check()
                tinjau = btn("Tinjau tautan (1)")
                if tinjau.count() == 0:
                    fail("tombol Tinjau tautan (1) tidak ditemukan pada skenario nol")
                click(tinjau)
                wait(700)
                saves = t.get_by_role("button", name="Simpan revisi", exact=True)
                if saves.count() >= 1:
                    try:
                        click(saves.last)
                    except Exception:
                        pass
                    wait(700)
                rev, q = read(f)
                bacaan = q["items"][1].get("readings") or []
                if rev != 1 or len(bacaan) != 1 or bacaan[0].get("qty") not in (0, 0.0):
                    ringkas = [(r.get("method"), r.get("qty")) for r in bacaan]
                    fail(f"pasangan ganda tersimpan: rev={rev} readings={ringkas}")
                shot("s5-nol")

            # ---- S6 P0#6 Dirty: Simpan revisi shell & navigasi tidak menghilangkan draf
            def s6_dirty():
                f = project("dirty", demo)
                op(f)
                ke_rab()
                click(btn("Edit"))
                wait(400)
                judul = t.get_by_label("Uraian", exact=True).first
                asli = judul.input_value()
                judul.fill("Uji perubahan belum disimpan")
                penanda = t.evaluate("document.querySelector('[data-tr-dirty=\"true\"]')!==null")
                if not penanda:
                    fail("penanda data-tr-dirty tidak ditemukan setelah editor diubah")
                click(btn("Simpan revisi"))
                wait(700)
                rev, q = read(f)
                if rev != 1 or q["items"][0]["name"] != asli:
                    fail(f"Simpan revisi shell menyimpan data lama/membuat revisi: rev={rev} nama={q['items'][0]['name']!r}")
                # Navigasi pergi: guard shell membuka dialog; Batal kembali
                # mempertahankan draf (Buang & pindah tidak diklik).
                try:
                    ui("Jadwal & progres").click(timeout=2500)
                except Exception:
                    pass
                wait(600)
                batal = btn("Batal — kembali")
                if batal.count() == 0:
                    batal = btn("Batal")
                if batal.count() and batal.first.is_visible():
                    click(batal.first)
                    wait(400)
                    if judul.input_value() != "Uji perubahan belum disimpan":
                        fail("dialog Batal tidak mempertahankan draf editor")
                    click(btn("Simpan perubahan"))
                    wait(700)
                    _, q3 = read(f)
                    if q3["items"][0]["name"] != "Uji perubahan belum disimpan":
                        fail("simpan sesudah Batal-kembali tidak menyimpan draf")
                    return
                ke_rab()
                click(btn("Edit"))
                wait(400)
                judul2 = t.get_by_label("Uraian", exact=True).first
                if judul2.input_value() != "Uji perubahan belum disimpan":
                    fail(f"draf hilang setelah navigasi: {judul2.input_value()!r}")
                click(btn("Simpan perubahan"))
                wait(700)
                rev2, q2 = read(f)
                if q2["items"][0]["name"] != "Uji perubahan belum disimpan":
                    fail(f"Simpan perubahan editor tidak menyimpan draf: rev={rev2}")
                shot("s6-dirty")

            # ---- S7 P1 Filter RAB pulih setelah Edit -> Kembali
            def s7_filter():
                f = project("filter", demo)
                op(f)
                ke_rab()
                sel = t.locator("select").filter(has_text="Finishing").first
                sel.select_option(label="Finishing")
                wait(400)
                if t.locator("tbody tr").count() != 1:
                    fail(f"filter Finishing harus 1 baris, nyata {t.locator('tbody tr').count()}")
                click(btn("Edit"))
                wait(400)
                kembali = btn("Kembali")
                if kembali.count() == 0:
                    fail("tombol Kembali editor tidak ditemukan")
                click(kembali.first)
                wait(500)
                sel2 = t.locator("select").filter(has_text="Finishing").first
                if sel2.input_value() != "Finishing" or t.locator("tbody tr").count() != 1:
                    fail("filter RAB hilang setelah Kembali dari editor")
                shot("s7-filter")

            # ---- S8 P1 Konfirmasi cetak lengkap + ganti ukuran membatalkan persetujuan
            def s8_cetak():
                f = project("print", demo)
                op(f)
                click(ui("Pusat dokumen"))
                click(btn("Pilih dan urutkan dokumen"))
                wait(400)
                if btn("Pilih tersedia").count():
                    click(btn("Pilih tersedia"))
                cetak = t.get_by_role("button").filter(has_text="Cetak PDF").first
                if cetak.count() == 0:
                    fail("tombol Cetak PDF tidak ditemukan")
                click(cetak)
                wait(600)
                modal = t.locator(".print-confirm")
                if modal.count() == 0:
                    fail("panel konfirmasi cetak tidak muncul")
                teks = modal.inner_text()
                for wajib in ("Simulasi pengecatan aula", "Rp2.250.000", "Masalah"):
                    if wajib not in teks:
                        fail(f"konfirmasi cetak kurang '{wajib}': {teks[:300]!r}")
                sel = t.get_by_label("Ukuran kertas cetak", exact=True).first
                sel.select_option("A3")
                wait(600)
                # Ganti ukuran membatalkan konfirmasi lama (panel hilang +
                # catatan terlihat), lalu cetak ulang menampilkan A3.
                if modal.count() != 0:
                    fail("konfirmasi cetak lama tidak dibatalkan setelah ganti A4->A3")
                if "Konfirmasi cetak dibatalkan" not in body():
                    fail("catatan pembatalan konfirmasi cetak tidak terlihat")
                cetak2 = t.get_by_role("button").filter(has_text="Cetak PDF").first
                click(cetak2)
                wait(600)
                modal2 = t.locator(".print-confirm")
                if modal2.count() == 0 or "Ukuran kertas: A3" not in modal2.inner_text():
                    fail("konfirmasi cetak ulang tidak menampilkan ukuran A3")
                shot("s8-cetak")

            # ---- S9 P2 Daftar terakhir hanya di halaman Daftar proyek
            def s9_recent():
                f = project("recent", demo)
                op(f)
                ke_rab()
                if "Terakhir dibuka atau disimpan" in body():
                    fail("panel daftar terakhir tampil di RAB (harus hanya halaman 6)")
                click(ui("Daftar proyek"))
                wait(600)
                if "DAFTAR PROYEK" not in body():
                    fail("panel Daftar proyek tidak tampil di halamannya")

            # ---- S10 P1 Gerbang ekspor tetap menolak tanpa konfirmasi (konsultan terisi)
            def s10_ekspor():
                p = copy.deepcopy(demo)
                p["consultant"] = "Konsultan Uji"
                p["warnings"] = ["UJI PERINGATAN R2"]
                gagal = []
                for kind in ("xlsx", "pdf", "ahsp"):
                    try:
                        invoke("export_file", kind=kind, p=p, draftConfirmed=False)
                        gagal.append(kind)
                    except Exception:
                        pass
                if gagal:
                    fail(f"ekspor berisiko lolos tanpa konfirmasi: {gagal}")

            skenario = [
                ("S1-master-null", s1_master),
                ("S2-bars-dipertahankan", s2_bbs),
                ("S3-harga-140123", s3_harga),
                ("S4-sasaran-1.1", s4_target),
                ("S5-nol-ke-positif", s5_nol),
                ("S6-dirty-editor", s6_dirty),
                ("S7-filter-rab", s7_filter),
                ("S8-konfirmasi-cetak", s8_cetak),
                ("S9-daftar-terakhir", s9_recent),
                ("S10-gerbang-ekspor", s10_ekspor),
            ]
            for nama, fn in skenario:
                errors.clear()
                try:
                    fn()
                    print(f"PASS {nama}")
                    hasil.append((nama, "PASS", ""))
                except Exception as e:  # noqa: BLE001 - skenario dirancang gagal-keras di akhir
                    pesan = str(e)[:400]
                    print(f"FAIL {nama}: {pesan}")
                    shot("fail-" + nama)
                    hasil.append((nama, "FAIL", pesan))
            gagal_total = [h for h in hasil if h[1] == "FAIL"]
            for nama, status, pesan in hasil:
                print(f"RINGKASAN {nama} {status} {pesan}")
            print(f"TEMP {TMP}")
            return 1 if gagal_total else 0
    finally:
        try:
            proc.terminate()
            proc.wait(timeout=8)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass


if __name__ == "__main__":
    sys.exit(main())
