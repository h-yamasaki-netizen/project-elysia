"""Compare visible pixels, independently of the iris centre vertex in Blender."""

from pathlib import Path
from PIL import Image
import numpy as np
import json

out = Path(__file__).resolve().parents[2] / "docs/v062"
model = json.loads((out / "measurements.json").read_text())["editions"]
survey = json.loads((out / "survey.json").read_text())
rows = {}
for label, data in model.items():
    rows[label] = {}
    for deg, name in zip(
        ("0", "30", "45", "90"), ("front", "oblique", "oblique", "profile")
    ):
        ref = survey["views"][name]
        markers = data["views"][deg]["markers"]
        a = np.array(
            Image.open(out / "three" / f"{label}-{deg}.png").convert("RGBA"), float
        )
        size = a.shape[0]
        u = (np.arange(size) + 0.5 - size / 2) * 404 / size + ref["origin"]
        v = ((np.arange(size) + 0.5 - size / 2) * 404 / size + survey["centerY"])[
            :, None
        ]
        mask = (a[:, :, 2] - a[:, :, 0] > 36) & (a[:, :, 2] > 95) & (a[:, :, 3] > 128)
        pts = []
        for key in ["irisR"] if deg == "90" else ["irisL", "irisR"]:
            x, y = markers[key]
            dy, dx = np.nonzero(
                mask & (abs(u - x) <= 19.5) & (v - y >= -17.5) & (v - y < 18.5)
            )
            assert len(dx) > 24, (label, deg, key)
            pts.append(
                [round(float(u[dx].mean()), 2), round(float(v[dy, 0].mean()), 2)]
            )
        row = dict(
            visible=pts,
            delta=[
                [round(x - a, 2), round(y - b, 2)]
                for (x, y), (a, b) in zip(pts, ref["irises"])
            ],
        )
        if deg != "90":
            row["spacing"] = round(pts[1][0] - pts[0][0], 2)
            row["spacingError"] = round(row["spacing"] - ref["spacing"], 2)
        rows[label][deg] = row
        print(label, deg, row)
(out / "visible.json").write_text(json.dumps(rows, indent=2) + "\n")
