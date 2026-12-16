"""Ilustraciones originales de las habitaciones de Hotel Bahía.

Vista frontal de la pared de la ventana: el mar con el horizonte y el medio sol
de la marca, muebles en perfil, papel con grano. Cada tipo a una hora del día:
Sencilla de mañana, Doble al atardecer dorado, Suite al anochecer.

Las imágenes ya están en public/habitaciones/. Para regenerarlas:
  pip install cairocffi opencv-python numpy
  python3 scripts/ilustraciones-habitaciones.py /tmp/salida
y copiar cada archivo con un sufijo de versión nuevo (-v2.jpg): nginx los
guarda en caché un año, así que un nombre repetido no se actualizaría.
"""

import math
import sys

import cairocffi as cairo
import cv2
import numpy as np

W, H = 1200, 900
FLOOR = 700


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def fill(ctx, color, a=1.0):
    ctx.set_source_rgba(*hexrgb(color, a))
    ctx.fill()


def vgrad(y0, y1, stops):
    g = cairo.LinearGradient(0, y0, 0, y1)
    for off, col, *a in stops:
        g.add_color_stop_rgba(off, *hexrgb(col, a[0] if a else 1.0))
    return g


def rrect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


# ---------------------------------------------------------------- escena base

def room_shell(ctx, wall_top, wall_bottom, floor_top, floor_bottom):
    ctx.rectangle(0, 0, W, FLOOR)
    ctx.set_source(vgrad(0, FLOOR, [(0, wall_top), (1, wall_bottom)]))
    ctx.fill()
    ctx.rectangle(0, FLOOR, W, H - FLOOR)
    ctx.set_source(vgrad(FLOOR, H, [(0, floor_top), (1, floor_bottom)]))
    ctx.fill()
    # tablas del piso, apenas insinuadas
    ctx.set_line_width(1.2)
    for i, y in enumerate([735, 778, 830, 890]):
        ctx.move_to(0, y)
        ctx.line_to(W, y)
        ctx.set_source_rgba(*hexrgb('#000000', 0.05 + i * 0.01))
        ctx.stroke()
    # zócalo
    ctx.rectangle(0, FLOOR - 14, W, 14)
    fill(ctx, '#e9e2d6')
    ctx.rectangle(0, FLOOR - 1, W, 2)
    fill(ctx, '#1e1d1b', 0.25)


def window_path(ctx, x, y, w, h, arch):
    if arch:
        r = w / 2
        ctx.move_to(x, y + h)
        ctx.line_to(x, y + r)
        ctx.arc(x + r, y + r, r, math.pi, 2 * math.pi)
        ctx.line_to(x + w, y + h)
        ctx.close_path()
    else:
        ctx.rectangle(x, y, w, h)


def seascape(ctx, x, y, w, h, horizon, sky, sea, sun_r, sun_dy, sun_cols, glow, sun_x=None):
    """Cielo, mar, medio sol y reflejos; se dibuja dentro del recorte de la ventana."""
    ctx.rectangle(x, y, w, horizon - y)
    ctx.set_source(vgrad(y, horizon, sky))
    ctx.fill()
    ctx.rectangle(x, horizon, w, y + h - horizon)
    ctx.set_source(vgrad(horizon, y + h, sea))
    ctx.fill()
    cx = sun_x if sun_x is not None else x + w * 0.5
    cy = horizon + sun_dy
    # halo
    g = cairo.RadialGradient(cx, cy, sun_r * 0.6, cx, cy, sun_r * 5.5)
    g.add_color_stop_rgba(0, *hexrgb(glow, 0.55))
    g.add_color_stop_rgba(1, *hexrgb(glow, 0.0))
    ctx.rectangle(x, y, w, horizon - y)
    ctx.set_source(g)
    ctx.fill()
    # medio sol: solo la parte sobre el horizonte
    ctx.save()
    ctx.rectangle(x, y, w, horizon - y)
    ctx.clip()
    ctx.arc(cx, cy, sun_r, 0, 2 * math.pi)
    ctx.set_source(vgrad(cy - sun_r, cy, [(0, sun_cols[0]), (1, sun_cols[1])]))
    ctx.fill()
    ctx.restore()
    # línea del horizonte
    ctx.rectangle(x, horizon - 0.75, w, 1.5)
    fill(ctx, '#1e1d1b', 0.35)
    # reflejos del sol en el agua
    rng = np.random.default_rng(7)
    for i in range(14):
        yy = horizon + 10 + i * i * 1.15 + i * 7
        if yy > y + h - 6:
            break
        half = sun_r * (1.1 - i * 0.05) * rng.uniform(0.55, 1.0)
        ctx.rectangle(cx - half + rng.uniform(-8, 8), yy, half * 2, 2.2 + i * 0.25)
        fill(ctx, sun_cols[1], max(0.06, 0.55 - i * 0.04))
    # oleaje leve, líneas largas y tenues
    ctx.set_line_width(1.1)
    for i in range(9):
        yy = horizon + 18 + i * i * 2.4 + i * 10
        if yy > y + h - 4:
            break
        x0 = x + rng.uniform(0, w * 0.5)
        ctx.move_to(x0, yy)
        ctx.line_to(x0 + rng.uniform(w * 0.2, w * 0.45), yy)
        ctx.set_source_rgba(1, 1, 1, 0.10)
        ctx.stroke()


def window(ctx, x, y, w, h, arch, scene, mullion=False, frame='#2a2724'):
    ctx.save()
    window_path(ctx, x, y, w, h, arch)
    ctx.clip()
    seascape(ctx, x, y, w, h, **scene)
    ctx.restore()
    # marco
    ctx.set_line_width(7)
    window_path(ctx, x, y, w, h, arch)
    ctx.set_source_rgba(*hexrgb(frame))
    ctx.stroke()
    if mullion:
        ctx.rectangle(x + w / 2 - 2.5, y, 5, h)
        fill(ctx, frame)
    # alféizar
    ctx.rectangle(x - 18, y + h, w + 36, 10)
    fill(ctx, '#e9e2d6')
    ctx.rectangle(x - 18, y + h + 10, w + 36, 3)
    fill(ctx, '#000000', 0.08)


def light_on_floor(ctx, x, w, color, a):
    ctx.move_to(x, FLOOR)
    ctx.line_to(x + w, FLOOR)
    ctx.line_to(x + w * 1.35 + 160, H)
    ctx.line_to(x + 60, H)
    ctx.close_path()
    g = vgrad(FLOOR, H, [(0, color, a), (1, color, 0)])
    ctx.set_source(g)
    ctx.fill()


def curtain(ctx, x, y, w, bottom, color, a):
    for i in range(int(w // 14)):
        xx = x + i * 14
        shade = 0.5 + 0.5 * math.sin(i * 1.3)
        ctx.rectangle(xx, y, 14, bottom - y)
        ctx.set_source_rgba(*hexrgb(color, a * (0.75 + 0.25 * shade)))
        ctx.fill()
    ctx.rectangle(x - 10, y - 8, w + 20, 6)
    fill(ctx, '#2a2724')


def shadow(ctx, cx, w, a=0.18):
    ctx.save()
    ctx.translate(cx, FLOOR + 6)
    ctx.scale(w / 2, 9)
    ctx.arc(0, 0, 1, 0, 2 * math.pi)
    ctx.restore()
    g = cairo.RadialGradient(cx, FLOOR + 6, 0, cx, FLOOR + 6, w / 2)
    ctx.set_source_rgba(0, 0, 0, a)
    ctx.fill()


# ---------------------------------------------------------------- muebles

def bed(ctx, x, length, height, head_h, linen, duvet, throw, pillows, wood):
    top = FLOOR - height
    shadow(ctx, x + length / 2, length + 60, 0.22)
    # patas
    for lx in (x + 26, x + length - 34):
        ctx.rectangle(lx, FLOOR - 26, 8, 26)
        fill(ctx, wood)
    # base
    rrect(ctx, x + 10, FLOOR - 58, length - 10, 34, 4)
    fill(ctx, wood)
    # colchón
    rrect(ctx, x + 14, top + 22, length - 18, FLOOR - 58 - top - 18, 10)
    fill(ctx, linen)
    # pie de cama: el edredón cae
    ctx.move_to(x + 120, top + 18)
    ctx.curve_to(x + length * 0.55, top + 6, x + length * 0.8, top + 10, x + length + 6, top + 22)
    ctx.line_to(x + length + 10, FLOOR - 50)
    ctx.curve_to(x + length * 0.7, FLOOR - 40, x + 200, FLOOR - 44, x + 120, FLOOR - 48)
    ctx.close_path()
    ctx.set_source(vgrad(top, FLOOR - 40, [(0, duvet[0]), (1, duvet[1])]))
    ctx.fill()
    # pliegues
    ctx.set_line_width(1.4)
    for k in range(3):
        px = x + length * (0.42 + k * 0.17)
        ctx.move_to(px, top + 16)
        ctx.curve_to(px + 10, top + 60, px - 6, top + 100, px + 4, FLOOR - 46)
        ctx.set_source_rgba(0, 0, 0, 0.06)
        ctx.stroke()
    # manta a los pies
    if throw:
        ctx.move_to(x + length * 0.70, top + 12)
        ctx.line_to(x + length * 0.86, top + 16)
        ctx.line_to(x + length * 0.86, FLOOR - 44)
        ctx.line_to(x + length * 0.70, FLOOR - 42)
        ctx.close_path()
        fill(ctx, throw)
        ctx.rectangle(x + length * 0.70, top + 30, length * 0.16, 3)
        fill(ctx, '#f5f1ea', 0.35)
    # almohadas
    for i, (pw, ph, col) in enumerate(pillows):
        px = x + 30 + i * 18
        py = top + 18 - ph + i * 10
        rrect(ctx, px, py, pw, ph, ph / 2.4)
        fill(ctx, col)
        rrect(ctx, px, py + ph - 8, pw, 8, 4)
        fill(ctx, '#000000', 0.04)
    # cabecero
    rrect(ctx, x - 4, FLOOR - head_h, 26, head_h, 4)
    fill(ctx, wood)
    rrect(ctx, x + 2, FLOOR - head_h + 6, 14, head_h - 40, 3)
    fill(ctx, '#ffffff', 0.07)


def nightstand(ctx, x, w=96, h=118, wood='#6b4a32', lamp=True, lit=False, lamp_col='#efe3d4'):
    shadow(ctx, x + w / 2, w + 20, 0.16)
    ctx.rectangle(x, FLOOR - h, w, h - 16)
    fill(ctx, wood)
    ctx.rectangle(x + 8, FLOOR - h + 40, w - 16, 2)
    fill(ctx, '#000000', 0.18)
    for lx in (x + 6, x + w - 12):
        ctx.rectangle(lx, FLOOR - 16, 6, 16)
        fill(ctx, wood)
    if lamp:
        bx = x + w / 2
        top = FLOOR - h
        ctx.rectangle(bx - 3, top - 78, 6, 78)
        fill(ctx, '#1e1d1b')
        rrect(ctx, bx - 22, top - 8, 44, 8, 3)
        fill(ctx, '#1e1d1b')
        if lit:
            g = cairo.RadialGradient(bx, top - 96, 4, bx, top - 96, 230)
            g.add_color_stop_rgba(0, *hexrgb('#ffd9a0', 0.45))
            g.add_color_stop_rgba(1, *hexrgb('#ffd9a0', 0.0))
            ctx.arc(bx, top - 96, 230, 0, 2 * math.pi)
            ctx.set_source(g)
            ctx.fill()
        ctx.move_to(bx - 26, top - 70)
        ctx.line_to(bx + 26, top - 70)
        ctx.line_to(bx + 18, top - 124)
        ctx.line_to(bx - 18, top - 124)
        ctx.close_path()
        fill(ctx, '#fff2dc' if lit else lamp_col)


def plant(ctx, x, h, pot='#d8cbb6', leaf='#5f6f5b', leaf2='#788a72', seed=3):
    rng = np.random.default_rng(seed)
    shadow(ctx, x, 120, 0.15)
    for i in range(11):
        ang = -math.pi / 2 + rng.uniform(-1.0, 1.0)
        ln = h * rng.uniform(0.55, 1.0)
        ex = x + math.cos(ang) * ln * 0.75
        ey = FLOOR - 90 + math.sin(ang) * ln
        ctx.move_to(x, FLOOR - 90)
        ctx.curve_to(x + (ex - x) * 0.2, FLOOR - 90 - ln * 0.5, ex - (ex - x) * 0.1, ey + 30, ex, ey)
        ctx.set_line_width(3)
        ctx.set_source_rgba(*hexrgb(leaf))
        ctx.stroke()
        # hoja alargada
        ctx.save()
        ctx.translate(ex, ey)
        ctx.rotate(ang + math.pi / 2 + rng.uniform(-0.3, 0.3))
        ctx.scale(1, 2.6)
        ctx.arc(0, 0, 13, 0, 2 * math.pi)
        ctx.restore()
        fill(ctx, leaf if i % 2 else leaf2)
    # maceta
    ctx.move_to(x - 46, FLOOR - 96)
    ctx.line_to(x + 46, FLOOR - 96)
    ctx.line_to(x + 36, FLOOR)
    ctx.line_to(x - 36, FLOOR)
    ctx.close_path()
    fill(ctx, pot)
    ctx.rectangle(x - 46, FLOOR - 96, 92, 8)
    fill(ctx, '#000000', 0.08)


def armchair(ctx, x, fabric, wood):
    shadow(ctx, x + 90, 200, 0.18)
    for lx in (x + 16, x + 150):
        ctx.move_to(lx, FLOOR - 40)
        ctx.line_to(lx + 8, FLOOR - 40)
        ctx.line_to(lx + (14 if lx > x + 50 else -6), FLOOR)
        ctx.line_to(lx + (8 if lx > x + 50 else -12), FLOOR)
        ctx.close_path()
        fill(ctx, wood)
    rrect(ctx, x + 130, FLOOR - 210, 50, 180, 18)  # respaldo
    fill(ctx, fabric[1])
    rrect(ctx, x, FLOOR - 92, 180, 56, 14)  # asiento
    fill(ctx, fabric[0])
    rrect(ctx, x - 6, FLOOR - 128, 40, 92, 12)  # brazo
    fill(ctx, fabric[1])


def sofa(ctx, x, w, fabric, wood):
    shadow(ctx, x + w / 2, w + 60, 0.2)
    for lx in (x + 20, x + w - 28):
        ctx.rectangle(lx, FLOOR - 22, 8, 22)
        fill(ctx, wood)
    rrect(ctx, x, FLOOR - 190, w, 110, 16)
    fill(ctx, fabric[1])
    rrect(ctx, x - 4, FLOOR - 100, w + 8, 80, 14)
    fill(ctx, fabric[0])
    for i in range(3):
        rrect(ctx, x + 20 + i * (w - 40) / 3 + 4, FLOOR - 170, (w - 40) / 3 - 8, 78, 14)
        fill(ctx, fabric[2] if i == 1 else fabric[0])
    rrect(ctx, x - 26, FLOOR - 140, 44, 120, 14)
    fill(ctx, fabric[1])
    rrect(ctx, x + w - 18, FLOOR - 140, 44, 120, 14)
    fill(ctx, fabric[1])


def tub(ctx, x, w, color, water):
    shadow(ctx, x + w / 2, w + 30, 0.2)
    top = FLOOR - 150
    ctx.move_to(x, top)
    ctx.curve_to(x + 4, FLOOR - 20, x + w * 0.2, FLOOR - 4, x + w * 0.5, FLOOR - 4)
    ctx.curve_to(x + w * 0.8, FLOOR - 4, x + w - 4, FLOOR - 20, x + w, top + 18)
    ctx.line_to(x, top)
    ctx.close_path()
    ctx.set_source(vgrad(top, FLOOR, [(0, color[0]), (1, color[1])]))
    ctx.fill()
    # borde superior y agua
    ctx.move_to(x - 4, top - 2)
    ctx.line_to(x + w + 4, top + 16)
    ctx.set_line_width(6)
    ctx.set_source_rgba(*hexrgb('#fbf9f5'))
    ctx.stroke()
    ctx.move_to(x + 14, top + 12)
    ctx.line_to(x + w - 14, top + 26)
    ctx.set_line_width(3)
    ctx.set_source_rgba(*hexrgb(water, 0.8))
    ctx.stroke()
    # grifería
    ctx.rectangle(x + w + 30, FLOOR - 200, 6, 200)
    fill(ctx, '#1e1d1b')
    ctx.move_to(x + w + 33, FLOOR - 198)
    ctx.curve_to(x + w + 33, FLOOR - 230, x + w - 10, FLOOR - 230, x + w - 14, FLOOR - 196)
    ctx.set_line_width(6)
    ctx.set_source_rgba(*hexrgb('#1e1d1b'))
    ctx.stroke()


def coffee_table(ctx, x, w, wood, top_col):
    shadow(ctx, x + w / 2, w + 10, 0.14)
    ctx.rectangle(x + w / 2 - 5, FLOOR - 74, 10, 74)
    fill(ctx, wood)
    rrect(ctx, x, FLOOR - 82, w, 12, 6)
    fill(ctx, top_col)
    # libro y cuenco
    ctx.rectangle(x + 18, FLOOR - 94, 56, 12)
    fill(ctx, '#8c5a2b')
    ctx.arc(x + w - 40, FLOOR - 82, 18, math.pi, 2 * math.pi)
    fill(ctx, '#e9e2d6')


def framed_print(ctx, x, y, w, h):
    ctx.rectangle(x - 6, y - 6, w + 12, h + 12)
    fill(ctx, '#2a2724')
    ctx.rectangle(x, y, w, h)
    fill(ctx, '#f5f1ea')
    m = 14
    ctx.rectangle(x + m, y + h * 0.62, w - 2 * m, 1.6)
    fill(ctx, '#1e1d1b')
    ctx.arc(x + w / 2, y + h * 0.62, 13, math.pi, 2 * math.pi)
    fill(ctx, '#8c5a2b')


def pendant(ctx, x, drop, lit):
    ctx.rectangle(x - 1, 0, 2, drop)
    fill(ctx, '#1e1d1b')
    if lit:
        g = cairo.RadialGradient(x, drop + 18, 4, x, drop + 18, 260)
        g.add_color_stop_rgba(0, *hexrgb('#ffd9a0', 0.35))
        g.add_color_stop_rgba(1, *hexrgb('#ffd9a0', 0))
        ctx.arc(x, drop + 18, 260, 0, 2 * math.pi)
        ctx.set_source(g)
        ctx.fill()
    ctx.arc(x, drop + 22, 26, math.pi, 2 * math.pi)
    fill(ctx, '#8c5a2b')
    ctx.rectangle(x - 26, drop + 20, 52, 3)
    fill(ctx, '#fff2dc' if lit else '#efe3d4')


# ---------------------------------------------------------------- escenas

def sencilla(ctx):
    room_shell(ctx, '#f4efe7', '#ece5da', '#d9cdb9', '#c9bba4')
    scene = dict(horizon=400, sky=[(0, '#dfe6e6'), (0.7, '#f3ece2'), (1, '#f7e7d2')],
                 sea=[(0, '#7d9696'), (1, '#45605f')], sun_r=40, sun_dy=4,
                 sun_cols=('#e9b47a', '#c98b4c'), glow='#fbe3c4', sun_x=780)
    window(ctx, 420, 120, 560, 440, False, scene)
    light_on_floor(ctx, 440, 520, '#fff3df', 0.55)
    curtain(ctx, 990, 104, 110, FLOOR - 14, '#f8f4ee', 0.9)
    nightstand(ctx, 34)
    bed(ctx, 160, 520, 150, 260, '#f8f5ef', ('#fbf9f5', '#e7e0d3'), None,
        [(150, 46, '#fbf9f5')], '#7a5a3e')
    plant(ctx, 1150, 300, seed=4)


def doble(ctx):
    room_shell(ctx, '#f3ece1', '#e9e0d1', '#d4c3a8', '#c2ae8f')
    scene = dict(horizon=420, sky=[(0, '#e8d6c0'), (0.6, '#f2d3ad'), (1, '#f6c58d')],
                 sea=[(0, '#6f7f7a'), (1, '#3b4f50')], sun_r=58, sun_dy=8,
                 sun_cols=('#e8a058', '#b66a2c'), glow='#ffd2a0', sun_x=820)
    window(ctx, 300, 110, 800, 460, False, scene, mullion=True)
    light_on_floor(ctx, 320, 760, '#ffe3bd', 0.6)
    curtain(ctx, 1110, 94, 90, FLOOR - 14, '#f7efe4', 0.92)
    framed_print(ctx, 64, 240, 130, 170)
    nightstand(ctx, 64, lit=True)
    bed(ctx, 210, 640, 172, 300, '#f8f5ef', ('#fbf9f5', '#e4dccd'), '#8c5a2b',
        [(170, 56, '#fbf9f5'), (160, 50, '#efe3d4')], '#5e4330')


def suite(ctx):
    room_shell(ctx, '#eee6da', '#e2d7c7', '#cdbb9f', '#b5a184')
    scene = dict(horizon=440, sky=[(0, '#56687a'), (0.45, '#b99a9a'), (0.8, '#e6b38f'), (1, '#f0c08a')],
                 sea=[(0, '#4b5a63'), (1, '#263239')], sun_r=50, sun_dy=26,
                 sun_cols=('#f0a868', '#c4703a'), glow='#ffbf86', sun_x=600)
    window(ctx, 340, 70, 520, 520, True, scene)
    light_on_floor(ctx, 360, 480, '#ffd6a8', 0.4)
    pendant(ctx, 600, 150, True)
    sofa(ctx, 46, 330, ('#e3d8c6', '#d6c8b2', '#8c5a2b'), '#3e2e22')
    coffee_table(ctx, 400, 170, '#3e2e22', '#2a2724')
    tub(ctx, 760, 290, ('#fbf9f5', '#e6dfd3'), '#8fb0b2')
    plant(ctx, 1150, 380, leaf='#4f5f4c', leaf2='#6a7c63', seed=9)


def grain_and_save(surface, path):
    buf = surface.get_data()
    img = np.ndarray((H, W, 4), np.uint8, buf)[:, :, :3].copy()  # BGRA → BGR
    rng = np.random.default_rng(1)
    noise = rng.normal(0, 5.5, (H, W)).astype(np.int16)
    out = np.clip(img.astype(np.int16) + noise[:, :, None], 0, 255).astype(np.uint8)
    cv2.imwrite(path, out, [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])


if __name__ == '__main__':
    outdir = sys.argv[1]
    for name, fn in (('sencilla', sencilla), ('doble', doble), ('suite', suite)):
        s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        c = cairo.Context(s)
        c.set_antialias(cairo.ANTIALIAS_BEST)
        fn(c)
        s.flush()
        grain_and_save(s, f'{outdir}/{name}.jpg')
        print(name, 'ok')
