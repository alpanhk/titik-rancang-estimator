"""Apply once after adding mod locale to main.rs. Repeated runs are safe."""
from pathlib import Path
import re
import sys

MODULES = "main edit files monitor schedule workshop readiness studio".split()
ROOT = Path(__file__).resolve().parents[1] / "src"
CATALOG = set(re.findall(r'^\s*"([^"]+)"\s*=>', (ROOT / "locale.rs").read_text("utf8"), re.M))
# Restrict changes to the displayed argument. Widget IDs and model keys stay intact.
DIRECT = r'''(?:\.(?:label|button|small_button|heading|strong|hint_text|on_hover_text|weak|small|set_title|text|menu_button|selected_text)|(?:Window|T|Button|Label)::new|\bconfirm)\s*\(\s*'''
SECOND = r'''(?:\b(?:btn|title|hint)|\.(?:colored_label|checkbox|selectable_label))\(\s*[^,;(){}]+,\s*'''
THIRD = r'''\.selectable_value\([^,;{}]+,[^,;{}]+,\s*'''
DISPLAY = re.compile(f'({DIRECT}|{SECOND}|{THIRD})"([^"\\\\\\n]+)"(?!\\s*\\.)')
EXTRA = {
    "edit": ["ui.label(*k)", ".selected_text(&*v)", "ui.selectable_value(v,ch.to_string(),*ch)"],
    "main": ["T::new(k)", "e::Label::new(n)"],
}

def translate(source, module):
    def wrap(match):
        prefix, value = match.groups()
        if value in CATALOG:
            return prefix + 'crate::locale::tr("' + value + '")'
        return match.group()
    source = DISPLAY.sub(wrap, source)
    for call in EXTRA.get(module, []):
        i = max(call.rfind("("), call.rfind(",")) + 1
        source = source.replace(call, call[:i]+"crate::locale::tr("+call[i:-1]+"))")
    # Translate only display branches in titles, buttons and placeholders.
    for value in CATALOG:
        literal = '"' + value + '"'
        if module == "edit" and value in EDIT_BRANCHES or module == "main" and value in MAIN_BRANCHES:
            source = re.sub(r'((?:=>|\{)\s*)'+re.escape(literal)+r'(?=\s*[,}])',
                            lambda m: m[1]+"crate::locale::tr("+literal+")", source)
    return source

EDIT_BRANCHES = set("Identitas dan profil biaya|Pekerjaan dan bukti volume|Harga satuan dasar|Analisis harga satuan|Opname mingguan|Simpan baseline|Kosongkan jika memakai harga langsung|Kosongkan untuk menjumlahkan sumber|Contoh 0;15;15|Contoh 1.1, atau kosong|Cari dan pilih AHSP untuk pekerjaan…|Cari sumber daya untuk ditambahkan…".split("|"))
MAIN_BRANCHES = set("Gelap|Terang|Simpan sebagai|Simpan proyek|Tersimpan|Belum disimpan|+ Harga|+ Pekerjaan|+ Analisis".split("|"))

if __name__ == "__main__":
    directory = Path(sys.argv[1]) if len(sys.argv)>1 else ROOT
    for module in MODULES:
        path = directory / (module+".rs")
        original = path.read_bytes().decode()
        result = translate(original, module)
        assert translate(result, module) == result
        if original != result:
            path.write_bytes(result.encode())
        print(module, result.count("crate::locale::tr("))
