import os
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('EP1_FONTS', os.path.join(HERE, 'fonts'))
OUT = os.environ.get('EP1_OUT', os.path.join(HERE, 'out'))
os.makedirs(OUT, exist_ok=True)


def font_path(*p):
    return os.path.join(FONTS, *p)


LOGO = os.path.join(HERE, 'logo320.png')
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageOps
import math

W,H=1080,1920
GREEN_TOP=(6,26,18); GREEN_MID=(11,50,38); GREEN_BOT=(4,18,12)
GOLD=(231,196,107); GOLD_BRIGHT=(246,217,138)
CREAM=(239,227,198); MUTED=(198,184,150)

F_AR=font_path('Amiri', 'Amiri-Bold.ttf')
F_UI=font_path('Tajawal', 'Tajawal-Bold.ttf')
F_UI_R=font_path('Tajawal', 'Tajawal-Regular.ttf')
def f(p,s): return ImageFont.truetype(p,s)
def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))

def bg():
    im=Image.new('RGB',(W,H),GREEN_MID); d=ImageDraw.Draw(im)
    for y in range(H):
        t=y/(H-1)
        c=lerp(GREEN_TOP,GREEN_MID,t/0.45) if t<0.45 else lerp(GREEN_MID,GREEN_BOT,(t-0.45)/0.55)
        d.line([(0,y),(W,y)],fill=c)
    glow=Image.new('L',(W,H),0); gd=ImageDraw.Draw(glow)
    cx,cy,r=540,1090,780
    for i in range(70,0,-1):
        rr=int(r*i/70); gd.ellipse([cx-rr,cy-rr*1.02,cx+rr,cy+rr*1.02],fill=int(9*(1-i/70)+2))
    return Image.composite(Image.new('RGB',(W,H),(206,166,86)),im,glow)

def pattern(im):
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    step=180; R=44; r=18
    for row,y in enumerate(range(-40,H+120,step)):
        off=0 if row%2==0 else step//2
        for x in range(-40,W+120,step):
            pts=[]
            for k in range(16):
                ang=math.pi*2*k/16-math.pi/2; rad=R if k%2==0 else r
                pts.append((x+off+rad*math.cos(ang), y+rad*math.sin(ang)))
            d.polygon(pts,outline=(214,170,80,13))
    return Image.alpha_composite(im.convert('RGBA'),ov.filter(ImageFilter.GaussianBlur(0.4)))

def frame_border(im):
    d=ImageDraw.Draw(im)
    d.rounded_rectangle([26,26,W-26,H-26],radius=34,outline=(150,118,48,190),width=2)
    d.rounded_rectangle([34,34,W-34,H-34],radius=30,outline=(231,196,107,70),width=1)
    for (cx,cy,sx,sy) in [(26,26,1,1),(W-26,26,-1,1),(26,H-26,1,-1),(W-26,H-26,-1,-1)]:
        d.line([(cx+sx*4,cy+sy*70),(cx+sx*4,cy+sy*30),(cx+sx*30,cy+sy*4)],fill=(231,196,107,220),width=3)
        d.ellipse([cx+sx*30-4,cy+sy*30-4,cx+sx*30+4,cy+sy*30+4],outline=(246,217,138,230),width=2)
    return im

def text_bbox(text,font):
    m=Image.new('L',(W,400),0)
    ImageDraw.Draw(m).text((W//2,200),text,font=font,fill=255,anchor='mm',direction='rtl')
    b=m.getbbox(); return b[1]-200,b[3]-200

def draw_text(img,xy,text,font,fill,anchor='mm',shadow=True,shadow_alpha=170,blur=6,dirn='rtl'):
    if shadow:
        sh=Image.new('RGBA',img.size,(0,0,0,0))
        ImageDraw.Draw(sh).text(xy,text,font=font,fill=(0,0,0,shadow_alpha),anchor=anchor,direction=dirn)
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
    ImageDraw.Draw(img).text(xy,text,font=font,fill=fill,anchor=anchor,direction=dirn)

def text_gradient(img,xy,text,font,top,bot,anchor='mm',blur=9):
    mask=Image.new('L',img.size,0)
    ImageDraw.Draw(mask).text(xy,text,font=font,fill=255,anchor=anchor,direction='rtl')
    bbox=mask.getbbox()
    if not bbox: return
    grad=Image.new('RGB',img.size); gd=ImageDraw.Draw(grad)
    y0,y1=bbox[1],bbox[3]
    for y in range(y0,y1+1):
        gd.line([(0,y),(W,y)],fill=lerp(top,bot,(y-y0)/max(1,y1-y0)))
    sh=Image.new('RGBA',img.size,(0,0,0,0))
    sh.paste(Image.new('RGBA',img.size,(0,0,0,175)),(0,0),mask.filter(ImageFilter.GaussianBlur(blur)))
    img.alpha_composite(sh)
    img.paste(grad,(0,0),mask)

def crescent(img,cx,cy,rad):
    lay=Image.new('RGBA',(int(rad*2.4),int(rad*2.4)),(0,0,0,0))
    d=ImageDraw.Draw(lay); o=int(rad*0.2)
    d.ellipse([o,o,o+2*rad,o+2*rad],fill=(246,217,138,235))
    d.ellipse([o+int(rad*0.62),o-int(rad*0.30),o+2*rad+int(rad*0.62),o+rad+int(rad*0.30)],fill=(0,0,0,0))
    img.alpha_composite(lay,(cx-int(rad*1.2),cy-int(rad*1.2)))

def grade(im):
    im=im.convert('RGB')
    im=ImageEnhance.Color(im).enhance(0.80)
    im=ImageEnhance.Contrast(im).enhance(1.10)
    duo=ImageOps.colorize(im.convert('L'),black=(12,34,26),white=(246,232,198),mid=(118,108,80))
    im=Image.blend(im,duo,0.42)
    im=ImageEnhance.Brightness(im).enhance(0.97)
    w,h=im.size
    v=Image.new('L',(w,h),0); vd=ImageDraw.Draw(v)
    vd.ellipse([-w*0.22,-h*0.12,w*1.22,h*1.12],fill=255)
    v=v.filter(ImageFilter.GaussianBlur(110))
    im=Image.composite(im,ImageEnhance.Brightness(im).enhance(0.6),v)
    return im

def crop916(src,cx_f,cy_f,zoom):
    im=Image.open(src); w,h=im.size
    ch=int(h/zoom); cw=int(ch*9/16)
    if cw>w: cw=w; ch=int(cw*16/9)
    x0=max(0,min(w-cw,int(cx_f*w)-cw//2)); y0=max(0,min(h-ch,int(cy_f*h)-ch//2))
    return im.crop((x0,y0,x0+cw,y0+ch))

def phone(img,box,clip,l1,l2):
    x0,y0,x1,y1=box; bw,bh=x1-x0,y1-y0; rad=64
    glow=Image.new('RGBA',(bw+200,bh+200),(0,0,0,0))
    ImageDraw.Draw(glow).rounded_rectangle([100,100,bw+100,bh+100],radius=rad+24,fill=(214,170,80,64))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(64)),(x0-100,y0-100))
    body=Image.new('RGBA',(bw,bh),(0,0,0,0)); d=ImageDraw.Draw(body)
    d.rounded_rectangle([0,0,bw-1,bh-1],radius=rad,fill=(9,32,24,255),outline=(122,94,38,255),width=6)
    d.rounded_rectangle([8,8,bw-9,bh-9],radius=rad-8,outline=(231,196,107,160),width=2)
    img.alpha_composite(body,(x0,y0))
    pad=24; sx0,sy0=x0+pad,y0+pad; sw,sh=bw-2*pad,bh-2*pad
    scr=clip.resize((sw,sh),Image.LANCZOS).convert('RGBA')
    scr=scr.filter(ImageFilter.UnsharpMask(radius=1,percent=32,threshold=3))
    scrim=Image.new('RGBA',(sw,sh),(0,0,0,0)); sd=ImageDraw.Draw(scrim)
    n=int(sh*0.62)
    for i in range(n):
        sd.line([(0,sh-1-i),(sw,sh-1-i)],fill=(4,20,14,int(180*((n-1-i)/n)**1.8)))
    scr=Image.alpha_composite(scr,scrim)
    mask=Image.new('L',(sw,sh),0); ImageDraw.Draw(mask).rounded_rectangle([0,0,sw,sh],radius=rad-14,fill=255)
    img.paste(scr,(sx0,sy0),mask)
    d2=ImageDraw.Draw(img)
    d2.rounded_rectangle([x0+bw//2-46,y0+15,x0+bw//2+46,y0+35],radius=10,fill=(5,22,16,255))
    pw,phh=sw-64,116
    plate=Image.new('RGBA',(pw,phh),(0,0,0,0))
    ImageDraw.Draw(plate).rounded_rectangle([0,0,pw,phh],radius=22,fill=(4,20,14,135))
    img.alpha_composite(plate,(sx0+32,sy0+sh-136))
    draw_text(img,(x0+bw//2,sy0+sh-104),l1,f(F_UI,29),(255,255,255,255),blur=4)
    draw_text(img,(x0+bw//2,sy0+sh-68),l2,f(F_UI_R,22),(236,224,192,245),blur=4)

def build(src,out,cx,cy,zoom):
    img=bg(); img=pattern(img); img=frame_border(img)
    logo=Image.open(LOGO).convert('RGBA')
    lw=210; img.alpha_composite(logo.resize((lw,lw),Image.LANCZOS),((W-lw)//2,54))
    fa=f(F_AR,66)
    text_gradient(img,(W//2,330),'نَحْنُ نَقُصُّ عَلَيْكَ',fa,(250,228,162),(196,148,56))
    text_gradient(img,(W//2,414),'أَحْسَنَ الْقَصَصِ',fa,(250,228,162),(196,148,56))
    capf=f(F_UI_R,26)
    cb=text_bbox('تلاوة اليوم · سورة يوسف · الآية ٣',capf)
    cap_y=414+cb[1]-cb[0]*0  # placeholder
    cap_y=414+ (text_bbox('أَحْسَنَ الْقَصَصِ',fa)[1]) + 26 - cb[0]
    draw_text(img,(W//2,cap_y),'تلاوة اليوم · سورة يوسف · الآية ٣',capf,(206,192,158,235),blur=3)
    crescent(img,132,770,54)
    d0=ImageDraw.Draw(img)
    for (sx,sy,sr) in [(950,706,3),(986,758,2),(954,812,2),(912,706,2)]:
        d0.ellipse([sx-sr,sy-sr,sx+sr,sy+sr],fill=(246,217,138,190))
    clip=grade(crop916(src,cx,cy,zoom))
    phone(img,(232,548,848,1646),clip,'سورة يوسف · الآيات ١–٢٢','القارئ: عاقب عزيز · تصوير Atcovi · CC0')
    # credit
    lab='المقطع: '; val='تلاوة سورة يوسف — القارئ عاقب عزيز'
    fnt=f(F_UI,29); dd=ImageDraw.Draw(img)
    tw=dd.textlength(lab+val,font=fnt,direction='rtl'); lw=dd.textlength(lab,font=fnt,direction='rtl')
    xr=W//2+tw/2
    draw_text(img,(xr,1686),lab,fnt,GOLD_BRIGHT+(255,),anchor='rm',blur=4)
    draw_text(img,(xr-lw,1686),val,fnt,CREAM+(255,),anchor='rm',blur=4)
    draw_text(img,(W//2,1728),'تصوير Atcovi · ويكيميديا كومنز · رخصة CC0 (ملك عام) تسمح بإعادة النشر',f(F_UI_R,23),MUTED+(255,),blur=4)
    d=ImageDraw.Draw(img)
    d.line([(150,1774),(W-150,1774)],fill=(231,196,107,110),width=2)
    draw_text(img,(W-150,1826),'إنتاج رمضان كريم',f(F_UI_R,25),(214,199,163,255),anchor='rm',blur=3)
    draw_text(img,(150,1826),'ramadankarym.github.io',f(F_UI,31),CREAM+(255,),anchor='lm',dirn='ltr',blur=3)
    img.convert('RGB').save(out,quality=95); print('saved',out)

if __name__=='__main__':
    build(os.path.join(OUT, 'hi200.jpg'),os.path.join(OUT, 'out/still_v10.jpg'),0.49,0.54,1.6)
