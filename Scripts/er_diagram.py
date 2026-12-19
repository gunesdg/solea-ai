#!/usr/bin/env python3
"""
ER diyagramını database/01_schema.sql dosyasındaki CREATE TABLE komutlarından üretir (Graphviz).
Veritabanına bağlanmaz. Şema değişirse script tekrar çalıştırılır, diyagram güncellenir.
Gerekli: Graphviz (dot komutu). Çıktı: ER_Diagram.pdf ve ER_Diagram.png

Gösterim (crow's foot): çatal = "çok", düz çizgi = "bir", halka = "isteğe bağlı (NULL olabilir)"
"""
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEMA = ROOT / "database" / "01_schema.sql"

GRUP = {  # tablo -> (başlık rengi, grup adı)
    "ulke": ("#64748b", "Konum"), "sehir": ("#64748b", "Konum"),
    "organizasyon": ("#0e7490", "Kullanıcı"), "kullanici": ("#0e7490", "Kullanıcı"),
    "paket": ("#7c3aed", "Ürün"), "ozellik": ("#7c3aed", "Ürün"), "paket_ozellik": ("#7c3aed", "Ürün"),
    "ai_model": ("#7c3aed", "Ürün"), "paket_model": ("#7c3aed", "Ürün"),
    "abonelik": ("#db2777", "Abonelik"), "paket_degisikligi": ("#db2777", "Abonelik"),
    "iptal_nedeni": ("#db2777", "Abonelik"), "iptal_kaydi": ("#db2777", "Abonelik"),
    "odeme_yontemi": ("#d97706", "Ödeme"), "odeme": ("#d97706", "Ödeme"),
    "kullanim_kaydi": ("#059669", "Kullanım"), "destek_talebi": ("#2563eb", "Destek"),
    "veri_aktarimi": ("#475569", "Sistem"),
}


def ayir(govde):
    """CREATE TABLE gövdesini en dış düzeydeki virgüllerden böler."""
    parcalar, derinlik, bas = [], 0, 0
    for i, ch in enumerate(govde):
        derinlik += ch == "("
        derinlik -= ch == ")"
        if ch == "," and derinlik == 0:
            parcalar.append(govde[bas:i]); bas = i + 1
    parcalar.append(govde[bas:])
    return [" ".join(p.split()) for p in parcalar if p.strip()]


metin = re.sub(r"--[^\n]*", "", SEMA.read_text(encoding="utf-8"))
tablolar, anahtar, fkler = {}, {}, []
for ad, govde in re.findall(r"CREATE TABLE (\w+) \((.*?)\n\);", metin, flags=re.S):
    tablolar[ad] = []
    for parca in ayir(govde):
        tablo_pk = re.match(r"CONSTRAINT \w+ PRIMARY KEY \(([^)]*)\)", parca)
        tablo_uq = re.match(r"CONSTRAINT \w+ UNIQUE \(([^)]*)\)", parca)
        if tablo_pk:
            for k in tablo_pk.group(1).split(","):
                anahtar.setdefault((ad, k.strip()), set()).add("PRIMARY KEY")
            continue
        if tablo_uq or parca.startswith("CONSTRAINT"):
            continue
        m = re.match(r"(\w+) ([A-Z0-9]+(?:\([^)]*\))?)", parca)
        kolon, tip = m.group(1), m.group(2).lower()
        bos_olabilir = "NOT NULL" not in parca and "PRIMARY KEY" not in parca
        tablolar[ad].append((kolon, tip, bos_olabilir))
        if "PRIMARY KEY" in parca:
            anahtar.setdefault((ad, kolon), set()).add("PRIMARY KEY")
        if re.search(r"\bUNIQUE\b", parca):
            anahtar.setdefault((ad, kolon), set()).add("UNIQUE")
        ref = re.search(r"REFERENCES (\w+)\((\w+)\)", parca)
        if ref:
            fkler.append((ad, kolon, ref.group(1), not bos_olabilir))

fk_kolon = {(t, c) for t, c, _, _ in fkler}

satirlar = ['digraph ER {', 'graph [rankdir=LR, splines=spline, nodesep=0.5, ranksep=1.1, pad=0.4, '
            'fontname="Inter", label=<<b>Solea AI – Abonelik Yönetim Sistemi ER Diyagramı</b>>, labelloc=t, fontsize=22];',
            'node [shape=plain, fontname="Inter", fontsize=10];', 'edge [color="#94a3b8", penwidth=1.3];']
for t, cols in tablolar.items():
    renk = GRUP.get(t, ("#334155", ""))[0]
    html = [f'<table border="0" cellborder="1" cellspacing="0" cellpadding="4" color="#cbd5e1">',
            f'<tr><td colspan="3" bgcolor="{renk}"><font color="white"><b>{t}</b></font></td></tr>']
    for c, tip, null in cols:
        k = anahtar.get((t, c), set())
        etiket = []
        if "PRIMARY KEY" in k:
            etiket.append("PK")
        if (t, c) in fk_kolon:
            etiket.append("FK")
        if "UNIQUE" in k and "PRIMARY KEY" not in k:
            etiket.append("UQ")
        ad = f"<b>{c}</b>" if "PK" in etiket else c
        etk = f'<font color="#64748b">{",".join(etiket)}</font>' if etiket else " "
        bg = "#f1f5f9" if "PK" in etiket else "white"
        zorunlu = "" if null else " *"
        html.append(f'<tr><td align="left" port="{c}" bgcolor="{bg}">{etk}</td>'
                    f'<td align="left">{ad}</td><td align="left"><font color="#64748b">{tip}{zorunlu}</font></td></tr>')
    html.append("</table>")
    satirlar.append(f'{t} [label=<{"".join(html)}>];')

for cocuk, kol, ebeveyn, notnull in fkler:
    # PK aynı zamanda FK ise (iptal_kaydi) ilişki 1-1'dir
    bire_bir = "PRIMARY KEY" in anahtar.get((cocuk, kol), set()) and len(
        [1 for (t, c), k in anahtar.items() if t == cocuk and "PRIMARY KEY" in k]) == 1
    cocuk_ucu = "teetee" if bire_bir else "crowodot"
    ebeveyn_ucu = "teetee" if notnull else "teeodot"
    pk_kol = next(c for (t, c), k in anahtar.items() if t == ebeveyn and "PRIMARY KEY" in k)
    hedef = f"{ebeveyn}:{pk_kol}"
    satirlar.append(f'{cocuk}:{kol} -> {hedef} [dir=both, arrowtail={cocuk_ucu}, arrowhead={ebeveyn_ucu}];')
satirlar.append("}")

dot = ROOT / "database" / "ER_Diagram.dot"
dot.write_text("\n".join(satirlar), encoding="utf-8")
for fmt in ("pdf", "png"):
    subprocess.run(["dot", f"-T{fmt}", "-Gdpi=170" if fmt == "png" else "-Gdpi=72", str(dot), "-o",
                    str(ROOT / f"ER_Diagram.{fmt}")], check=True)
print("ER_Diagram.pdf ve ER_Diagram.png oluşturuldu.")
