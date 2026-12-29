from PIL import Image
for n in('corvette','raider','flagship'): Image.open(f'out/{n}_ao.png').convert('L').save(f'docs/{n}_ao.webp',quality=80)
