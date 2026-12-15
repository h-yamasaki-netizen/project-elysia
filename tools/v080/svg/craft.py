"""Contact sheet of measured screen crops, with the actual editable profiles.

python tools/v080/svg/craft.py ../kit080/refs docs/v080/svg/baseline /tmp/svg080
Requires the original sheets, two sets of captures, the SVGs and Inkscape.
"""
from argparse import ArgumentParser
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from boards import Board, NAVY, MUTED, BLUE, LILAC, GOLD, face_box

ART = Path(__file__).resolve().parents[3] / "assets/characters/v080/svg"
W, LEFT = 400, (36, 456, 876)


def raster(name):
    """Resolve the SVG's linked paths, gradients and layers without a browser."""
    with TemporaryDirectory() as temp:
        out = Path(temp) / "preview.png"
        env = {**os.environ, 'XDG_CONFIG_HOME': temp, 'XDG_CACHE_HOME': temp}
        subprocess.run(["inkscape", str(ART / name), "--export-background=white",
                        "--export-background-opacity=1", "--export-width=2200",
                        "--export-filename=" + str(out)], check=True, env=env)
        return open_image(out)


def open_image(path):
    with Image.open(path) as im:
        return im.convert('RGB')


def run():
    parser = ArgumentParser(description=__doc__)
    for key in ('refs', 'before', 'after'):
        parser.add_argument(key, type=Path)
    parser.add_argument('--out', type=Path, default=Path('docs/v080/svg'))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    def art(n):
        return open_image(next(args.refs.glob(n + '_*')))

    def views(n, angle):
        return [art(n)] + [open_image(f / f'C-{angle}.png') for f in (args.before, args.after)]

    front = views('07', 0)
    profile = views('14', 70)
    b = Board(12, 'セレナの髪と星飾り', '原画と、同じ画角で撮影した改修前後のC案を比較。', 1312, 3410)

    def row(y, title, note, design, images, box):
        b.text(36, y, title, 35, NAVY, bold=True)
        b.text(1276, y, note, 28, MUTED, 'rm')
        for x, label, shade, im in zip(LEFT, ('原画  ' + design, '改修前  C', '改修後  SVG  C'),
                                       (GOLD, LILAC, BLUE), images):
            b.text(x + W/2, y+60, label, 32, shade, 'mm', True)
            b.tile(x, y+94, W, 500, im, face_box(im, box))

    row(244, '星の金枠と羽根', '画面右の飾り。金枠と石の輪郭を別々に調整。', '07', front, (460, 30, 684, 310))
    row(902, '髪の分け目と前髪', '頭頂から眉間へ斜めに抜ける毛束。', '07', front, (245, 47, 525, 397))
    row(1560, '鎖と房の重なり', '房は原画03に合わせ、片側に長短を一本ずつ。', '07', front, (467, 250, 675, 510))
    row(2218, '横顔の手前', '3Dは水平70°。原画14とは星と耳の距離に差が残る。', '14', profile,
        (204, 11, 620, 531))

    b.text(36, 2880, '原画と編集用の曲線', 35, NAVY, bold=True)
    b.text(1276, 2880, '金枠と石は取付角を付ける前の形。毛束は正面に投影。', 27, MUTED, 'rm')
    for x, name, color in zip(LEFT, ('原画 03', 'jewel-cut.svg', 'locks.svg'), (GOLD, BLUE, LILAC)):
        b.text(x + W/2, 2940, name, 32, color, 'mm', True)

    # Only the right-hand design in 03, with its panel rule excluded.
    detail = art('03')
    b.d.rectangle((36, 2974, 435, 3373), detail.getpixel((1044, 618)), '#dbd8e9')
    b.im.paste(detail.resize((320, 398), Image.Resampling.LANCZOS,
                             (1049, 616, 1229, 616 + 180*398/320)), (76, 2975))
    jewel = raster('jewel-cut.svg')
    h = jewel.height
    pad = (h - jewel.width) / 2
    b.tile(456, 2974, W, 400, jewel, (-pad, 0, h-pad, h))
    locks = raster('locks.svg')
    # The 770 square of plate 07 starts 165 units inside the 1100 by 1470 drawing.
    scale = locks.width/1100
    b.tile(876, 2974, W, 400, locks, tuple(v*scale for v in (165, 0, 935, 770)))
    b.save(args.out/'craft.jpg')


if __name__ == '__main__':
    run()
