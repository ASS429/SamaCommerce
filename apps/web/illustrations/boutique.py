# Scène 3D de l'écran de connexion : la boutique de quartier, la nuit.
#
#   blender --background --python boutique.py -- <dossier_sortie> [largeur] [echantillons]
#
# Produit boutique-ouverte.png, boutique-fermee.png (même cadrage, fond
# transparent) et reperes.json : la position de l'enseigne et de l'ouverture
# dans l'image, recopiée dans src/composants/SceneBoutique.tsx. La caméra est
# ORTHOGRAPHIQUE : un plan y devient un parallélogramme exact, donc le nom de la
# boutique, écrit en direct par le navigateur, se pose sur l'enseigne sans triche.
import bpy, json, math, random, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['.']
SORTIE = args[0]
LARGEUR = int(args[1]) if len(args) > 1 else 1600
ECHANTILLONS = int(args[2]) if len(args) > 2 else 160
random.seed(221)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def hexa(h):
    """Couleur web -> linéaire (Blender calcule en linéaire)."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


MATIERES = {}


def matiere(couleur, rugosite=.55, metal=0.0, emission=0.0, verre=False):
    cle = (couleur, rugosite, metal, emission, verre)
    if cle in MATIERES:
        return MATIERES[cle]
    m = bpy.data.materials.new('m' + couleur)
    m.use_nodes = True
    n = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    n.inputs['Base Color'].default_value = hexa(couleur)
    n.inputs['Roughness'].default_value = rugosite
    n.inputs['Metallic'].default_value = metal
    if emission:
        n.inputs['Emission Color'].default_value = hexa(couleur)
        n.inputs['Emission Strength'].default_value = emission
    if verre:
        n.inputs['Transmission Weight'].default_value = .85
        n.inputs['IOR'].default_value = 1.2
    MATIERES[cle] = m
    return m


def finir(o, mat, biseau=0.0, segments=3):
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(38))
    if biseau:
        b = o.modifiers.new('biseau', 'BEVEL')
        b.width = biseau
        b.segments = segments
        b.limit_method = 'ANGLE'
        b.harden_normals = True
    return o


def boite(taille, pos, mat, biseau=.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=rot)
    o = bpy.context.object
    o.scale = taille
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finir(o, mat, min(biseau, min(taille) * .45))


def cylindre(r, h, pos, mat, biseau=.02, rot=(0, 0, 0), cotes=40, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=pos, rotation=rot, vertices=cotes)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=pos, rotation=rot, vertices=cotes)
    return finir(bpy.context.object, mat, biseau)


def sphere(r, pos, mat, echelle=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=pos, segments=32, ring_count=18, rotation=rot)
    o = bpy.context.object
    o.scale = echelle
    return finir(o, mat)


def coussin(taille, pos, mat, rot=(0, 0, 0)):
    """Sac de riz : un cube gonflé, aux arêtes molles."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=rot)
    o = bpy.context.object
    o.scale = taille
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    s = o.modifiers.new('mou', 'SUBSURF')
    s.levels = s.render_levels = 3
    b = o.modifiers.new('tenue', 'BEVEL')
    b.width = min(taille) * .28
    b.segments = 2
    bpy.ops.object.modifier_move_to_index(modifier='tenue', index=0)
    return finir(o, mat)


# ─── Palette : celle de l'application ───
VIOLET, PROFOND, CLAIR = '#7C3AED', '#5B21B6', '#B79CFB'
ROSE, AMBRE, VERT, BLEU = '#EC4899', '#F59E0B', '#10B981', '#3B82F6'
BLANC, ENCRE, BOIS, BOIS_CLAIR = '#F7F3FF', '#1E1B4B', '#8A5530', '#C68A52'
SABLE, TOILE, TOMATE, SARCELLE = '#E2B27C', '#EAD6B0', '#DC2626', '#14B8A6'

L, P, H = 5.0, 2.3, 3.3             # bâtiment : largeur, profondeur, hauteur
FACE = -P / 2                       # plan de la façade
OX, OZ0, OZ1 = 2.0, .95, 2.68        # ouverture : demi-largeur, bas, haut

# ─── Socle : trottoir et sable ───
def dalle(taille, pos, mat, rayon, biseau):
    """Plaque aux coins verticaux arrondis."""
    import bmesh
    o = boite(taille, pos, mat, 0)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    verticales = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-4]
    bmesh.ops.bevel(bm, geom=verticales, offset=rayon, segments=14, affect='EDGES', profile=.5)
    bm.to_mesh(o.data)
    bm.free()
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(38))
    b = o.modifiers.new('biseau', 'BEVEL')
    b.width, b.segments, b.limit_method, b.harden_normals = biseau, 4, 'ANGLE', True


dalle((6.5, 4.6, .36), (0, -.72, -.2), matiere('#4C2A85', .6), .62, .07)
dalle((6.22, 4.32, .08), (0, -.72, .0), matiere(SABLE, .95), .5, .03)
boite((5.5, 1.0, .12), (0, FACE - .52, .06), matiere('#CBB8E8', .85), .03)

# ─── Murs : bandeau bas foncé, haut clair (peinture à deux tons) ───
mur, bas = matiere(CLAIR, .8), matiere(PROFOND, .75)
ep = .16
long = P - 2 * ep
boite((L, ep, H), (0, P / 2 - ep / 2, H / 2), mur, 0)
for s in (-1, 1):
    boite((ep, long, H), (s * (L / 2 - ep / 2), 0, H / 2), mur, 0)
    boite((L / 2 - OX, ep, H), (s * (L / 2 + OX) / 2, FACE + ep / 2, H / 2), mur, 0)
    boite((.03, P + .06, .8), (s * (L / 2 + .015), 0, .4), bas, .012)
boite((L + .06, .03, .8), (0, FACE - .015, .4), bas, .012)
boite((OX * 2, ep, OZ0), (0, FACE + ep / 2, OZ0 / 2), mur, 0)
boite((OX * 2, ep, H - OZ1), (0, FACE + ep / 2, (H + OZ1) / 2), mur, 0)
boite((L + .24, P + .24, .17), (0, 0, H + .07), matiere(PROFOND, .7), .05)
boite((L - 2 * ep, long, .04), (0, 0, OZ0 - .1), matiere(BOIS, .8), 0)   # plancher intérieur

# ─── Comptoir ───
boite((OX * 2 + .34, .62, .09), (0, FACE - .1, OZ0 - .035), matiere(BOIS_CLAIR, .45), .03)

# ─── Étagères et marchandises ───
fond = P / 2 - ep
rayons = [1.08, 1.62, 2.16]
for z in rayons:
    boite((L - .4, .46, .05), (0, fond - .24, z), matiere(BOIS, .6), .012)
for x in (-1.62, -.54, .54, 1.62):
    boite((.05, .44, 1.75), (x, fond - .24, 1.84), matiere(BOIS, .6), .012)


def conserve(x, y, z, c):
    cylindre(.085, .22, (x, y, z + .11), matiere(c, .35), .012)
    cylindre(.088, .09, (x, y, z + .11), matiere(BLANC, .5), .004)


def bouteille(x, y, z, c):
    cylindre(.07, .26, (x, y, z + .13), matiere(c, .18), .03)
    cylindre(.028, .1, (x, y, z + .3), matiere(c, .18), .008)
    cylindre(.033, .04, (x, y, z + .36), matiere(BLANC, .4), .008)


def paquet(x, y, z, c):
    h = random.uniform(.24, .33)
    boite((.17, .12, h), (x, y, z + h / 2), matiere(c, .5), .014)
    boite((.172, .122, h * .34), (x, y, z + h * .5), matiere(BLANC, .5), .006)


COULEURS = [ROSE, AMBRE, VERT, BLEU, TOMATE, SARCELLE, '#F97316', VIOLET]
compartiments = [(-2.2, -1.66), (-1.56, -.6), (-.48, .48), (.6, 1.56), (1.66, 2.2)]
sortes = [conserve, bouteille, paquet]
for i, z in enumerate(rayons):
    for j, (a, b) in enumerate(compartiments):
        sorte = sortes[(i + j) % 3]
        pas = .2
        nb = int((b - a) / pas)
        c1 = COULEURS[(i * 3 + j * 2) % len(COULEURS)]
        c2 = COULEURS[(i * 3 + j * 2 + 3) % len(COULEURS)]
        for k in range(nb + 1):
            x = a + .06 + k * ((b - a - .12) / max(nb, 1))
            sorte(x, fond - .33, z + .025, c1 if k % 4 < 2 else c2)

# ─── Sur le comptoir : balance, panier de pain, bocal de bonbons ───
zc = OZ0 + .01
avant_comptoir = set(bpy.data.objects)
# balance
boite((.36, .28, .12), (.95, FACE - .06, zc + .06), matiere(BLEU, .35), .03)
cylindre(.03, .1, (.95, FACE - .06, zc + .16), matiere('#D6D9E0', .25, .8))
cylindre(.2, .03, (.95, FACE - .06, zc + .22), matiere('#E5E7EB', .2, .85), .012)
sphere(.075, (.9, FACE - .08, zc + .3), matiere('#F97316', .6))
sphere(.07, (1.02, FACE - .03, zc + .3), matiere('#F97316', .6))
sphere(.07, (.97, FACE - .12, zc + .3), matiere(VERT, .6))
# panier de pain
cylindre(.2, .2, (-1.1, FACE - .08, zc + .1), matiere('#B5793F', .9), .02, r2=.26)
for k in range(6):
    a = k * 1.05
    o = sphere(.07, (-1.1 + .1 * math.cos(a), FACE - .08 + .1 * math.sin(a), zc + .33), matiere('#DE9A4B', .7),
               (.85, .85, 3.3), (.22 * math.sin(a) * -1, .22 * math.cos(a), 0))
# bocal
cylindre(.13, .28, (-.42, FACE - .1, zc + .14), matiere('#EAF6FF', .05, 0, 0, True), .03)
cylindre(.135, .05, (-.42, FACE - .1, zc + .3), matiere(ROSE, .4), .015)
for k in range(26):
    a = random.uniform(0, 6.28)
    r = random.uniform(0, .08)
    sphere(.034, (-.42 + r * math.cos(a), FACE - .1 + r * math.sin(a), zc + .05 + random.uniform(0, .15)),
           matiere(random.choice([ROSE, AMBRE, VERT, BLEU, TOMATE]), .3))

sur_comptoir = set(bpy.data.objects) - avant_comptoir   # rentré quand la boutique est fermée

# ─── Chapelets de sachets suspendus sous l'auvent : la signature des boutiques d'ici ───
for x, c, n in ((-1.72, TOMATE, 5), (-1.5, AMBRE, 4), (-1.28, VERT, 5), (1.3, BLEU, 5), (1.52, ROSE, 4), (1.74, AMBRE, 5)):
    for k in range(n):
        z = OZ1 - .12 - k * .155
        boite((.17, .022, .14), (x, FACE + .24, z), matiere(c, .3), .01, (random.uniform(-.06, .06), 0, random.uniform(-.18, .18)))
        boite((.1, .026, .05), (x, FACE + .24, z), matiere(BLANC, .4), .006)

# ─── Auvent rayé, bord festonné ───
n = 14
la = L + .1
av, zh, zb = .86, 3.06, 2.8
pente = math.atan2(zh - zb, av)
longueur = math.hypot(av, zh - zb)
for k in range(n):
    w = la / n
    x = -la / 2 + w * (k + .5)
    m = matiere(VIOLET if k % 2 == 0 else BLANC, .7)
    boite((w + .002, longueur, .045), (x, FACE - av / 2, (zh + zb) / 2), m, .012, (pente, 0, 0))
    boite((w + .002, .04, .16), (x, FACE - av, zb - .07), m, .012)
    cylindre(w / 2, .03, (x, FACE - av, zb - .145), m, 0, (math.pi / 2, 0, 0))
for s in (-1, 1):
    cylindre(.02, .95, (s * (la / 2 - .12), FACE - av / 2, 2.62), matiere('#D6D9E0', .3, .8), 0, (math.pi / 2 + .25, 0, 0))

# ─── Enseigne (vide : le nom est écrit par le navigateur) ───
EX, EZ0, EZ1, EY = 2.3, 3.18, 4.12, FACE - .14
boite((EX * 2 + .16, .12, EZ1 - EZ0 + .16), (0, EY + .05, (EZ0 + EZ1) / 2), matiere(AMBRE, .4), .05)
boite((EX * 2, .1, EZ1 - EZ0), (0, EY - .01, (EZ0 + EZ1) / 2), matiere('#2A1065', .5), .035)
for x in (-1.45, 0, 1.45):
    cylindre(.018, .5, (x, EY - .22, EZ1 + .2), matiere(ENCRE, .4), 0, (math.pi / 2, 0, 0))
    cylindre(.12, .13, (x, EY - .47, EZ1 + .16), matiere(ENCRE, .4), .01, r2=.05)
    sphere(.055, (x, EY - .47, EZ1 + .09), matiere('#FFE3A8', .5, 0, 14))

# ─── Devant la boutique ───
# sacs de riz
for k, (dx, r, c) in enumerate(((0, .05, TOILE), (.06, -.08, '#F4E7CB'), (-.04, .1, TOILE))):
    z = .18 + k * .25
    coussin((.98, .62, .3), (-1.98 + dx, FACE - 1.12, z), matiere(c, .95), (0, 0, r))
    boite((.4, .012, .13), (-1.98 + dx, FACE - 1.12 - .315, z), matiere((VIOLET, ROSE, VERT)[k], .8), .004, (0, 0, r))
# cageot de mangues
cx, cy = 1.1, FACE - 1.42
for dz in (.1, .27):
    for dy in (-.3, .3):
        boite((.94, .03, .11), (cx, cy + dy, dz), matiere(BOIS_CLAIR, .8), .008)
    for dx in (-.46, .46):
        boite((.03, .6, .11), (cx + dx, cy, dz), matiere(BOIS_CLAIR, .8), .008)
boite((.9, .58, .04), (cx, cy, .06), matiere(BOIS, .8), 0)
for k in range(20):
    sphere(.105, (cx - .36 + (k % 5) * .18 + random.uniform(-.02, .02), cy - .2 + (k // 5) * .135, .31 + random.uniform(0, .07)),
           matiere(random.choice(['#F59E0B', '#F97316', '#FBBF24', '#84CC16']), .45), (1.12, .9, .95), (0, 0, random.uniform(0, 3)))
# bouteille de gaz
gx, gy = 2.2, FACE - .98
cylindre(.25, .52, (gx, gy, .34), matiere('#2563EB', .35), .1)
cylindre(.27, .05, (gx, gy, .08), matiere('#1D4ED8', .4), .01)
cylindre(.15, .13, (gx, gy, .66), matiere('#1D4ED8', .4), .015)
cylindre(.05, .12, (gx, gy, .72), matiere('#E5E7EB', .25, .8), .01)
# bassines empilées
for k, c in enumerate((ROSE, SARCELLE, AMBRE)):
    cylindre(.23, .14, (-.72, FACE - 1.5, .12 + k * .075), matiere(c, .35), .02, r2=.33)
# tabouret
tx, ty = .12, FACE - 1.62
cylindre(.2, .05, (tx, ty, .42), matiere(BOIS_CLAIR, .6), .02)
for k in range(4):
    a = k * math.pi / 2 + .78
    cylindre(.024, .42, (tx + .13 * math.cos(a), ty + .13 * math.sin(a), .21), matiere(BOIS, .7), 0)
# fil électrique et compteur sur le mur de gauche
boite((.05, .22, .3), (-L / 2 - .03, -.2, 1.75), matiere('#E5E7EB', .5), .015)

# ─── Rideau métallique (présent seulement dans l'image « fermée ») ───
rideau = []
pas = .085
z = OZ0 + .03
while z < OZ1 + .02:
    rideau.append(cylindre(.052, OX * 2 + .02, (0, FACE - .0, z), matiere('#8E86B5', .35, .75), 0, (0, math.pi / 2, 0), 16))
    z += pas
rideau.append(boite((OX * 2 + .02, .09, .09), (0, FACE - .03, OZ0 + .05), matiere('#5C5485', .35, .8), .02))
rideau.append(boite((.16, .06, .16), (0, FACE - .09, OZ0 + .14), matiere(AMBRE, .3, .7), .03))

# ─── Lumières ───
def lampe(genre, pos, energie, couleur, taille=1.0, vers=None):
    d = bpy.data.lights.new('l', genre)
    d.energy = energie
    d.color = hexa(couleur)[:3]
    if genre == 'AREA':
        d.size = taille
    else:
        d.shadow_soft_size = taille
    o = bpy.data.objects.new('l', d)
    o.location = pos
    if vers is not None:
        o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    return o


interieur = [
    lampe('POINT', (-1.0, -.45, 2.45), 115, '#FFCB80', .12),
    lampe('POINT', (1.0, -.45, 2.45), 115, '#FFCB80', .12),
    lampe('AREA', (0, FACE - .4, 2.5), 130, '#FFC27A', 2.6, (0, FACE - 1.7, 0)),
]
ampoule = sphere(.1, (.1, FACE + .3, 2.2), matiere('#FFE3A8', .5, 0, 22))
cylindre(.012, .5, (.1, FACE + .3, 2.5), matiere(ENCRE, .5), 0)
for x in (-1.45, 0, 1.45):
    lampe('POINT', (x, EY - .5, EZ1 + .06), 7, '#FFD79A', .06)
lampe('AREA', (-6, -6, 7), 520, '#B9A2FF', 4, (0, 0, 1))        # lune violette
lampe('AREA', (5.5, -7, 4.5), 500, '#FFE3CC', 4, (0, -.5, 1))   # lueur chaude côté carte
lampe('AREA', (0, 6, 6), 260, '#EC4899', 4, (0, 0, 2.5))        # liseré rose derrière
scene.world = bpy.data.worlds.new('nuit')
scene.world.use_nodes = True
fondm = next(x for x in scene.world.node_tree.nodes if x.type == 'BACKGROUND')
fondm.inputs['Color'].default_value = hexa('#6D4BC4')
fondm.inputs['Strength'].default_value = .35

# ─── Caméra ───
LACET, PLONGEE = math.radians(18), math.radians(10)
cible = Vector((.04, -.6, 1.7))
d = Vector((-math.sin(LACET) * math.cos(PLONGEE), -math.cos(LACET) * math.cos(PLONGEE), math.sin(PLONGEE)))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 7.5
cam.location = cible + d * 20
cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = LARGEUR, round(LARGEUR * .71), 100
r.film_transparent = True
r.image_settings.file_format = 'PNG'
r.image_settings.color_mode = 'RGBA'
r.engine = 'CYCLES'
scene.cycles.samples = ECHANTILLONS
scene.cycles.use_denoising = True
scene.view_settings.view_transform = 'Khronos PBR Neutral'   # AgX bleuit le violet de marque
scene.view_settings.exposure = .3

prefs = bpy.context.preferences.addons['cycles'].preferences
for genre in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try:
        prefs.compute_device_type = genre
        prefs.get_devices()
        cartes = [x for x in prefs.devices if x.type == genre]
        if cartes:
            for x in prefs.devices:
                x.use = x.type == genre
            scene.cycles.device = 'GPU'
            print('CALCUL', genre, [x.name for x in cartes])
            break
    except TypeError:
        continue

bpy.context.view_layer.update()


def pixel(p):
    v = world_to_camera_view(scene, cam, Vector(p))
    return [round(v.x * r.resolution_x, 2), round((1 - v.y) * r.resolution_y, 2)]


ye = EY - .06
reperes = {
    'taille': [r.resolution_x, r.resolution_y],
    'enseigne': [pixel((-EX, ye, EZ1)), pixel((EX, ye, EZ1)), pixel((EX, ye, EZ0)), pixel((-EX, ye, EZ0))],
    'ouverture': [pixel((-OX, FACE, OZ1)), pixel((OX, FACE, OZ1)), pixel((OX, FACE, OZ0)), pixel((-OX, FACE, OZ0))],
}
with open(f'{SORTIE}/reperes.json', 'w') as f:
    json.dump(reperes, f)

for o in rideau:
    o.hide_render = True
r.filepath = f'{SORTIE}/boutique-ouverte.png'
bpy.ops.render.render(write_still=True)

for o in rideau:
    o.hide_render = False
for o in sur_comptoir:
    o.hide_render = True
for o in interieur[:2]:
    o.hide_render = True
interieur[2].data.energy = 0
r.filepath = f'{SORTIE}/boutique-fermee.png'
bpy.ops.render.render(write_still=True)
print('FINI')
