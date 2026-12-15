"""Bake material maps from Serena kit 09. Keep the sheet itself outside the site.

python tools/v080/parts.py /path/to/extracted/refs
"""
import argparse
from hashlib import sha256
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

out = Path(__file__).resolve().parents[2] / 'assets/characters/v080/parts'


def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3.-2.*x)


def write(name, rgb, alpha=None):
    data = rgb if alpha is None else np.dstack((rgb, alpha*255.))
    Image.fromarray(np.rint(np.clip(data, 0, 255)).astype('uint8')).save(out / (name+'.png'))


def iris(sheet):
    # The two white specks on the upper left of this iris would duplicate
    # the moving reflected light. Reconstruct that sector from the other half.
    n = 256
    y,x = (np.indices((n,n))+.5-n/2)/(n/2)
    r = np.hypot(x,y)
    yy = y / np.maximum(1., r/.988)
    xx = x / np.maximum(1., r/.988)
    xx *= 1. + .31*(1.-smooth((r-.27)/.45))
    right = smooth((.12-xx)/.27)*smooth((.14-yy)/.37)


    def lerp(a,b,t):
        return a+(b-a)*t[...,None]
    def sample(col):
        ix, iy = 162.84 + col*96., 313.98 + yy*96.
        i,j = np.floor(ix).astype(int), np.floor(iy).astype(int)
        return lerp(lerp(sheet[j,i],sheet[j,i+1],ix-i),
               lerp(sheet[j+1,i],sheet[j+1,i+1],ix-i),iy-j)
    rgb = lerp(sample(xx),sample(abs(xx)),right)
    # Adjust the dark pupil toward the narrower wine-coloured pupil on 07.
    pupil = 1.-smooth((np.hypot(xx,yy)-.24)/.12)
    target = np.array([36,17,48]) + smooth((yy+.29)/.65)[...,None] * [82,19,13]
    rgb = lerp(rgb,target,pupil*.89)
    light = smooth((yy-.02)/.75)*(1.-smooth((r-.69)/.28))
    rgb = lerp(rgb,[224,255,255],light*.4)
    write('lagoon', rgb)


def brow(sheet):
    # Unmatte against paper white, extrapolate lavender into translucent pixels.
    rgb = sheet[90:141,260:424]
    a = smooth((248.-rgb[:,:,1])/116)
    rgb = (rgb-255.*(1.-a[...,None]))/np.maximum(.01,a[...,None])
    rgb = np.clip(rgb,[85,62,107],[203,183,227])
    write('brow',rgb,a)


def blush(sheet):
    crop = sheet[657:818,1054:1244]
    mask = Image.fromarray(crop[:,:,1].astype('uint8')).filter(ImageFilter.GaussianBlur(2))
    a = np.clip((251.-np.asarray(mask,dtype=float))/137.,0,1)
    write('blush',np.full(crop.shape,[241.,114.,96.]),a)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('refs', type=Path)
    inp = parser.parse_args().refs / '09_face_parts.jpeg'
    if sha256(inp.read_bytes()).hexdigest() != '2a5a9445b8370878729763f5ac79948e28532744ed74d3fa91c5e7ef1cb37c49':
        raise ValueError('Unrecognized 09_face_parts.jpeg')
    tex = np.asarray(Image.open(inp).convert('RGB'), dtype=float)
    out.mkdir(parents=True,exist_ok=True)
    iris(tex)
    brow(tex)
    blush(tex)
