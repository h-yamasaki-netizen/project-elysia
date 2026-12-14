"""Generate the numerical appendix, checking captures against the saved model versions."""

from projection import out, prev, editions
from pathlib import Path
import json


def read(path):
    return json.loads((out / path).read_text())


m = read("three/metrics.json")
cams = read("camera.json")
s = read("shape.json")
audit = read("audit.json")
settings = read("three/settings.json")
ref = json.loads((prev / "survey.json").read_text())["views"]
columns = ["aperture", "iris", "sclera", "lashes", "brow"]
labels = ["開口", "可視虹彩", "白目", "上まつ毛", "眉"]
names = {
    "drawing": "原画②",
    "061": "0.6.1",
    "A": "0.6.2 A",
    "B": "0.6.2 B",
    "C": "0.6.3 C",
}


def pair(p):
    return " × ".join(f"{float(n):.2f}" for n in p)


records = [
    "# 測定結果　v0.6.3",
    "左右は画面での位置。長さは原画②に換算した px、面積は px²。曲線・部位の定義と誤差要因は[実装報告](IMPLEMENTATION_REPORT.md)を参照。",
]


def table(cols, rows):
    rows = list(rows)
    assert all(len(line) == len(cols) for line in rows)
    records.append(
        "\n".join(
            [
                "|" + "|".join(str(i) for i in row) + "|"
                for row in [cols, ["---"] + ["---:"] * (len(cols) - 1), *rows]
            ]
        )
    )


for pos, side in [("left", "画面左"), ("right", "画面右")]:
    records.append("## " + side + "の目")
    table(
        [
            "版",
            "開口幅 × 高さ",
            "目尻角°",
            "虹彩全径",
            "全幅 / 高さ",
            "可視径",
            "可視幅 / 高さ",
            "遮蔽率",
        ],
        (
            [
                name,
                pair(a["size"]),
                a["angle"],
                pair(a["diameter"]),
                a["discRatio"],
                pair(a["visible"]),
                a["visibleRatio"],
                f"{100*a['covered']:.1f}%",
            ]
            for v, name in names.items()
            for a in [m[v][pos]]
        ),
    )
    records.append("輪郭距離は両方向の平均と95パーセンタイル。面積比は各版 / 原画。")
    table(
        ["部位", "版", "面積", "面積比", "IoU", "平均距離", "P95"],
        (
            [n, name, *[a[k] for k in ["area", "ratio", "iou", "meanDistance", "p95"]]]
            for key, n in zip(columns, labels)
            for v, name in names.items()
            for a in [m[v][pos][key]]
        ),
    )
records.append("## 完全に目を閉じた状態の両目")
table(
    ["版", "白目と虹彩の露出面積", "見えている眉の面積"],
    (
        [names[k], m[k]["fullyClosed"]["exposedArea"], m[k]["fullyClosed"]["browArea"]]
        for k in editions
    ),
)
records.append("## 旧3版のカメラ推定")
table(
    ["版", "頭部高に対する距離", "最小コストの角度", "7領域の平均", "既存輪郭の平均"],
    (
        [names[k], row["distance"] or "正投影", row["angle"], row["cost"], row["mae"]]
        for k in ["061", "A", "B"]
        for row in cams["base"][k]["minima"]
    ),
)
records.append("## 各方向の頭部輪郭")
records.append(
    "下顔面は v ≥ 449 の既存標本。斜めの右下顎は重複集計せず別欄に表示。符号付きの顎先の差は原画から右と下が正。瞳間隔は左右虹彩メッシュの中心頂点の投影幅で、原画の斜め図は100.12 px。側面では間隔を計測しない。"
)
for a, d in [(0, 0), (28, 16), (28, 0), (30, 0), (45, 0), (45, 16), (90, 0)]:
    records.append(f"### {a}°　" + (f"弱透視・距離 {d} 頭分" if d else "正投影"))

    def row(k):
        data = next(r for r in s[k]["views"] if r["angle"] == a and r["distance"] == d)
        return [
            names[k],
            *[
                data.get(key, "—")
                for key in [
                    "mae",
                    "max",
                    "lowerMAE",
                    "lowerMax",
                    "jawRightMAE",
                    "jawRightMax",
                ]
            ],
            *data["chinDelta"],
            data["irisSpan"] if a != 90 else "—",
        ]

    table(
        [
            "版",
            "平均",
            "最大",
            "下顔平均",
            "下顔最大",
            "右下顎平均",
            "右下顎最大",
            "顎 Δx",
            "顎 Δy",
            "瞳間隔",
        ],
        map(row, editions),
    )
for k, path in editions.items():
    assert audit[k]["files"][Path(path).name + ".glb"]["sha256"] == s[k]["sha"]
    if k != "C":
        assert s[k]["sha"] == cams["base"][k]["sha"]
    n = [r for r in settings["log"] if r["version"] == k]
    assert len(set(r["file"] for r in n)) == 26
    for r in n:
        assert (out / "three" / r["file"]).is_file()
assert not settings["errors"] and len(settings["log"]) == 104
assert m["C"]["fullyClosed"]["exposedArea"] == 0
assert cams["fixed"]["angle"] == 28 and cams["fixed"]["distance"] == 16
for p in ["left", "right"]:
    for key in columns:
        assert m["C"][p][key]["iou"] > max(
            m[k][p][key]["iou"] for k in ["A", "B", "061"]
        ), (p, key)
(out / "MEASUREMENTS.md").write_text("\n\n".join(records) + "\n")
print(
    "4 editions, 104 captures, 2 x 5 eye regions, cameras and GLB identifiers checked."
)
