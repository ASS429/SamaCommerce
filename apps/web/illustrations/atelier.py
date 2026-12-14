# Outils communs aux illustrations 3D (boutique.py, icones.py) : matières, formes,
# lampes et réglages de rendu. Se charge depuis Blender, ne s'exécute pas seul.
import bpy, math
from mathutils import Vector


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
    bpy.context.scene.collection.objects.link(o)
    return o


def reglages_rendu(echantillons):
    """Fond transparent, couleurs fidèles à la charte, carte graphique si elle existe."""
    scene = bpy.context.scene
    r = scene.render
    r.film_transparent = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    r.engine = 'CYCLES'
    scene.cycles.samples = echantillons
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
