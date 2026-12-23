# 찍은 화면을 한 장으로 잇는다: 세로는 형태, 가로는 단계. 주인공과 표적이 함께 보이도록 가운데 58%만 잘라 쓴다
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; tag = ' · '.join(x for x in sys.argv[2:] if x)
NAME = dict(fire='불', water='물', wind='바람', earth='흙', steam='증기', storm='불폭풍', lava='용암', cleave='가르기', bolt='탄', blade='칼날', whirl='회오리', erupt='솟음')
def font(n):
    for p in ['/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, n)
    import glob
    for p in glob.glob('/usr/share/fonts/**/*', recursive=True):
        if any(k in p for k in ('CJK', 'Nanum', 'WenQuan', 'wqy', 'Unifont')) and p.endswith(('.ttc', '.ttf', '.otf')): return ImageFont.truetype(p, n)
    return ImageFont.load_default()
items = json.load(open(os.path.join(d, 'list.json'))); W, H = 384, 216
for sheet in dict.fromkeys(i['sheet'] for i in items):
    mine = [i for i in items if i['sheet'] == sheet]; rows = list(dict.fromkeys(i['form'] for i in mine)); cols = max(i['i'] for i in mine) + 1
    im = Image.new('RGB', (cols * (W + 4) + 4, len(rows) * (H + 4) + 34), (27, 20, 17)); g = ImageDraw.Draw(im); g.text((10, 5), NAME[sheet] + (' · ' + tag if tag else ''), font=font(19), fill=(255, 217, 138))
    for i in mine:
        x, y = 4 + i['i'] * (W + 4), 34 + rows.index(i['form']) * (H + 4); p = Image.open(i['f']).convert('RGB'); k = p.width / 768; im.paste(p.crop([round(v * k) for v in ((172, 90, 620, 342) if '가까이' not in i['name'] and sheet != 'cleave' else (200, 104, 552, 302) if '가까이' not in i['name'] else (128, 72, 640, 360))]).resize((W, H), Image.LANCZOS), (x, y)); t = (NAME[i['form']] + ' · ' if i['i'] == 0 and sheet != 'cleave' else '') + i['name']; f = font(14); w = g.textlength(t, font=f); g.rectangle([x, y, x + w + 12, y + 22], fill=(27, 20, 17)); g.text((x + 6, y + 2), t, font=f, fill=(255, 243, 218))
    im.save(os.path.join(d, 'sheet-' + sheet + '.png'))
