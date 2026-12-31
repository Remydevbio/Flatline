"""Pictures of a .blend for checking: blender -b <file> -P tools/blender/look.py -- <out.png> <view,view,...> [samples]"""
import bpy, sys, math
from mathutils import Vector
out, views, sm = (sys.argv[sys.argv.index('--') + 1:] + ['48'])[:3]; s = bpy.context.scene
p = bpy.context.preferences.addons.get('cycles')
if not p: bpy.ops.preferences.addon_enable(module='cycles'); p = bpy.context.preferences.addons['cycles']
for t in ('OPTIX', 'CUDA'):
    try: p.preferences.compute_device_type = t; p.preferences.get_devices(); break
    except Exception: pass
for d in p.preferences.devices: d.use = d.type != 'CPU'
s.render.engine = 'CYCLES'; s.cycles.device = 'GPU'; s.cycles.samples = int(sm); s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'; s.render.resolution_x, s.render.resolution_y = 1100, 820
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
def light(loc, size, e, col):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, -.4, .4)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((2.4, -2.2, 1.7), .6, 90, (1, .78, .55)); light((-2.5, 1, 2.2), 1.6, 60, (.7, .82, 1)); light((0, 1.5, 3), 1, 40, (1, 1, 1))
bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.object; m = bpy.data.materials.new('g'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.35, .34, .33, 1); b.inputs['Roughness'].default_value = .5; g.data.materials.append(m)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam
#            camera, target, lens
V = dict(side=((3.2, -.45, .55), (0, -.45, .43), 70), three=((1.7, -2.1, 1.1), (0, -.42, .40), 60), drive=((-1.0, -.35, .5), (0, -.2, .29), 50), head=((.75, -1.55, 1.05), (0, -.75, .68), 60), rear=((.75, .75, .75), (0, -.12, .33), 55), top=((.25, .55, 1.6), (0, -.35, .6), 45), front=((.35, -2.6, .7), (0, -.6, .5), 65),
    body=((1.3, -3.6, 1.35), (0, 0, .92), 70), bodyb=((-1.6, 3.4, 1.4), (0, 0, .92), 70), bodys=((3.8, -.3, 1.1), (0, 0, .9), 70), face=((.28, -.95, 1.62), (0, 0, 1.56), 75), faces=((.95, -.2, 1.6), (0, .02, 1.56), 75), faceb=((-.5, .9, 1.75), (0, .02, 1.56), 75), torso=((.6, -1.7, 1.35), (0, 0, 1.2), 70), shoe=((.7, -.8, .4), (.1, 0, .1), 60))
import os
for v in views.split(','):
    a, t, L = V[v]; cam.location = a; cam.rotation_euler = (Vector(t) - Vector(a)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = L; cam.data.clip_start = .02; s.render.filepath = out.replace('.png', f'_{v}.png'); bpy.ops.render.render(write_still=True)
