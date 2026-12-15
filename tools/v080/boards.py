"""Build comparison plates from the viewer's real captures.

Only uniform crops and translation are used. 07 to 15 stay in the separate
working kit. These contact sheets are not material or texture sources.
"""
from functools import lru_cache
from pathlib import Path
import os

from PIL import Image, ImageDraw, ImageFont, ImageOps

NAVY = '#282241'
PAPER = '#f6f5fa'
RULE = '#dbd8e9'
MUTED = '#675e83'
BLUE = '#336979'
GOLD = '#956530'
LILAC = '#54447e'
COLS = {'old': '旧版　v0.7.4', 'A': 'A　精密3D', 'B': 'B　顔パーツ投影', 'C': 'C　複合方式'}
FONTS = Path(os.getenv('NOTO_CJK', '/usr/share/fonts/opentype/noto'))


@lru_cache(None)
def font(size, variant='Sans', weight='Regular'):
    return ImageFont.truetype(str(FONTS / f'Noto{variant}CJK-{weight}.ttc'), size, index=0)


class Board:
    def __init__(self, number, title, note, width, height):
        self.w, self.h = width, height
        self.im = Image.new('RGB', (width, height), PAPER)
        self.d = ImageDraw.Draw(self.im)
        self.d.line((36, 35, width - 36, 35), RULE, 2)
        self.d.rectangle((36, 14, 395, 60), PAPER)
        self.d.rectangle((width - 255, 14, width - 36, 60), PAPER)
        self.d.polygon([(55, 14), (59, 30), (73, 35), (59, 40), (55, 56),
                        (51, 40), (37, 35), (51, 30)], '#bd9357')
        self.d.polygon([(55, 25), (59, 35), (55, 45), (51, 35)], '#ccf6ff')
        self.text(89, 34, 'P R O J E C T    E L Y S I A', 21, GOLD, bold=True)
        self.text(width - 36, 34, f'SERENA     0.8.0    /    {number:02}', 22, MUTED, anchor='rm')
        self.text(36, 99, title, 43, NAVY, serif=True, bold=True)
        self.text(37, 162, note, 26, MUTED)

    def text(self, x, y, txt, size=26, color=NAVY, anchor='lm', bold=False, serif=False):
        face = font(size, 'Serif' if serif else 'Sans', 'Bold' if bold else 'Regular')
        self.d.text((round(x), round(y)), txt, color, font=face, anchor=anchor)

    def tile(self, x, y, w, h, im, box=None):
        """Map a rectangular crop to a panel. Fail if cropping could distort proportions."""
        if box is None:
            box = (0, 0, im.width, im.height)
        a, b, c, d = box
        assert abs((c-a) / (d-b) - w/h) < .0001, (box, w, h)
        pad = int(max(0, -a, -b, c-im.width, d-im.height)+.9999)
        if pad:
            # Preserve the registration even when a crown approaches the top
            # margin. Only allow blank paper past the captured frame.
            im = ImageOps.expand(im, pad, fill='white')
            box = tuple(k+pad for k in box)
        self.im.paste(im.resize((w, h), Image.Resampling.LANCZOS, box), (x, y))
        self.d.rectangle((x, y, x+w-1, y+h-1), outline=RULE, width=1)

    def save(self, path):
        self.im.save(path, quality=92, optimize=True, subsampling=0)


def face_box(im, box):
    """Translate the 770-square measurement grid to source pixels."""
    assert im.width == im.height
    return tuple(v * im.width / 770 for v in box)


def front(out, src, results):
    board = Board(1, '正面原画と同じ構図で見る',
                  '07を基準にした正面。旧版と3案は同じカメラ、光、通常表情で撮影。', 1440, 2440)
    for i, (key, label) in enumerate({'07': '原画 07　マスター', **COLS}.items()):
        x, y = 36 + i % 2 * 694, 238 + i // 2 * 732
        board.text(x, y-28, label, 30, GOLD if i == 0 else LILAC, bold=True)
        board.text(x+674, y-28, 'REFERENCE' if i == 0 else 'WEBGL   /   0°', 21, MUTED, 'rm')
        board.tile(x, y, 674, 674, src('07' if i == 0 else key+'-0'))
    x, y = 730, 1702
    board.text(x, y-28, '目と口の位置', 30, LILAC, bold=True)
    board.d.rectangle((x, y, x+673, y+673), 'white', RULE)
    board.text(x+28, y+48, '正面図を一辺 770 px にそろえた値', 27, NAVY, bold=True)
    headings = ['対象', '瞳間隔', '目の幅', '傾き', '口〜顎']
    for i, label in enumerate(headings):
        board.text(x+84+i*124, y+115, label, 24, MUTED, 'mm', True)
    for j, (label, m) in enumerate(results.items()):
        yy = y+180+j*66
        board.d.line((x+30, yy-33, x+644, yy-33), RULE, 2)
        row = [label, f"{m['ipd']:.1f}", f"{m['eyeSpan']:.1f}",
               f"{m['tilt']:.1f}°", f"{m['lipToChin']:.1f}"]
        for i, value in enumerate(row):
            board.text(x+84+i*124, yy, value, 27, GOLD if not j else NAVY, 'mm', not i)
    board.text(x+28, y+527, '目の幅は目頭から白目外端までの横幅。', 24, MUTED)
    board.text(x+28, y+574, '傾きは目尻が上がる方向を正とした。', 24, MUTED)
    board.text(x+28, y+621, '手動読取値を使用。小数は計算上の桁。', 24, MUTED)
    board.save(out / 'front.jpg')


def pairs(out, src, key, number, title, note, labels, panels, box):
    """A two-column angular/contact comparison with an original row."""
    left, top, right, bottom = box
    w, h = right-left, bottom-top
    b = Board(number, title, note, w*2+194, 254+len(panels)*(h+16))
    for i, caption in enumerate(labels):
        b.text(141+i*(w+16)+w/2, 218, caption, 28, LILAC, 'mm', True)
    for j, (caption, a, c) in enumerate(panels):
        y = 250 + j*(h+16)
        b.text(71, y+h/2, caption, 28, GOLD if not j else LILAC, 'mm', True)
        for i, name in enumerate([a, c]):
            im = src(name)
            crop = box if name != '10' else None
            b.tile(141+i*(w+16), y, w, h, im, face_box(im, crop) if crop else None)
    b.save(out / (key+'.jpg'))


def strip(out, src, key, number, title, note, cols, rows, box):
    """Orthographic grid, identical crop across methods and rows."""
    w = 346
    x0, y0, x1, y1 = box
    h = round(w*(y1-y0)/(x1-x0))
    # Keep the horizontal field of view. Quantize only the uniform crop height.
    box = (x0, y0, x1, y0+h/w*(x1-x0))
    b = Board(number, title, note, 1576, 325+len(rows)*(h+11))
    for y in (216, b.h-44):
        for i, caption in enumerate(cols):
            b.text(141+i*(w+11)+w/2, y, caption, 27, GOLD if caption.startswith('原画') else LILAC, 'mm', True)
    for j, (caption, images) in enumerate(rows):
        y = 250+j*(h+11)
        b.text(75, y+h/2, caption, 25, LILAC, 'mm', True)
        for i, name in enumerate(images):
            im = src(name)
            crop = face_box(im, box) if not name.startswith('12:') else None
            if crop is None:
                # 12 has a rectangular margin and internal seams. Anchor 3×3 cells
                # at their measured illustration centres instead of dividing by three.
                n = int(name[-1])
                cx, cy = [269, 768, 1267][n%3], [255, 752, 1248][n//3]
                dy = 224*h/w
                crop = (cx-224, cy-dy, cx+224, cy+dy)
            b.tile(141+i*(w+11), y, w, h, im, crop)
    b.save(out / (key+'.jpg'))


def proportions(out, src, results):
    b = Board(6, '頭から肩の比率と全身',
              '上段は頭頂から足底を同じ高さに換算。下段は同じカメラのまま首の付け根を固定した比較。', 1680, 2080)
    keys = ['05', 'old-full', 'old-97', 'old-95', 'C-full']
    labels = ['原画 05', '旧版　100%', '旧版　97%', '旧版　95%', 'C 案　100%']
    for i, key in enumerate(keys):
        m = results[key]
        im = src(key)
        left = 34+i*324
        b.text(left+156, 224, labels[i], 28, GOLD if not i else LILAC, 'mm', True)
        cx = 261 if not i else 1000
        height = m['sole'] - m['top']
        scale = height / 708
        top = m['top'] - 30*scale
        b.tile(left, 260, 312, 752, im, (cx-scale*156, top, cx+scale*156, top+scale*752))
        b.text(left+156, 1060, f"{m['heads']:.2f} 頭身", 27, LILAC, 'mm', True)
    b.text(36, 1145, '旧版　頭部と髪飾りを一緒に縮小', 32, NAVY, bold=True)
    b.text(1642, 1145, '縮尺は比較用。採用前の検討値。', 24, MUTED, 'rm')
    for i, key in enumerate(keys[1:4]):
        x = 34 + 542*i
        b.tile(x, 1196, 528, 414, src(key), (736, 33, 1264, 447))
        b.text(x+264, 1644, labels[i+1], 26, LILAC, 'mm', True)
    b.d.rectangle((34, 1700, 1643, 1976), 'white', RULE)
    fields = {'頭高': 'headHeight', '頬幅': 'cheekWidth', '髪幅': 'hairWidth',
              '肩当ての幅': 'capeWidth', '顎〜襟': 'neck'}
    for i, label in enumerate(labels):
        x = 420+i*265
        b.text(x, 1735, label, 24, GOLD if not i else MUTED, 'mm', True)
        for j, (name, field) in enumerate(fields.items()):
            y = 1780 + 42*j
            if not i:
                b.text(94, y, name, 24, NAVY)
            b.text(x, y, f'{results[keys[i]][field]:.1f}', 24, NAVY, 'mm')
    b.text(36, 2021, '数値は全高を原画 05 に換算した px。肩関節が隠れるため、肩幅は左右の肩当ての先端間で比較。', 25, MUTED)
    b.save(out / 'proportion.jpg')


def tpose(out, src, full):
    b = Board(7, '全身のTポーズ',
              '飾りを除く髪の一番高い所と足底で高さを統一。原画05の向かって右には隣のポーズの手も写る。', 1800, 1532)
    labels = [('05','原画 05'), ('old-full','旧版　100%'), ('old-95','旧版　95%'),
              ('A-full','A　精密3D'), ('B-full','B　顔パーツ投影'), ('C-full','C　複合方式')]
    for i, (key,label) in enumerate(labels):
        im = src(key)
        # Fixed head and same crown on every new method.
        m = full.get(key,full['C-full'])
        x, y = 36+i%3*582, 258+i//3*658
        b.text(x+282, y-31, label, 26, GOLD if not i else LILAC, 'mm', True)
        scale = (m['sole']-m['top'])/534
        top = m['top']-21*scale
        if key == '05':
            # The original sheet is narrower than the model's spread arms.
            # Keep the margins blank and preserve the existing hand overlap.
            b.d.rectangle((x,y,x+563,y+563),'white',RULE)
            b.tile(x+92, y, 380, 564, im, (261-190*scale,top,261+190*scale,top+564*scale))
        else:
            b.tile(x, y, 564,564, im, (1000-282*scale,top,1000+282*scale,top+564*scale))
    b.save(out / 'tpose.jpg')


def landmarks(out, src, refs, marks):
    b = Board(8, '設計図と実描画の測点',
              '青緑は瞳・白目の両端・口・顎。薄紫は耳を除く頬。金色は原画15の眉・鼻・耳・口の補助点。', 1700, 2020)
    items = [('15','原画 15　髪のない顔'),('07','原画 07　マスター'),*COLS.items()]
    box = (184,264,586,536)
    for i,(key,label) in enumerate(items):
        m = marks['07' if key=='15' else key]
        im = src(key if i < 2 else key+'-bald')
        x, y = 36+i%2*824, 254+i//2*595
        b.text(x, y-29, label, 27, GOLD if i<2 else LILAC, 'lm', True)
        b.tile(x,y,804,544,im,face_box(im,box))
        def dot(p, color):
            a, c = x+(p[0]-box[0])*2,y+(p[1]-box[1])*2
            b.d.ellipse((a-6,c-6,a+6,c+6), color, '#fff',2)
        if key=='15':
            for p in [*refs['brows'], *refs['ears'], refs['nose'], *refs['mouth']]:
                dot(p,'#b27319')
        for p in [*m['eyes'],m['chin']]:
            dot(p,'#00677a')
        if key!='15':
            dot(m['lip'],'#00677a')
        # Use visible markers on the bare frames only.
        if key!='07':
            l,r,h = m['cheek']
            for a in (l,r):
                dot((a,h),'#8463ce')
    b.save(out / 'marks.jpg')


def hair(out, src, data):
    b = Board(9, '髪の外幅と隙間',
              '金色の6か所で横一列を走査。外幅と、その内側で背景が見える区間の合計を比較。', 1560, 1400)
    for i, (key, label) in enumerate([('07','原画 07'),('old-0','旧版'),('C-0','新版　3案共通の髪')]):
        x, y = 43+i*498, 264
        b.text(x+239,y-35,label,27,GOLD if not i else LILAC,'mm',True)
        b.tile(x,y,478,478,src(key))
        for v in data['07']:
            yy = y+round(v*478/770)
            b.d.line((x+1,yy,x+16,yy),'#b27319',3)
            b.d.line((x+462,yy,x+477,yy),'#b27319',3)
            for a in range(20,467,12):
                b.d.line((x+a,yy,x+a+4,yy),'#b27319',1)
    b.d.rectangle((43,780,1516,1260),'white',RULE)
    for i, txt in enumerate(['高さ y', '原画の外幅', '旧版', '新版', '原画の隙間', '旧版', '新版']):
        b.text(146+i*210,825,txt,26,GOLD if i in (1,4) else MUTED,'mm',True)
    for j, v in enumerate(data['07']):
        y = 891+64*j
        b.d.line((60,y-32,1498,y-32),RULE,1)
        for i, val in enumerate([v,*[data[label][v][k] for k in [0,1] for label in ('07','旧版','C')]]):
            b.text(146+i*210,y,str(val),26,NAVY if i else MUTED,'mm',not i)
    b.text(43,1312,'全画像を770 px四方に換算し、各段の上下2行を含む5行の中央値を使用。房や装飾、顔の輪郭を含む。',24,MUTED)
    b.text(43,1353,'3 px未満の隙間は除いた。髪の体積を表す数値ではない。',24,MUTED)
    b.save(out / 'hair.jpg')


def iterations(out, src, before):
    """The same C cameras, before and after the visual review."""
    b = Board(10, 'C案の初稿と再撮影',
              '頭部の画角・照明・表情を統一。初稿はTポーズ、再撮影は自然立ちのため、肩まわりの見え方は変わる。', 1972, 3410)
    for i, title in enumerate(['原画', 'C　初稿', 'C　再撮影']):
        b.text(438+i*602, 224, title, 31, GOLD if not i else LILAC, 'mm', True)
    panels = [('正面','07','0'), ('素顔','15','bald'), ('30°','13','30'),
              ('70°','14','70'), ('90°','08','90'), ('閉眼','12','expr3')]
    for j,(caption, ref, view) in enumerate(panels):
        y = 262+j*521
        b.text(78, y+219, caption, 30, LILAC, 'mm', True)
        b.text(78, y+270, f'原画 {ref}', 23, GOLD, 'mm')
        name = 'C-'+view
        tmp = next(before.glob(name+'.*'))
        with Image.open(tmp) as early:
            for i, im in enumerate([src(ref),early.convert('RGB'),src(name)]):
                # Same uniform scale on each axis. For the two multi-view
                # sheets align the top of the hair and the tip of the chin.
                box = (56, 14, 714, 578)
                if i==0 and ref in ('08','12'):
                    s, ox, oy = ((228/453.5,730,465) if ref=='08'
                                 else (329/453.5,269-385*(329/453.5),561))
                    crop = (ox+56*s, oy+(14-63)*s, ox+714*s, oy+(578-63)*s)
                else:
                    crop = face_box(im,box)
                b.tile(144+i*602, y, 588, 504, im, crop)
    b.save(out/'iterations.jpg')
