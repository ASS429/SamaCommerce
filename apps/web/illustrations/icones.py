# Les images des sections : UN objet par section, le même partout dans l'application.
#
#   blender --background --python icones.py -- <dossier_sortie> [cote] [echantillons] [nom,nom…]
#
# Des objets que l'on tient en main au comptoir (panier, carton, cahier de dettes,
# calculatrice) plutôt que des symboles : on les reconnaît sans lire. Mêmes
# matières et mêmes couleurs que la boutique de l'écran d'entrée.
import bpy, bmesh, math, sys
from pathlib import Path
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from atelier import *  # noqa: E402,F403

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['.']
SORTIE = args[0]
COTE = int(args[1]) if len(args) > 1 else 192
ECHANTILLONS = int(args[2]) if len(args) > 2 else 96
CHOISIS = args[3].split(',') if len(args) > 3 else None
PI = math.pi

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

OR, CARTON, CARTON_F, PEAU, PEAU_F = '#FBBF24', '#D9A066', '#B97F45', '#8B5A3C', '#6B4226'
METAL, NUIT, CYAN = '#E5E7EB', '#2A1065', '#67E8F9'


def plaque(points, ep, pos, mat, biseau=.04, rot=(0, 0, 0)):
    """Contour dessiné de face (x, z), épaissi vers l'arrière."""
    me = bpy.data.meshes.new('plaque')
    o = bpy.data.objects.new('plaque', me)
    scene.collection.objects.link(o)
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, -ep / 2, z)) for x, z in points])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, ep, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o.location, o.rotation_euler = pos, rot
    return finir(o, mat, biseau, 4)


def anneau(rayon, gros, pos, mat, rot=(0, 0, 0), de=0.0, a=2 * PI):
    """Tube en arc de cercle, dans le plan de face : anse, flèche, pneu."""
    c = bpy.data.curves.new('arc', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', gros, 6, True
    n = 40
    s = c.splines.new('POLY')
    s.points.add(n)
    for k in range(n + 1):
        t = de + (a - de) * k / n
        s.points[k].co = (rayon * math.cos(t), 0, rayon * math.sin(t), 1)
    o = bpy.data.objects.new('arc', c)
    scene.collection.objects.link(o)
    o.location, o.rotation_euler = pos, rot
    c.materials.append(mat)
    return o


# ─── Les objets ───

def accueil():
    boite((1.9, 1.5, 1.2), (0, 0, .6), matiere(BLANC, .7), .05)
    plaque([(-1.3, 1.12), (0, 2.25), (1.3, 1.12)], 1.8, (0, 0, 0), matiere(VIOLET, .5), .07)
    boite((.28, .28, .6), (.65, .2, 2.0), matiere(PROFOND, .6), .03)
    boite((.52, .1, .82), (-.3, -.76, .41), matiere(AMBRE, .45), .04)
    sphere(.05, (-.14, -.84, .42), matiere(PROFOND, .4))
    boite((.46, .08, .42), (.5, -.76, .74), matiere('#93C5FD', .2), .03)


def vente():
    osier = matiere('#E0A04E', .75)
    cylindre(.78, 1.0, (0, 0, .5), osier, .06, r2=1.08)
    for z, r in ((.22, .87), (.5, .95), (.78, 1.03)):
        anneau(r, .05, (0, 0, z), matiere('#B9762F', .8), (PI / 2, 0, 0))
    anneau(1.1, .085, (0, 0, 1.0), matiere('#B9762F', .7), (PI / 2, 0, 0))
    anneau(1.06, .08, (0, 0, 1.0), matiere(VIOLET, .5), (0, 0, 0), 0, PI)
    cylindre(.2, .95, (-.42, .12, 1.3), matiere(VERT, .2), .06)
    cylindre(.08, .3, (-.42, .12, 1.88), matiere(VERT, .2), .02)
    cylindre(.095, .12, (-.42, .12, 2.05), matiere(BLANC, .4), .02)
    sphere(.34, (.1, -.35, 1.18), matiere('#F97316', .5))
    sphere(.32, (.58, -.02, 1.16), matiere(TOMATE, .45))
    boite((.5, .34, .8), (.22, .42, 1.35), matiere(ROSE, .5), .04, (0, .12, 0))


def stock():
    boite((1.9, 1.5, 1.25), (0, 0, .63), matiere(CARTON, .85), .04)
    boite((.34, 1.53, 1.28), (0, 0, .63), matiere('#F3D9A8', .5), .02)
    boite((1.15, .95, .8), (.05, .05, 1.66), matiere('#E3B27A', .85), .035, (0, 0, .22))
    boite((.22, .98, .82), (.05, .05, 1.66), matiere('#F3D9A8', .5), .015, (0, 0, .22))
    boite((.5, .04, .34), (.6, -.76, .42), matiere(BLANC, .6), .01)
    boite((.3, .05, .07), (.6, -.77, .48), matiere(ENCRE, .6), .005)


def credits():   # le cahier de dettes
    r = (-.16, 0, 0)
    boite((1.75, .34, 2.2), (0, 0, 1.12), matiere(BLANC, .8), .02, r)
    boite((1.9, .08, 2.34), (0, -.2, 1.15), matiere('#BE185D', .5), .04, r)
    boite((1.9, .08, 2.34), (0, .2, 1.09), matiere('#9D174D', .5), .04, r)
    boite((.16, .46, 2.36), (-.9, 0, 1.12), matiere('#831843', .5), .05, r)
    boite((1.05, .06, .62), (.1, -.22, 1.5), matiere('#FFF3D6', .7), .04, r)
    for k in range(2):
        boite((.7 - k * .22, .05, .07), (.1 - k * .11, -.245, 1.6 - k * .2), matiere(ENCRE, .6), .01, r)
    # crayon
    c = (0, .62, 0)
    cylindre(.12, 1.5, (.62, -.62, .78), matiere(AMBRE, .4), .01, c, 6)
    cylindre(.12, .28, (.62 - .52, -.62, .78 - .72), matiere('#F5D7A8', .7), 0, (0, .62 + PI, 0), 6, .02)
    cylindre(.125, .2, (.62 + .48, -.62, .78 + .68), matiere(ROSE, .5), .02, c, 12)


def rapports():
    boite((2.3, .9, .16), (0, 0, .08), matiere(PROFOND, .6), .05)
    for x, h, c in ((-.72, .75, ROSE), (0, 1.25, OR), (.72, 1.85, VERT)):
        boite((.52, .56, h), (x, 0, .16 + h / 2), matiere(c, .4), .08)
    f = matiere(VIOLET, .45)
    plaque([(-.95, 1.35), (-.1, 1.95), (.02, 1.78), (.62, 2.28), (.44, 2.46), (1.08, 2.56), (1.0, 1.92), (.8, 2.1), (.04, 1.48), (-.1, 1.66), (-.84, 1.16)],
           .16, (-.02, -.42, .12), f, .03)


def categories():   # une étagère, un rayon par couleur
    bois = matiere(BOIS_CLAIR, .6)
    for x in (-1.05, 1.05):
        boite((.14, .74, 2.3), (x, 0, 1.15), bois, .03)
    for z in (.12, 1.12, 2.2):
        boite((2.2, .74, .13), (0, 0, z), bois, .03)
    boite((2.1, .06, 2.2), (0, .34, 1.15), matiere(BOIS, .8), .01)
    for x, c in ((-.66, ROSE), (-.16, ROSE)):
        boite((.4, .4, .66), (x, -.08, 1.52), matiere(c, .45), .04)
        boite((.41, .41, .2), (x, -.08, 1.5), matiere(BLANC, .5), .02)
    for x in (.36, .76):
        cylindre(.17, .5, (x, -.08, 1.44), matiere(OR, .35), .04)
        cylindre(.172, .2, (x, -.08, 1.44), matiere(BLANC, .5), .01)
    for x in (-.74, -.34):
        cylindre(.15, .5, (x, -.08, .44), matiere(VERT, .2), .05)
        cylindre(.06, .2, (x, -.08, .78), matiere(VERT, .2), .02)
    for x in (.18, .68):
        boite((.42, .42, .56), (x, -.08, .46), matiere(BLEU, .45), .04)
        boite((.43, .43, .18), (x, -.08, .46), matiere(BLANC, .5), .02)


def personne(x, y, e, habit, peau, coiffe, foulard=False):
    sphere(.82 * e, (x, y, .18 * e), matiere(habit, .65), (1, .68, 1.05))
    cylindre(.2 * e, .4 * e, (x, y, 1.02 * e), matiere(peau, .6), .02)
    sphere(.5 * e, (x, y - .02, 1.55 * e), matiere(peau, .55), (.94, .94, 1.06))
    for s in (-1, 1):
        sphere(.055 * e, (x + s * .17 * e, y - .47 * e, 1.6 * e), matiere(ENCRE, .3))
    anneau(.15 * e, .028 * e, (x, y - .485 * e, 1.43 * e), matiere(BLANC, .4), (0, 0, 0), PI * 1.15, PI * 1.85)
    if foulard:
        sphere(.54 * e, (x, y + .07 * e, 1.7 * e), matiere(coiffe, .6), (1.02, 1, .92))
        sphere(.24 * e, (x + .12 * e, y + .1 * e, 2.26 * e), matiere(coiffe, .6), (1.25, 1, .85))
    else:
        sphere(.53 * e, (x, y + .1 * e, 1.67 * e), matiere(coiffe, .9), (.98, .98, .96))


def couper_sous_le_sol():
    """Un buste s'arrête net à la base."""
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        m = o.matrix_world.inverted()
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=m @ Vector((0, 0, 0)),
                               plane_no=(m.to_3x3() @ Vector((0, 0, -1))).normalized(), clear_outer=True)
        bm.to_mesh(o.data)
        bm.free()


def clients():
    personne(0, 0, 1.15, VIOLET, PEAU, OR, True)
    bpy.context.view_layer.update()
    couper_sous_le_sol()


def equipe():
    personne(-.72, .35, .98, SARCELLE, PEAU_F, ENCRE)
    personne(.72, .35, .98, ROSE, PEAU, AMBRE, True)
    personne(0, -.45, 1.05, VIOLET, PEAU, ENCRE)
    bpy.context.view_layer.update()
    couper_sous_le_sol()


def roue(x, y, r=.36, ep=.26):
    cylindre(r, ep, (x, y, r), matiere(ENCRE, .7), .07, (PI / 2, 0, 0))
    cylindre(r * .5, ep + .03, (x, y, r), matiere(METAL, .3, .6), .03, (PI / 2, 0, 0))


def fournisseurs():
    boite((1.95, 1.3, 1.5), (-.5, 0, 1.15), matiere(BLANC, .55), .08)
    boite((1.97, 1.32, .36), (-.5, 0, 1.0), matiere(VIOLET, .5), .03)
    plaque([(.55, .38), (1.65, .38), (1.65, .98), (1.32, 1.62), (.55, 1.62)], 1.24, (0, 0, 0), matiere(AMBRE, .4), .08)
    plaque([(.86, 1.02), (1.5, 1.02), (1.25, 1.48), (.86, 1.48)], 1.28, (0, 0, 0), matiere('#1E3A5F', .15), .02)
    boite((3.2, 1.1, .2), (.08, 0, .36), matiere(ENCRE, .6), .04)
    sphere(.1, (1.66, -.42, .62), matiere('#FFF3C4', .3, 0, 2))
    for x in (-.92, 1.06):
        roue(x, -.56)
        roue(x, .56)


def livraisons():   # le scooter du livreur
    roue(-.95, 0, .42, .24)
    roue(1.0, 0, .42, .24)
    c = matiere(TOMATE, .35)
    boite((1.5, .42, .2), (.1, 0, .6), c, .08)
    plaque([(-1.15, .62), (-.15, .62), (-.05, .78), (-.2, 1.16), (-1.15, 1.16)], .5, (0, 0, 0), c, .1)
    boite((.95, .46, .14), (-.55, 0, 1.24), matiere(ENCRE, .6), .06)
    plaque([(.6, .55), (.86, .55), (1.06, .75), (.82, 1.75), (.58, 1.72)], .44, (0, 0, 0), c, .08)
    for y in (-.2, .2):
        cylindre(.05, .95, (.9, y, .8), matiere(METAL, .3, .7), .01, (0, -.25, 0))   # fourche
    cylindre(.06, .5, (.72, 0, 1.84), matiere(METAL, .3, .7), .01, (0, -.2, 0))
    cylindre(.055, 1.0, (.66, 0, 2.02), matiere(ENCRE, .6), .02, (PI / 2, 0, 0))
    sphere(.13, (.98, 0, 1.6), matiere('#FFF3C4', .3, 0, 2))
    boite((.86, .8, .8), (-.82, 0, 1.74), matiere(OR, .45), .07)
    boite((.88, .82, .13), (-.82, 0, 1.92), matiere(VIOLET, .5), .03)


def commandes():   # la liste à cocher
    r = (-.14, 0, 0)
    boite((1.95, .14, 2.45), (0, 0, 1.24), matiere(BOIS_CLAIR, .6), .09, r)
    boite((1.62, .05, 2.0), (0, -.09, 1.16), matiere(BLANC, .8), .03, r)
    boite((.82, .2, .28), (0, -.02, 2.4), matiere('#94A3B8', .3, .7), .07, r)
    for k, z in enumerate((1.75, 1.2, .65)):
        y = -.12 - (z - 1.2) * -.14
        boite((.32, .06, .32), (-.5, y, z), matiere(VERT, .4), .05, r)
        plaque([(-.1, .0), (-.03, -.08), (.11, .09), (.07, .13), (-.03, .0), (-.06, .04)], .05, (-.5, y - .04, z), matiere(BLANC, .4), .004, r)
        boite((.78 - (k % 2) * .2, .05, .11), (.22 - (k % 2) * .1, y, z), matiere('#A5A0C8', .6), .02, r)


def inventaire():   # la calculatrice
    r = (-.2, 0, 0)
    boite((1.8, .36, 2.45), (0, 0, 1.24), matiere(BLEU, .45), .13, r)

    def devant(x, z):
        return (x, -.2 + (z - 1.24) * .2, z)
    boite((1.44, .08, .55), devant(0, 2.0), matiere('#CDEFD9', .25), .05, r)
    boite((.5, .09, .1), devant(.38, 1.96), matiere(ENCRE, .5), .01, r)
    for i in range(4):
        for j in range(3):
            c = AMBRE if i == 3 else BLANC
            if i == 3 and j == 2:
                c = VERT
            boite((.3, .14, .33), devant(-.54 + i * .36, 1.45 - j * .46), matiere(c, .45), .06, r)


def caisse():   # pièces et billets
    for k in range(5):
        cylindre(.56, .17, (-.5 + (k % 2) * .05, -.15, .09 + k * .19), matiere(OR, .25, .35), .04)
    for k in range(3):
        cylindre(.56, .17, (.62 - (k % 2) * .05, -.42, .09 + k * .19), matiere('#F59E0B', .25, .35), .04)
    anneau(.34, .035, (.62, -.42, .56), matiere('#FDE68A', .3, .3), (PI / 2, 0, 0))
    anneau(.34, .035, (-.5, -.15, .94), matiere('#FDE68A', .3, .3), (PI / 2, 0, 0))
    for k, c in enumerate(('#059669', VERT, '#34D399')):
        boite((1.75, .07, .95), (.25 + k * .05, .55 - k * .13, .95 + k * .1), matiere(c, .6), .02, (-.1, -.12 + k * .1, 0))
    cylindre(.25, .04, (.36, .23, 1.2), matiere('#D1FAE5', .5), .01, (PI / 2 - .1, 0, 0))


def retours():
    boite((1.5, 1.2, 1.05), (0, .1, .53), matiere(CARTON, .85), .04)
    boite((.28, 1.22, 1.07), (0, .1, .53), matiere('#F3D9A8', .5), .02)
    f = matiere('#BE185D', .4)
    anneau(.82, .17, (.05, -.1, 1.35), f, (0, 0, 0), -.15 * PI, .98 * PI)
    plaque([(-.46, .0), (.46, .0), (0, -.66)], .36, (-.77, -.1, 1.38), f, .05)


def boutiques():
    boite((2.1, 1.3, 1.6), (0, 0, .8), matiere(CLAIR, .7), .04)
    boite((2.3, 1.5, .16), (0, 0, 1.66), matiere(PROFOND, .6), .05)
    boite((1.7, .14, .46), (0, -.72, 1.98), matiere(AMBRE, .4), .05)
    boite((1.52, .14, .3), (0, -.76, 1.98), matiere(NUIT, .5), .03)
    n = 6
    for k in range(n):
        w = 2.3 / n
        m = matiere(VIOLET if k % 2 == 0 else BLANC, .6)
        x = -1.15 + w * (k + .5)
        boite((w, .62, .08), (x, -.92, 1.4), m, .02, (.42, 0, 0))
        cylindre(w / 2, .07, (x, -1.2, 1.2), m, .01, (PI / 2, 0, 0))
    boite((.5, .08, .95), (-.6, -.66, .48), matiere(AMBRE, .45), .03)
    boite((.95, .08, .62), (.42, -.66, .72), matiere('#FDE68A', .4, 0, 1.2), .03)


def profil():   # réglages
    g = matiere('#7C7A99', .35, .35)
    r = (PI / 2, 0, 0)
    cylindre(.88, .5, (0, 0, 1.2), g, .07, r)
    for k in range(8):
        a = k * PI / 4
        boite((.42, .48, .5), (1.0 * math.cos(a), 0, 1.2 + 1.0 * math.sin(a)), g, .08, (0, -a + PI / 2, 0))
    cylindre(.5, .56, (0, 0, 1.2), matiere(VIOLET, .4), .05, r)
    cylindre(.24, .62, (0, 0, 1.2), matiere(BLANC, .4), .04, r)


def ia():   # le robot qui conseille
    boite((1.8, 1.3, 1.45), (0, 0, .95), matiere(BLANC, .35), .3)
    boite((1.42, .2, .82), (0, -.62, 1.0), matiere(NUIT, .2), .18)
    for s in (-1, 1):
        sphere(.15, (s * .34, -.73, 1.06), matiere(CYAN, .3, 0, 2.2), (1, .5, 1.15))
        cylindre(.27, .24, (s * 1.0, 0, .95), matiere(VIOLET, .4), .06, (0, PI / 2, 0))
    anneau(.2, .035, (0, -.745, .88), matiere(CYAN, .3, 0, 2.2), (0, 0, 0), PI * 1.15, PI * 1.85)
    cylindre(.055, .5, (0, 0, 1.88), matiere(METAL, .3, .7), .01)
    sphere(.17, (0, 0, 2.2), matiere(ROSE, .35))


def plan():
    pts = [((1.25 if k % 2 == 0 else .58) * math.sin(k * PI / 5), 1.25 + (1.25 if k % 2 == 0 else .58) * math.cos(k * PI / 5)) for k in range(10)]
    plaque(pts, .55, (0, 0, 0), matiere(OR, .3, .2), .12)


def plus():   # toutes les fonctions
    for x, z, c in ((-.6, 1.75, VIOLET), (.6, 1.75, ROSE), (-.6, .55, AMBRE), (.6, .55, VERT)):
        boite((1.0, .5, 1.0), (x, 0, z), matiere(c, .4), .2)


# ─── Prise de vue : même lumière, même angle, chaque objet remplit son carré ───
scene.world = bpy.data.worlds.new('jour')
scene.world.use_nodes = True
fond = next(x for x in scene.world.node_tree.nodes if x.type == 'BACKGROUND')
fond.inputs['Color'].default_value = hexa('#EDE6FF')
fond.inputs['Strength'].default_value = .75
lampe('AREA', (-4, -6, 7), 430, '#FFF1DE', 3.5, (0, 0, 1))
lampe('AREA', (6, -3, 4), 170, '#E4D8FF', 4, (0, 0, 1))
lampe('AREA', (0, 6, 5), 190, '#F9C6E4', 3, (0, 0, 1.4))
decor = set(bpy.data.objects)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.type = 'ORTHO'
scene.collection.objects.link(cam)
scene.camera = cam
decor.add(cam)
scene.render.resolution_x = scene.render.resolution_y = COTE
reglages_rendu(ECHANTILLONS)

LACET, PLONGEE = math.radians(24), math.radians(17)
d = Vector((-math.sin(LACET) * math.cos(PLONGEE), -math.cos(LACET) * math.cos(PLONGEE), math.sin(PLONGEE)))
cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()

for objet in (accueil, vente, stock, credits, rapports, categories, clients, equipe, fournisseurs, livraisons,
              commandes, inventaire, caisse, retours, boutiques, profil, ia, plan, plus):
    nom = objet.__name__
    if CHOISIS and nom not in CHOISIS:
        continue
    for o in set(bpy.data.objects) - decor:
        bpy.data.objects.remove(o, do_unlink=True)
    objet()
    bpy.context.view_layer.update()
    # Cadrage : on projette les sommets réels sur l'écran, et on centre.
    droite, haut = cam.matrix_world.to_3x3() @ Vector((1, 0, 0)), cam.matrix_world.to_3x3() @ Vector((0, 1, 0))
    dg = bpy.context.evaluated_depsgraph_get()
    us, vs = [], []
    for o in set(bpy.data.objects) - decor:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        for v in me.vertices:
            p = o.matrix_world @ v.co
            us.append(p.dot(droite))
            vs.append(p.dot(haut))
        e.to_mesh_clear()
    cu, cv = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
    cam.data.ortho_scale = max(max(us) - min(us), max(vs) - min(vs)) * 1.05
    cam.location = droite * cu + haut * cv + d * 20
    scene.render.filepath = f'{SORTIE}/section-{nom}.png'
    bpy.ops.render.render(write_still=True)
    print('IMAGE', nom)
print('FINI')
