"""Small props, light enough for phones. blender -b --factory-startup -P tools/blender/lite.py  ->  public/assets/models/{boombox,bench}.glb"""
import bpy, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'public/assets/models'); C = os.path.join(ROOT, '.cache/ph'); D = bpy.data
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
for n, keep in (('boombox', None), ('modular_street_seating', ('seat_bench', 'legs_double'))):
    clear(); bpy.ops.import_scene.gltf(filepath=os.path.join(C, n, n + '.gltf'))
    for o in list(D.objects):
        if o.type == 'MESH': print(n, o.name, [round(v, 2) for v in o.dimensions], [round(v, 2) for v in o.location], len(o.data.polygons))
    if keep: [D.objects.remove(o) for o in list(D.objects) if not any(o.name.startswith(k) for k in keep)]
    for i in D.images:
        if i.size[0] > 512: i.scale(512, 512)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, {'boombox': 'boombox'}.get(n, 'bench') + '.glb'), export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_animations=False)
