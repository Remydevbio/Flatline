"""Step 1 of the rider: an adult woman (about 28) from the CC0 MakeHuman base. Needs BLENDER_USER_RESOURCES=.cache/blender_user with the MPFB add-on and .cache/mh/assets.
blender -b -P tools/blender/rider_body.py  ->  .cache/rider_body.blend"""
import bpy, addon_utils, sys, os, importlib
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); A = os.path.join(ROOT, '.cache/mh/assets')
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True, persistent=True); P = 'bl_ext.user_default.mpfb.'
HS = importlib.import_module(P + 'services.humanservice').HumanService; TS = importlib.import_module(P + 'services.targetservice').TargetService; LS = importlib.import_module(P + 'services.locationservice').LocationService
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
info = TS.get_default_macro_info_dict(); info.update(gender=0.0, age=0.56, muscle=0.66, weight=0.46, height=0.53, proportions=0.72, cupsize=0.42, firmness=0.6); info['race'] = dict(caucasian=.72, asian=.18, african=.10); print(info)
body = HS.create_human(macro_detail_dict=info, extra_vertex_groups=True); body.name = 'body'; T = LS.get_mpfb_data('targets')
FACE = {'head/head-oval': .35, 'cheek/l-cheek-bones-incr': .35, 'cheek/r-cheek-bones-incr': .35, 'mouth/mouth-lowerlip-volume-incr': .3, 'mouth/mouth-upperlip-volume-incr': .25, 'mouth/mouth-scale-horiz-incr': .2, 'nose/nose-scale-horiz-decr': .25, 'nose/nose-point-up': .15, 'chin/chin-jaw-drop-decr': .2, 'eyes/l-eye-scale-incr': .18, 'eyes/r-eye-scale-incr': .18, 'neck/neck-scale-horiz-decr': .1, 'mouth/mouth-angles-up': .25}
for n, w in FACE.items():
    f = os.path.join(T, n + '.target.gz')
    if os.path.exists(f): TS.load_target(body, f, weight=w)
    else: print('MISSING', n)
HS.set_character_skin(os.path.join(A, 'skins/young_caucasian_female2/young_caucasian_female2.mhmat'), body, skin_type='MAKESKIN')
for sub, f, t in (('eyes/high-poly', 'high-poly.mhclo', 'Eyes'), ('eyebrows/eyebrow006', 'eyebrow006.mhclo', 'Eyebrows'), ('eyelashes/eyelashes02', 'eyelashes02.mhclo', 'Eyelashes'), ('hair/ponytail01', 'ponytail01.mhclo', 'Hair')):
    o = HS.add_mhclo_asset(os.path.join(A, sub, f), body, asset_type=t, material_type='MAKESKIN'); o.name = t.lower(); print(o.name, len(o.data.vertices), len(o.data.polygons))
rig = HS.add_builtin_rig(body, 'default'); rig.name = 'rig'
print('height', max((body.matrix_world @ v.co).z for v in body.data.vertices if any(body.vertex_groups[g.group].name == 'body' for g in v.groups)), [(o.name, o.parent and o.parent.name, [m.type for m in o.modifiers]) for o in bpy.data.objects])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, '.cache/rider_body.blend'))
