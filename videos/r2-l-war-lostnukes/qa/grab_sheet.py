import sys, glob, os
from PIL import Image, ImageDraw
d = sys.argv[1]; out = sys.argv[2]; pat = sys.argv[3] if len(sys.argv) > 3 else '*'
fs = sorted(glob.glob(f'{d}/{pat}.jpg'), key=lambda f: (os.path.basename(f).split('__')[0], float(os.path.basename(f).split('__')[1][:-4].split('_')[0])))
W, H, cols = 240, 170, 8
S = Image.new('RGB', (cols * W, ((len(fs) + cols - 1) // cols) * (H + 14)), 'white'); dr = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB'); im.thumbnail((W, H)); x = (i % cols) * W; y = (i // cols) * (H + 14)
    S.paste(im, (x, y)); dr.text((x + 2, y + H), os.path.basename(f)[:-4][-38:], fill='black')
S.save(out, quality=80); print(len(fs))
