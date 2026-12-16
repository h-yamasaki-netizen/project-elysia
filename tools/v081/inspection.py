"""Make additional inspection plates from real captures only.
python tools/v081/inspection.py /tmp/shot081 [render|phone|film]
"""
from pathlib import Path
from sys import argv
from plates import Page, take, RS, NAVY, MUTED, LILAC, GOLD, PAPER
from PIL import Image, ImageDraw, ImageOps
from subprocess import run, PIPE
import json

src=Path(argv[1])
dst=Path('docs/v081')
mode=argv[2] if len(argv)>2 else 'render'
def read(name):
    return Image.open(src/(name+'.png')).convert('RGB')

def sheet(file,number,title,note,rows,cols=3):
    w=500 if cols==3 else 740 if cols==2 else 365
    out=Page(number,title,note,232+len(rows)*(w+144))
    y=222
    for label,row in rows:
        y=out.row(y,label,row,w,w)
    out.save(dst/(file+'.jpg'))

if mode=='render':
    depth=[]
    for y,caption in [('0','正面'),('45','45°'),('70','70°'),('90','90°'),('135','斜め後ろ'),('180','背面'),('top','上面')]:
        depth.append((caption,[(str(a),read('check-depth'+str(d)+'-'+y)) for a,d in zip(['A　基準','B　−10%','C　−20%'],(0,10,20))]))
    sheet('depth',12,'後頭部の厚みを選ぶ','新しい毛束で奥行きだけを変更。髪飾りは非表示。A は新版の補正前、C が標準です。',depth)
    rows=[]
    for label,lights in [('正面と斜め', [('front','正面光'),('diagonal','斜め光')]),('横と後ろ',[('side','横光'),('back','逆光')])]:
        rows.append((label, [(s,read('check-'+k)) for k,s in lights]))
    sheet('light',13,'光を回したときの頬と髪','正面・高品質。顔の影と前髪の光沢は別々に計算し、逆光でも瞳の色とまつ毛を残しています。',rows,2)
    expressions=['通常','微笑','笑顔','閉眼','真剣','怒り','驚き','悲しみ','苦痛']
    sheet('expression',14,'九つの表情','原画12の並びで撮影。顔の曲面に沿う目と口を表情モーフに連動させています。',[(lab,[(expressions[i],read('check-exp'+str(i))) for i in range(start,start+3)]) for lab,start in [('微笑から笑顔へ',0),('閉眼と眉の緊張',3),('目の見開きと口の形',6)]])
    sheet('blink',15,'まぶたの重なり','表情を固定し、閉じる量だけを変更。目尻の位置、まつ毛と虹彩の隠れ方を比較できます。',[(ang+'°',[(name,read(key+'-'+ang)) for name,key in [('開眼','new'),('55%','check-blink0.55'),('閉眼','check-blink1')]]) for ang in ['0','45','70','90']])
    sheet('mobile',16,'高品質とスマホ設定','同じ画素数でメッシュと描画の差を確認。実際の操作時は画面に応じて描画解像度も変わります。',[(ang+'°',[('高品質',read('new-'+ang)),('スマホ',read('check-mobile'+ang))]) for ang in ['0','45','90','180']],2)
    p=Page(17,'ポーズとフレーミング','髪飾りと靴を含む範囲を実測し、腕の開きに合わせて画面の横幅も確保します。',1060)
    for i,(label,name) in enumerate([('自然立ち','stand'),('待機 1秒','idle'),('Aポーズ','A'),('Tポーズ','T')]):
        x=39+388*i
        p.text(x+182,250,label,27,LILAC,'mm',True)
        p.tile(x,290,366,700,ImageOps.pad(read('check-'+name),(732,1400),method=RS,color='white'))
    p.save(dst/'poses.jpg')
    sheet('layers',18,'線と色の分離','輪郭線と陰影を個別に切り替えた実画面。目・眉・口は顔の一部として残します。',[('輪郭の強弱',[('通常',read('new-0')),('輪郭なし',read('check-outline'))]),('質感と構造',[('陰影なし',read('check-shade')),('髪飾りなし',read('check-gems'))])],2)
if mode=='phone':
    p=Page(19,'スマホ画面での操作','Chromium のタッチ操作試験。縦 390 × 844、横 844 × 390。実機測定は含みません。',2120)
    def phone(name,x,y,w,label):
        im=Image.open(dst/('ui/'+name+'.jpg')).convert('RGB')
        h=round(w*im.height/im.width)
        p.text(x+w*.5,y-37,label,27,LILAC,'mm',True)
        p.im.paste(im.resize((w,h),RS),(x,y))
    for i,(name,label) in enumerate([('portrait','初期表示'),('full','ピンチで全身を表示'),('overlay','原画の重ね合わせ')]):
        phone(name,40+514*i,281,492,label)
    phone('landscape',71,1418,1466,'横画面')
    p.save(dst/'phone.jpg')
if mode=='film':
    for n,(name,title,times) in enumerate([
      ('turn','頭部の回転',[0,.875,1.75,2.625,3.5,4.375,5.25,6.125]),
      ('full','全身の回転',[0,.875,1.75,2.625,3.5,4.375,5.25,6.125]),
      ('profileTurn','正面から横顔へ',[0,.9,1.5,2.0,2.5,3,3.65,4.75]),
      ('look','まばたきと表情',[0,.42,1.25,2.2,2.75,3.1,4.83,5.7]),
      ('idle','待機と呼吸',[0,.7,1.5,2.3,3,4,4.85,5.8]),
      ('zoom','顔から全身へのズーム',[0,1.1,1.6,2.0,2.8,3.8,4.3,5.65]),
    ]):
        movie=dst/(name+'.mp4')
        meta=dst/('motion/'+name+'.json')
        if not meta.exists(): continue
        numbers=[round(v*24) for v in times]
        w=370
        h=w if name in ('turn','profileTurn','look') else round(w*5/3)
        p=Page(20+n,title,'配信する動画をデコードして抽出。各コマの時刻は動画の先頭を 0 秒とします。',410+2*h)
        selector='+'.join(f'eq(n\\,{q})' for q in numbers)
        raw=run(['ffmpeg','-loglevel','error','-threads','2','-i',str(movie),'-vf',f'select={selector},scale={w}:{h}:flags=lanczos','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=PIPE,check=True).stdout
        unit=w*h*3
        assert len(raw)==unit*8
        for i,q in enumerate(numbers):
            x=37+i%4*388
            y=272+(i//4)*(h+90)
            p.text(x+w//2,y-34,f'{q/24:.2f} s',25,LILAC,'mm',True)
            p.im.paste(Image.frombytes('RGB',(w,h),raw[i*unit:(i+1)*unit]),(x,y))
        p.save(dst/('motion/'+name+'.jpg'))
