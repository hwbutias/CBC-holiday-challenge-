"""Builds a stylised Balme Library miniature in Blender and renders it with Cycles.

  pip install bpy
  python art/render.py <sky> <layer> <width> <samples> <out.png> [today]

sky: morning | afternoon | sunset | night     layer: all | model | palms
today: which window is open (1-6). Lower numbers get blinds, higher ones stay shuttered.
Also writes windows.json: the corners of each window in the picture, from 0 to 1.
"""
import bpy, sys, math, random, json, os
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

WIDE = 1.26  # extra room at the sides so the shadow can fade out
SKY, LAYER, W, SPP, OUT = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
TODAY = int(sys.argv[6]) if len(sys.argv) > 6 else 4
random.seed(7)
NIGHT = SKY == 'night'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
root = sc.collection
palms = bpy.data.collections.new('palms'); root.children.link(palms)

# ---------- materials ----------
def lin(h):
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)

def mat(name, a, b=None, scale=6, rough=.7, bump=0, bscale=40, vary=0, emit=0, trans=0, coat=0, metal=0):
    """Principled material: colour a..b by noise, optional per-object variation and bump."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = n['Principled BSDF']; p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    geo = n.new('ShaderNodeNewGeometry')
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = scale; ns.inputs['Detail'].default_value = 5
    l.new(geo.outputs['Position'], ns.inputs['Vector'])
    ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .32; ramp.color_ramp.elements[1].position = .68
    ramp.color_ramp.elements[0].color = lin(a); ramp.color_ramp.elements[1].color = lin(b or a)
    l.new(ns.outputs['Fac'], ramp.inputs['Fac'])
    col = ramp.outputs['Color']
    if vary:
        oi = n.new('ShaderNodeObjectInfo'); hs = n.new('ShaderNodeHueSaturation')
        mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - vary; mr.inputs['To Max'].default_value = 1 + vary
        l.new(oi.outputs['Random'], mr.inputs['Value']); l.new(mr.outputs['Result'], hs.inputs['Value']); l.new(col, hs.inputs['Color']); col = hs.outputs['Color']
    l.new(col, p.inputs['Base Color'])
    if bump:
        nb = n.new('ShaderNodeTexNoise'); nb.inputs['Scale'].default_value = bscale; nb.inputs['Detail'].default_value = 4
        l.new(geo.outputs['Position'], nb.inputs['Vector'])
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .03
        l.new(nb.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], p.inputs['Normal'])
    if emit:
        l.new(col, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = emit
    if trans:
        tr = n.new('ShaderNodeBsdfTranslucent'); l.new(col, tr.inputs['Color'])
        mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = trans
        l.new(p.outputs[0], mx.inputs[1]); l.new(tr.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], n['Material Output'].inputs['Surface'])
    return m

M = dict(
    wall=mat('wall', 'f3e6cd', 'faf1de', 2.2, .85, .35, 55), trim=mat('trim', 'fffaf0', None, 4, .6, .1),
    plinth=mat('plinth', 'b9a68c', 'cdbca2', 5, .9, .5, 30),
    tile=mat('tile', '9c4024', 'cc6c42', 1.7, .72, .3, 45, vary=.28), under=mat('under', '6e2a1b', None, 4, .9),
    navy=mat('navy', '1c3260', '27427c', 5, .42, .12, 60, coat=.25), wood=mat('wood', '4a2814', '7a4a28', 1.6, .4, .15, 25, coat=.4),
    grass=mat('grass', '4f7d36', '7aa04a', 1.1, .95, .5, 30), blade=mat('blade', '5d8d3c', '8fb552', 1.4, .8, trans=.3),
    leaf=mat('leaf', '2f6a35', '4f8f42', 1.6, .55, trans=.3), leaf2=mat('leaf2', '3f7d3a', '7da84a', 1.8, .6, trans=.3),
    frond=mat('frond', '3b7a35', '6da044', 1.2, .45, trans=.35), trunk=mat('trunk', '8a6743', 'b08c62', 7, .9, .7, 22),
    stone=mat('stone', 'cdbfa6', 'e3d8c2', 3, .9, .4, 30, vary=.08), soil=mat('soil', '5a3a24', '7a5233', 4, .95, .6, 18),
    blind=mat('blind', 'c3cddb', 'd3dbe6', 3, .8, .1, 60), room=mat('room', 'ff9a2e', None, 3, .8, emit=(2.6 if NIGHT else 1.7)),
    skin=mat('skin', '4a2a1d', None, 3, .5), hair=mat('hair', '15100f', None, 3, .8), shirt=mat('shirt', '2c5f8a', None, 3, .8),
    dark=mat('dark', '1b2130', None, 3, .4), flower=mat('flower', 'e2502f', 'f08a4b', 3, .6, trans=.3), pink=mat('pink', 'd23b77', 'e8659a', 3, .6, trans=.3),
    lamp=mat('lamp', 'fff0c8', None, 3, .5, emit=(14 if NIGHT else .6)), brass=mat('brass', 'b98a3e', None, 3, .3, metal=1))
w = bpy.data.materials.new('water'); w.use_nodes = True; M['water'] = w
p = w.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = lin('3d8c93'); p.inputs['Roughness'].default_value = .06; p.inputs['Coat Weight'].default_value = .6
nt = w.node_tree; nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12
nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], p.inputs['Normal'])

# ---------- geometry helpers ----------
def add(name, verts, faces, m, smooth=False, col=root, matrix=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); me.materials.append(M[m]); col.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if matrix: o.matrix_world = matrix
    return o

def bevel(o, r, seg=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = r; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); return o

BOX = [(1, 3, 2, 0), (6, 7, 5, 4), (4, 5, 1, 0), (3, 7, 6, 2), (2, 6, 4, 0), (5, 7, 3, 1)]  # outward normals, needed by cut()
def box(x0, x1, y0, y1, z0, z1, m, r=.02, matrix=None, col=root):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    o = add('box', v, BOX, m, col=col, matrix=matrix)
    return bevel(o, r) if r else o

def cyl(a, b, r0, r1, m, n=20, col=root):
    a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('Z', 'Y').to_matrix()
    v = [a + q @ Vector((math.cos(t) * r0, math.sin(t) * r0, 0)) for t in [i / n * math.tau for i in range(n)]]
    v += [b + q @ Vector((math.cos(t) * r1, math.sin(t) * r1, 0)) for t in [i / n * math.tau for i in range(n)]]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    o = add('cyl', v, f, m, col=col)
    for q in o.data.polygons: q.use_smooth = len(q.vertices) == 4
    return o

def ball(c, r, m, s=(1, 1, 1), col=root, n=24):
    v, f = [], []; h = n // 2
    for i in range(h + 1):
        for j in range(n):
            t, u = math.pi * i / h, math.tau * j / n
            v.append((c[0] + r * s[0] * math.sin(t) * math.cos(u), c[1] + r * s[1] * math.sin(t) * math.sin(u), c[2] + r * s[2] * math.cos(t)))
    for i in range(h):
        for j in range(n): f.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
    return add('ball', v, f, m, True, col)

def cut(o, cutters):
    for c in cutters:
        md = o.modifiers.new('c', 'BOOLEAN'); md.object = c; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'
        c.hide_render = True

# ---------- roofs: every tile is its own object ----------
def tile_mesh(wd=.27, ln=.44):
    v, f, n = [], [], 7
    for k, (y, s, lift) in enumerate(((0, 1, .035), (ln, .86, 0))):
        for t in (0, .028):
            for i in range(n):
                a = math.pi * i / (n - 1); r = wd / 2 * s + t
                v.append((-math.cos(a) * r, y, math.sin(a) * r * .62 + lift))
    for i in range(n - 1):
        f += [(n + i, n + i + 1, 3 * n + i + 1, 3 * n + i), (i, 2 * n + i, 2 * n + i + 1, i + 1), (i, i + 1, n + i + 1, n + i)]
    f += [(0, n, 3 * n, 2 * n), (n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1)]
    me = bpy.data.meshes.new('tile'); me.from_pydata(v, [], f); me.materials.append(M['tile']); me.polygons.foreach_set('use_smooth', [True] * len(f)); return me
TILE = tile_mesh(); SMALL = tile_mesh(.15, .25)

def tiled(e0, e1, r0, r1, me=TILE, wd=.27, ln=.36):
    """Cover the slope between eave e0-e1 and ridge r0-r1."""
    e0, e1, r0, r1 = map(Vector, (e0, e1, r0, r1)); u = (e1 - e0).normalized()
    v = (r0 - e0) - u * (r0 - e0).dot(u); H = v.length; v.normalize(); nrm = u.cross(v)
    if nrm.z < 0: nrm = -nrm; u = -u; e0, e1, r0, r1 = e1, e0, r1, r0
    for k in range(int(H / ln) + 1):
        t = min(1, k * ln / H); a, b = e0.lerp(r0, t), e1.lerp(r1, t); L = (b - a).length; n = int(L / wd)
        for i in range(n):
            c = a + u * ((L - n * wd) / 2 + (i + .5) * wd) + nrm * (.03 + random.uniform(-.006, .008)) - v * .06
            o = bpy.data.objects.new('t', me); root.objects.link(o)
            o.matrix_world = Matrix.Translation(c) @ Matrix((u, v, nrm)).transposed().to_4x4() @ Matrix.Rotation(random.uniform(-.03, .03), 4, 'Z')

def hip(x0, x1, y0, y1, z0, x2, x3, y2, z1, me=TILE, wd=.27, ln=.36):
    A, B, C, D = (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0); P, Q = (x2, y2, z1), (x3, y2, z1)
    add('roof', [A, B, C, D, P, Q], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], 'under')
    tiled(A, B, P, Q, me, wd, ln); tiled(B, C, Q, Q, me, wd, ln); tiled(D, A, P, P, me, wd, ln)
    r = wd * .42
    for a, b in ((P, Q), (A, P), (B, Q), (C, Q), (D, P)):
        a, b = Vector(a), Vector(b); L = (b - a).length
        if L < .05: continue
        n = max(1, int(L / (ln * 1.1)))
        for i in range(n): cyl(a.lerp(b, i / n) + Vector((0, 0, .06)), a.lerp(b, min(1, (i + 1.12) / n)) + Vector((0, 0, .05)), r * 1.08, r * .9, 'tile', 14)

# ---------- the desk-top base ----------
def slab(hx, hy, z0, z1, rad, m, r):
    v = [];
    for cx, cy, s in ((hx - rad, hy - rad, 0), (-hx + rad, hy - rad, 1), (-hx + rad, -hy + rad, 2), (hx - rad, -hy + rad, 3)):
        for i in range(13): a = (s + i / 12) * math.pi / 2; v.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    n = len(v); return bevel(add('slab', [(x, y, z0) for x, y in v] + [(x, y, z1) for x, y in v], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m), r, 4)
HX, HY = 6.25, 4.3
slab(HX + .22, HY + .22, -.95, -.38, 1.1, 'wood', .1)
slab(HX, HY, -.4, -.1, 1, 'soil', .03)
slab(HX, HY, -.12, .02, 1, 'grass', .06)

# ---------- walls ----------
WC, WHW, WY, WH = 4.0, 1.38, -1.6, 3.55             # wings: centre, half width, front, eaves height
TX, TY, TH = 1.5, -1.25, 5.42                       # tower body
def prism(x, hw, y0, y1, z0, z1, m):
    return add('gable', [(x - hw, y0, z0), (x + hw, y0, z0), (x, y0, z1), (x - hw, y1, z0), (x + hw, y1, z0), (x, y1, z1)], [(0, 1, 2), (4, 3, 5), (1, 4, 5, 2), (3, 0, 2, 5), (0, 3, 4, 1)], m)
link = box(-2.8, 2.8, -.55, 2.0, 0, 3.3, 'wall', .02); tower = box(-TX, TX, TY, 2.1, 0, TH, 'wall', .03)
wings = {sg: box(sg * WC - WHW, sg * WC + WHW, WY, 2.3, 0, WH, 'wall', .03) for sg in (-1, 1)}
cuts = {-1: [], 1: [], 0: []}
for sg in (-1, 1):
    x = sg * WC
    prism(x, WHW, WY + .01, 2.29, WH - .01, WH + 1.17, 'wall'); box(x - WHW - .07, x + WHW + .07, WY - .07, 2.35, 0, .26, 'plinth', .03)
    box(x - WHW - .04, x + WHW + .04, WY - .05, 2.32, 1.83, 1.92, 'trim', .015)
    cyl((x, WY - .05, WH + .42), (x, WY + .1, WH + .42), .2, .2, 'trim', 32); cyl((x, WY - .065, WH + .42), (x, WY, WH + .42), .13, .13, 'dark', 32)
    ex, ez, y0, y1, rz = WHW + .3, WH - .22, WY - .3, 2.55, WH + 1.3
    for d in (-1, 1):
        a, b = (x + d * ex, y0, ez), (x + d * ex, y1, ez); c, e = (x, y0, rz), (x, y1, rz)
        add('under', [a, b, e, c, *[(q[0], q[1], q[2] - .1) for q in (a, b, e, c)]], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'under'); tiled(a, b, c, e)
    for i in range(10): cyl((x, y0 + i * .285 - .02, rz + .07), (x, y0 + i * .285 + .31, rz + .055), .13, .11, 'tile', 14)
box(-TX - .07, TX + .07, TY - .07, 2.1, 0, .26, 'plinth', .03); box(-TX - .07, TX + .07, TY - .08, 2.15, TH - .12, TH, 'trim', .02)
box(-TX - .04, TX + .04, TY - .05, 2.1, 4.9, 4.98, 'trim', .015)
for sx in (-TX, TX): box(sx - .09, sx + .09, TY - .05, TY + .12, 0, TH, 'trim', .02)

# ---------- small windows, arcades ----------
def arch(x, y, z0, wd, hh, dp=.5):
    """Cutters for a round-headed opening."""
    return [box(x - wd, x + wd, y - dp, y + dp, z0, z0 + hh, 'trim', 0), cyl((x, y - dp, z0 + hh), (x, y + dp, z0 + hh), wd, wd, 'trim', 28)]
M['pane'] = mat('pane', '3a2a22' if not NIGHT else 'ffb04a', None, 3, .25, emit=(1.6 if NIGHT else 0), coat=.6)
lk = []
for sg in (-1, 1):
    for k in (1.86, 2.32): x = sg * k; lk += arch(x, -.55, 2.42, .15, .3, .14); box(x - .17, x + .17, -.45, -.43, 2.4, 2.95, 'pane', 0); box(x - .012, x + .012, -.47, -.45, 2.4, 2.9, 'wood', 0)
    # arcade in front of the link, under a lean-to roof
    a = box(min(sg * 1.45, sg * 2.7), max(sg * 1.45, sg * 2.7), -1.12, -.94, 0, 1.62, 'wall', .015); c = []
    for k in (1.8, 2.34): c += arch(sg * k, -1.03, .3, .2, .72, .3)
    cut(a, c)
    for k in (1.53, 2.07, 2.61): cyl((sg * k, -1.16, .26), (sg * k, -1.16, 1.0), .05, .042, 'trim', 18); box(sg * k - .075, sg * k + .075, -1.23, -1.08, 1.0, 1.07, 'trim', .01); box(sg * k - .075, sg * k + .075, -1.23, -1.08, .2, .27, 'trim', .01)
    box(min(sg * 1.5, sg * 2.65), max(sg * 1.5, sg * 2.65), -.6, -.56, .3, 1.35, 'pane', 0)
    e = [(sg * 1.4, -1.34, 1.6), (sg * 2.72, -1.34, 1.6), (sg * 2.72, -.55, 2.08), (sg * 1.4, -.55, 2.08)]; add('under', e, [(0, 1, 2, 3)], 'under'); tiled(e[0], e[1], e[3], e[2], SMALL, .15, .2)
    e = [(sg * 1.4, -.85, 3.22), (sg * 2.9, -.85, 3.22), (sg * 2.9, .75, 4.1), (sg * 1.4, .75, 4.1)]; add('under', e, [(0, 1, 2, 3)], 'under'); tiled(e[0], e[1], e[3], e[2])
cut(link, lk)
for i in range(7): x = (i - 3) * .3; cuts[0].append(box(x - .11, x + .11, TY - .3, TY + .12, 5.03, 5.27, 'trim', 0)); box(x - .12, x + .12, TY + .06, TY + .08, 5.0, 5.3, 'pane', 0)

# ---------- the six challenge windows ----------
corners = {}
def shutter(hx, y, z0, ww, hh, ang):
    """One louvred leaf hinged at hx. ww may be negative to open the other way."""
    T = Matrix.Translation((hx, y, z0)) @ Matrix.Rotation(ang, 4, 'Z'); s = 1 if ww > 0 else -1; a = abs(ww)
    def b(x0, x1, y0, y1, za, zb, r=.008, tilt=0):
        x0, x1 = sorted((x0 * s, x1 * s)); m = T
        if tilt: c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (za + zb) / 2)); m = T @ Matrix.Translation(c) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Translation(-c)
        box(x0, x1, y0, y1, za, zb, 'navy', r, m)
    b(0, .08, -.07, 0, 0, hh); b(a - .08, a, -.07, 0, 0, hh); b(.08, a - .08, -.07, 0, 0, .08); b(.08, a - .08, -.07, 0, hh - .08, hh)
    n = 8
    for i in range(n): z = .1 + (hh - .2) * (i + .5) / n; b(.07, a - .07, -.075, -.005, z - .011, z + .011, .004, .75)
hw, hh = .96, 1.08
PLACE = {1: (-WC, 2.12, WY, -1), 2: (0, 3.72, TY, 0), 3: (WC, 2.12, WY, 1), 4: (-WC, .5, WY, -1), 5: (0, 2.5, TY, 0), 6: (WC, .5, WY, 1)}
for n, (x, z0, f, part) in PLACE.items():
    z1 = z0 + hh
    cuts[part].append(box(x - hw, x + hw, f - .5, f + (1.5 if n == TODAY else .3), z0, z1, 'trim', 0))
    for a in ((x - hw - .08, x + hw + .08, z1, z1 + .09), (x - hw - .08, x - hw, z0, z1), (x + hw, x + hw + .08, z0, z1)): box(a[0], a[1], f - .05, f + .06, a[2], a[3], 'trim', .015)
    box(x - hw - .13, x + hw + .13, f - .15, f + .05, z0 - .09, z0, 'trim', .02)
    yy = f + .1
    if n < TODAY:
        yy = f + .13; box(x - hw, x + hw, yy, yy + .03, z0, z1, 'blind', 0); cyl((x - hw, yy - .02, z0 + .05), (x + hw, yy - .02, z0 + .05), .022, .022, 'trim', 10)
        for xx in (x - hw + .03, x + hw - .03): box(xx - .03, xx + .03, f + .03, f + .12, z0, z1, 'navy', .008)
        for zz in (z0 + .025, z1 - .025): box(x - hw, x + hw, f + .03, f + .12, zz - .025, zz + .025, 'navy', .008)
    elif n > TODAY:
        shutter(x - hw + .01, yy, z0, hw - .015, hh, 0); shutter(x + hw - .01, yy, z0, -(hw - .015), hh, 0)
        yy = f - .05; box(x - .66, x + .66, yy, yy + .06, z0 + .29, z0 + .8, 'trim', .03)
    else:
        shutter(x - hw, f - .03, z0, -.62, hh, math.radians(42)); shutter(x + hw, f - .03, z0, .62, hh, math.radians(-42))
        yy = f + .5
        box(x - hw, x + hw, f + 1.3, f + 1.4, z0, z1, 'room', 0); box(x - hw, x + hw, f + .3, f + 1.4, z0, z0 + .04, 'wood', 0)
        for i in range(9): h = random.uniform(.17, .26); box(x + .02 + i * .1, x + .1 + i * .1, f + 1.12, f + 1.28, z0 + .74, z0 + .74 + h, ('navy', 'flower', 'trim', 'leaf')[i % 4], .004)
        box(x, x + hw, f + 1.08, f + 1.3, z0 + .7, z0 + .74, 'wood', .005)                                          # a shelf of books
        L = bpy.data.lights.new('room', 'AREA'); L.energy = 95 if NIGHT else 62; L.color = (1, .56, .2); L.size = 1.3
        lo = bpy.data.objects.new('room', L); lo.location = (x, f + .7, z1 - .03); root.objects.link(lo)
        box(x - hw, x + hw, f + .02, f + .42, z0 + .02, z0 + .08, 'wood', .015)                                     # desk
        px = x + .47; ball((px, f + .62, z0 + .22), .31, 'shirt', (1, .7, 1.05)); ball((px, f + .56, z0 + .68), .185, 'skin', (.95, .95, 1.08)); ball((px, f + .61, z0 + .75), .19, 'hair', (1, 1, .85))
        for d in (-1, 1): cyl((px + d * .27, f + .5, z0 + .34), (px - .16 + d * .1, f + .22, z0 + .14), .065, .05, 'skin', 12)
        lx = px - .2; box(lx - .24, lx + .24, f + .06, f + .3, z0 + .08, z0 + .1, 'dark', .006)
        box(-.24, .24, -.012, .012, 0, .3, 'dark', .008, Matrix.Translation((lx, f + .06, z0 + .09)) @ Matrix.Rotation(.2, 4, 'X'))
    corners[n] = [(x - hw, yy, z1), (x + hw, yy, z1), (x + hw, yy, z0), (x - hw, yy, z0)]
for k in (-1, 1): cut(wings[k], cuts[k])

# ---------- entrance ----------
PY = -2.02
porch = box(-1.36, 1.36, PY, -1.2, 0, 1.86, 'wall', .02); box(-1.42, 1.42, PY - .06, -1.2, 0, .24, 'plinth', .02); box(-1.42, 1.42, PY - .06, -1.2, 1.79, 1.87, 'trim', .015)
door = arch(0, PY, .0, .37, .92, .62); cut(porch, door); cuts[0].append(box(-.37, .37, -1.5, -.95, .24, 1.2, 'trim', 0))
for i in range(15): a = math.pi * (i + .5) / 15; box(-.047, .047, PY - .05, PY + .05, .37, .47 + (.04 if i == 7 else 0), 'trim', .008, Matrix.Translation((0, 0, .92)) @ Matrix.Rotation(math.pi / 2 - a, 4, 'Y'))
for d in (-1, 1):
    box(d * .415 - .045, d * .415 + .045, PY - .05, PY + .05, .24, .95, 'trim', .01)
    for k in (.62, 1.2): cyl((d * k, PY - .13, .28), (d * k, PY - .13, 1.38), .075, .06, 'trim', 24); box(d * k - .11, d * k + .11, PY - .24, PY - .02, 1.38, 1.47, 'trim', .012); box(d * k - .11, d * k + .11, PY - .24, PY - .02, .2, .29, 'trim', .012)
    box(d * .91 - .15, d * .91 + .15, PY - .012, PY + .02, .62, 1.2, 'navy', .01); box(d * .3 - .14, d * .3 + .1, -1.5, -1.46, .24, 1.18, 'wood', .01)
box(-1.4, 1.4, PY - .24, PY, 1.47, 1.53, 'trim', .012); box(-.5, .5, -1.42, -1.4, .2, 1.4, 'pane', 0)
e = [(-1.55, PY - .3, 1.9), (1.55, PY - .3, 1.9), (1.45, -1.2, 2.34), (-1.45, -1.2, 2.34)]; add('under', e, [(0, 1, 2, 3)], 'under'); tiled(e[0], e[1], e[3], e[2], SMALL, .15, .2)
SERIF = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf') if os.path.exists(f)), None)
c = bpy.data.curves.new('sign', 'FONT'); c.body = 'THE BALME LIBRARY'; c.size = .205; c.extrude = .02; c.space_character = 1.08; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.materials.append(M['dark'])
if SERIF: c.font = bpy.data.fonts.load(SERIF)
o = bpy.data.objects.new('sign', c); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, PY - .025, 1.66); root.objects.link(o)
for i in range(3): box(-.95 + i * .1, .95 - i * .1, PY - .62 + i * .15, PY + .1, 0, .08 * (i + 1), 'stone', .015)
cut(tower, cuts[0])

# ---------- the stepped clock tower ----------
hip(-TX - .42, TX + .42, TY - .42, 2.5, TH, -.55, .55, .45, TH + 1.12)
CYM = .3
def stage(h, z0, z1): return box(-h, h, CYM - h, CYM + h, z0, z1, 'wall', .02), box(-h - .06, h + .06, CYM - h - .06, CYM + h + .06, z1 - .08, z1, 'trim', .012)
s2, _ = stage(.82, TH + .6, TH + 1.42); c = []
for i in range(3): x = (i - 1) * .36; c.append(box(x - .13, x + .13, CYM - 1.1, CYM - .72, TH + 1.02, TH + 1.28, 'trim', 0)); box(x - .14, x + .14, CYM - .76, CYM - .74, TH + 1.0, TH + 1.3, 'pane', 0)
cut(s2, c); hip(-1.06, 1.06, CYM - 1.06, CYM + 1.06, TH + 1.42, -.3, .3, CYM, TH + 2.0, SMALL, .15, .2)
KZ = TH + 1.78; stage(.52, KZ - .1, KZ + 1.2)
for d in (-.68, .68):
    for t in [i / 8 for i in range(9)]: q = -.68 + 1.36 * t; cyl((q, CYM + d, KZ - .06), (q, CYM + d, KZ + .15), .014, .014, 'dark', 8); cyl((d, CYM + q, KZ - .06), (d, CYM + q, KZ + .15), .014, .014, 'dark', 8)
    cyl((-.68, CYM + d, KZ + .15), (.68, CYM + d, KZ + .15), .02, .02, 'dark', 8); cyl((d, CYM - .68, KZ + .15), (d, CYM + .68, KZ + .15), .02, .02, 'dark', 8)
box(-.72, .72, CYM - .72, CYM + .72, KZ - .1, KZ - .05, 'trim', .01)
M['face'] = mat('face', 'fffaf0', None, 3, .5, emit=(1.5 if NIGHT else 0)); cz, cy_ = KZ + .68, CYM - .52
cyl((0, cy_ - .05, cz), (0, cy_ + .05, cz), .4, .4, 'dark', 48); cyl((0, cy_ - .06, cz), (0, cy_, cz), .36, .36, 'face', 48)
for i in range(12): a = i / 12 * math.tau; q = Vector((math.sin(a), 0, math.cos(a))); cyl(q * .27 + Vector((0, cy_ - .068, cz)), q * .33 + Vector((0, cy_ - .068, cz)), .016, .016, 'dark', 8)
# the hands are drawn by the site, so the clock can show the real time in Ghana
corners['clock'] = [(-.36, cy_ - .07, cz + .36), (.36, cy_ - .07, cz + .36), (.36, cy_ - .07, cz - .36), (-.36, cy_ - .07, cz - .36)]
hip(-.68, .68, CYM - .68, CYM + .68, KZ + 1.2, -.12, .12, CYM, KZ + 1.56, SMALL, .15, .2)
lan, _ = stage(.3, KZ + 1.4, KZ + 2.0); c = arch(0, CYM - .3, KZ + 1.56, .11, .16, .12); cut(lan, c); box(-.13, .13, CYM - .22, CYM - .2, KZ + 1.52, KZ + 1.9, 'pane', 0)
hip(-.44, .44, CYM - .44, CYM + .44, KZ + 2.0, -.01, .01, CYM, KZ + 2.5, SMALL, .15, .2)
cyl((0, CYM, KZ + 2.45), (0, CYM, KZ + 3.0), .035, .008, 'brass'); ball((0, CYM, KZ + 2.56), .065, 'brass')

# ---------- forecourt: paving, pool, planters, lamps ----------
random.seed(11)
for i in range(11):
    for j in range(4): X, Y = -2.05 + i * .41, -4.0 + j * .41; box(X - .2, X + .2, Y - .2, Y + .2, 0, .035 + random.uniform(0, .008), 'stone', .008)
for i in range(29): X = -5.95 + i * .425; abs(X) > .95 and box(X - .205, X + .205, -2.34, -2.02, 0, .035 + random.uniform(0, .008), 'stone', .008)
for a in ((-1.4, 1.4, -3.92, -3.8), (-1.4, 1.4, -2.98, -2.86), (-1.4, -1.28, -3.9, -2.9), (1.28, 1.4, -3.9, -2.9)): box(*a, 0, .17, 'trim', .02)
box(-1.3, 1.3, -3.82, -2.95, .1, .13, 'water', 0); corners['pool'] = [(-1.27, -2.98, .135), (1.27, -2.98, .135), (1.27, -3.79, .135), (-1.27, -3.79, .135)]
M['brick'] = mat('brick', 'a98a5f', 'cbb083', 5, .9, .5, 24)
for sg in (-1, 1):
    x0, x1 = sorted((sg * 2.45, sg * 3.75)); box(x0, x1, -3.95, -2.85, 0, .3, 'brick', .02); box(x0 - .04, x1 + .04, -3.99, -2.81, .3, .36, 'stone', .015); box(x0 + .1, x1 - .1, -3.85, -2.95, .34, .37, 'soil', 0)
    X = sg * 1.72; cyl((X, -2.62, 0), (X, -2.62, 1.05), .032, .026, 'dark'); ball((X, -2.62, 1.14), .11, 'lamp'); cyl((X, -2.62, 1.22), (X, -2.62, 1.3), .1, .02, 'dark')
    if NIGHT:
        for loc, e in (((X, -2.8, 1.14), 22), ((sg * 2.05, -.85, 1.2), 7)): L = bpy.data.lights.new('l', 'POINT'); L.energy = e; L.color = (1, .72, .38); L.shadow_soft_size = .11; o = bpy.data.objects.new('l', L); o.location = loc; root.objects.link(o)

# ---------- plants ----------
def leaves(c, r, n, size, m, s=(1, 1, .8), col=root):
    v, f = [], []
    for _ in range(n):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
        if d.z < -.5: d.z = -d.z
        q = Vector((d.x * s[0], d.y * s[1], d.z * s[2])) * r * random.uniform(.78, 1.04) + Vector(c)
        nn = (d + Vector((random.gauss(0, .5), random.gauss(0, .5), random.gauss(0, .5) + .3))).normalized(); a = nn.orthogonal().normalized(); a.rotate(Matrix.Rotation(random.uniform(0, 6.28), 3, nn)); b = nn.cross(a); k = size * random.uniform(.7, 1.25)
        i = len(v); v += [q - a * k, q + b * k * .42 + nn * k * .12, q + a * k, q - b * k * .42 + nn * k * .12]; f.append((i, i + 1, i + 2, i + 3))
    return add('leaves', v, f, m, col=col)
def bush(x, y, r, m='leaf', bloom=None):
    ball((x, y, r * .55), r * .78, m, (1, 1, .85)); leaves((x, y, r * .55), r, int(900 * r), .085, m, (1, 1, .85))
    if bloom: leaves((x, y, r * .6), r * 1.05, 34, .07, bloom, (1, 1, .85))
for sg in (-1, 1):
    for i in range(7): bush(sg * (2.78 + i * .42), -1.86, .2, 'leaf2' if i % 2 else 'leaf', 'flower' if i % 3 == 0 else None)
    for i in range(3): bush(sg * (1.75 + i * .4), -1.42, .19, 'leaf', None)
    for i in range(4):
        for j in range(3): X, Y = sg * (2.65 + i * .3), -3.75 + j * .3; leaves((X, Y, .46), .17, 120, .055, 'leaf'); leaves((X, Y, .52), .17, 26, .05, ('flower', 'pink')[(i + j) % 2])
    bush(sg * 4.35, -3.55, .3, 'leaf2', 'pink' if sg > 0 else 'flower'); bush(sg * 5.75, .8, .36, 'leaf', 'flower'); bush(sg * 5.75, 1.9, .42, 'leaf2', None)
def tree(x, y, h, r):
    cyl((x, y, 0), (x + .1, y, h), .16, .09, 'trunk')
    for i in range(9):
        a = i * 2.4; d = r * (.62 if i else 0); c = (x + d * math.cos(a), y + d * math.sin(a), h + r * .45 * random.uniform(-.2, 1)); q = r * random.uniform(.55, .75)
        ball(c, q * .82, 'leaf' if i % 2 else 'leaf2', (1, 1, .85)); leaves(c, q, 520, .13, 'leaf' if i % 2 else 'leaf2')
for a in ((-4.4, 3.4, 3.3, 1.15), (4.4, 3.4, 3.3, 1.15), (-2.4, 3.5, 3.6, 1.0), (2.4, 3.5, 3.6, 1.0)): tree(*a)
for sg in (-1, 1):                                                                                  # small courtyard trees
    X, Y = sg * 5.35, -3.05; cyl((X, Y, 0), (X, Y, .75), .06, .045, 'trunk')
    for k in range(5): a = k * 1.257; e = (X + .32 * math.cos(a), Y + .32 * math.sin(a), 1.15 + .12 * (k % 2)); cyl((X, Y, .7), e, .035, .02, 'trunk', 10); leaves(e, .3, 170, .11, 'leaf2'); leaves((e[0], e[1], e[2] + .08), .28, 10, .06, 'trim')

def palm(x, y, h, lean, s, col):
    pts = [Vector((x + lean * (t ** 1.8), y - .12 * t, h * t)) for t in [i / 22 for i in range(23)]]
    for i in range(22): r = .17 - .085 * i / 22 + (.07 if i == 0 else 0); cyl(pts[i], pts[i + 1] + (pts[i + 1] - pts[i]) * .12, r * .92, r * 1.12, 'trunk', 14, col)
    top = pts[-1]
    for i in range(4): ball(top + Vector((.13 * math.cos(i * 1.6), .13 * math.sin(i * 1.6), -.1)), .1, 'trunk', col=col, n=12)
    v, f = [], []
    for k in range(17):
        az = k * 2.399; up = (.95 - k / 17 * 1.15); L = s * random.uniform(.9, 1.1); hd = Vector((math.cos(az), math.sin(az), 0)); side = Vector((-hd.y, hd.x, 0)); pr = None; pos = top.copy(); ang = up; N = 24
        for j in range(N):
            d = hd * math.cos(ang) + Vector((0, 0, math.sin(ang))); nxt = pos + d * L / N; t = j / N; nr = side.cross(d).normalized()
            if nr.z < 0: nr = -nr
            i0 = len(v); wdt = .028 * (1 - t) + .006; v += [pos - side * wdt, pos + side * wdt, nxt + side * wdt, nxt - side * wdt]; f.append((i0, i0 + 1, i0 + 2, i0 + 3))
            ll = s * .36 * math.sin(math.pi * min(1, t * .86 + .14)) ** .7
            for sg in (-1, 1):
                tip = pos + side * sg * ll * .84 + d * ll * .55 - nr * ll * (.32 + random.uniform(-.08, .12)); mid = pos.lerp(tip, .45) + nr * ll * .1; ww = d * .042 * s
                i0 = len(v); v += [pos - ww * .6, pos + ww * .6, mid + ww, tip, mid - ww]; f.append((i0, i0 + 1, i0 + 2, i0 + 3, i0 + 4))
            pos = nxt; ang -= (1.75 + .5 * k / 17) / N
    add('fronds', v, f, 'frond', col=col)
palm(-5.75, -.95, 4.3, -.2, 1.35, palms); palm(5.75, -1.0, 4.1, .2, 1.35, palms)
palm(-5.35, 2.7, 5.7, -.15, 1.45, root); palm(5.35, 2.7, 5.5, .15, 1.45, root); palm(-3.0, 3.1, 6.0, -.1, 1.2, root); palm(3.0, 3.1, 5.8, .1, 1.2, root)

v, f = [], []
for _ in range(26000):
    x, y = random.uniform(-HX + .1, HX - .1), random.uniform(-HY + .1, HY - .1)
    if abs(x) > HX - 1 and abs(y) > HY - 1 and math.hypot(abs(x) - HX + 1, abs(y) - HY + 1) > .93: continue
    if (abs(x) < 5.42 and -1.6 < y < 2.35) or (abs(x) < 2.3 and -4.25 < y < -1.5) or -2.38 < y < -1.98 or (2.4 < abs(x) < 3.8 and -4 < y < -2.8): continue
    a = random.uniform(0, 3.14); h = random.uniform(.05, .13); d = Vector((math.cos(a), math.sin(a), 0)) * .013; q = Vector((x, y, .015)); i = len(v)
    v += [q - d, q + d, q + Vector((random.gauss(0, .025), random.gauss(0, .025), h))]; f.append((i, i + 1, i + 2))
add('blades', v, f, 'blade')

# ---------- light ----------
#            sun colour          strength  elev azim   sky colour, strength      rim colour, power
L = dict(morning=((1, .80, .58), 4.6, 34, -38, (.80, .80, .92), .62, (1, .62, .38), 900),
         afternoon=((1, .95, .86), 4.6, 54, -30, (.70, .84, 1), .8, (1, .95, .9), 500),
         sunset=((1, .50, .24), 4.4, 17, -46, (.86, .58, .56), .55, (1, .38, .16), 1500),
         night=((.50, .62, 1), .55, 48, -40, (.16, .22, .46), .3, (.35, .48, 1), 420))[SKY]
def aim(o, at): o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler()
sl = bpy.data.lights.new('sun', 'SUN'); sl.color, sl.energy, sl.angle = L[0], L[1], math.radians(3.5); so = bpy.data.objects.new('sun', sl); root.objects.link(so)
el, az = math.radians(L[2]), math.radians(L[3]); so.location = (30 * math.sin(az) * math.cos(el), -30 * math.cos(az) * math.cos(el), 30 * math.sin(el)); aim(so, (0, 0, 1))
rl = bpy.data.lights.new('rim', 'AREA'); rl.color, rl.energy, rl.size = L[6], L[7], 6; ro = bpy.data.objects.new('rim', rl); ro.location = (-8, 11, 9); root.objects.link(ro); aim(ro, (0, 0, 3))
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (*L[4], 1); bg.inputs[1].default_value = L[5]

# ---------- camera ----------
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); root.objects.link(co); sc.camera = co; cam.lens = 82; cam.sensor_width = 36 * WIDE
yaw, el, D = 0, math.radians(14), 32.2; T = Vector((0, 0, 4.0))
co.location = T + Vector((math.sin(yaw) * math.cos(el), -math.cos(yaw) * math.cos(el), math.sin(el))) * D; aim(co, T)
cam.dof.use_dof = True; cam.dof.focus_distance = D - 1.6; cam.dof.aperture_fstop = .22
sc.render.resolution_x, sc.render.resolution_y = W, round(W * .99 / WIDE)

fl = add('floor', [(-60, -60, -.96), (60, -60, -.96), (60, 60, -.96), (-60, 60, -.96)], [(0, 1, 2, 3)], 'trim'); fl.is_shadow_catcher = True
if LAYER == 'model':
    for o in palms.objects: o.visible_camera = False
if LAYER == 'palms':
    for o in root.objects:
        if o.type == 'MESH': o.visible_camera = False
r = sc.render; r.engine = 'CYCLES'; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.abspath(OUT)
cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 6; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.sample_clamp_indirect = 6
sc.view_settings.view_transform = 'AgX'
for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: sc.view_settings.look = look; break
    except TypeError: pass
sc.view_settings.exposure = {'morning': .35, 'afternoon': .2, 'sunset': .45, 'night': 1.35}[SKY]
bpy.context.view_layer.update()
res = {n: [[round(c[0], 5), round(1 - c[1], 5)] for c in (world_to_camera_view(sc, co, Vector(q)) for q in pts)] for n, pts in corners.items()}
json.dump(res, open(os.path.join(os.path.dirname(os.path.abspath(OUT)), 'windows.json'), 'w'))
bpy.ops.render.render(write_still=True)
