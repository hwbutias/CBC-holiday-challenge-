"""Renders the rankings podium.  python art/podium.py <font.ttf> <width> <samples> <out.png>"""
import bpy, sys, math, os
from mathutils import Vector
FONT, W, SPP, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def lin(h):
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)
def mat(h, rough=.42, coat=.35):
    m = bpy.data.materials.new(h); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(h); p.inputs['Roughness'].default_value = rough; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .2
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 60; b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .06
    l.new(t.outputs['Fac'], b.inputs['Height']); l.new(b.outputs['Normal'], p.inputs['Normal']); return m
F = bpy.data.fonts.load(os.path.abspath(FONT))
def block(x, h, colour, num, ink, size):
    v = [(a, b, c) for a in (x - 1, x + 1) for b in (-.9, .9) for c in (0, h)]
    me = bpy.data.meshes.new('b'); me.from_pydata(v, [], [(1, 3, 2, 0), (6, 7, 5, 4), (4, 5, 1, 0), (3, 7, 6, 2), (2, 6, 4, 0), (5, 7, 3, 1)]); me.materials.append(mat(colour))
    o = bpy.data.objects.new('b', me); sc.collection.objects.link(o); m = o.modifiers.new('b', 'BEVEL'); m.width = .09; m.segments = 6
    for q in me.polygons: q.use_smooth = False
    c = bpy.data.curves.new('n', 'FONT'); c.body = num; c.font = F; c.size = size; c.extrude = .05; c.bevel_depth = .012; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.materials.append(mat(ink, .3))
    t = bpy.data.objects.new('n', c); t.rotation_euler = (math.pi / 2, 0, 0); t.location = (x, -.93, h / 2); sc.collection.objects.link(t)
block(-2.04, 1.55, 'f0b08d', '2', '101b35', 1.25); block(0, 2.35, 'f2561f', '1', '101b35', 1.9); block(2.04, 1.0, '22386b', '3', 'faf7f2', .85)
me = bpy.data.meshes.new('f'); me.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)]); f = bpy.data.objects.new('f', me); f.is_shadow_catcher = True; sc.collection.objects.link(f)
def aim(o, at): o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler()
for loc, e, s, c in (((-5, -7, 8), 900, 4, (1, .9, .8)), ((7, -4, 5), 180, 6, (.8, .87, 1)), ((0, 6, 7), 350, 4, (1, .8, .65))):
    l = bpy.data.lights.new('l', 'AREA'); l.energy, l.size, l.color = e, s, c; o = bpy.data.objects.new('l', l); o.location = loc; sc.collection.objects.link(o); aim(o, (0, 0, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.9, .88, .88, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; c.lens = 110
o.location = (0, -23 * math.cos(.26), 1.2 + 23 * math.sin(.26)); aim(o, (0, 0, 1.2))
r = sc.render; r.engine = 'CYCLES'; r.film_transparent = True; r.resolution_x = W; r.resolution_y = round(W * .46); r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.abspath(OUT)
sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view as q
print('TOPS', [[round(v, 3) for v in q(sc, o, Vector(p))[:2]] for p in ((-2.04, 0, 1.55), (0, 0, 2.35), (2.04, 0, 1.0))])
bpy.ops.render.render(write_still=True)
