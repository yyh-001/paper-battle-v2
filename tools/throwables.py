"""Original stylised props for the 2.5D battle animation.

Run from project root with Blender 4.3. The last argument is optional.
blender -b -t 2 -P tools/throwables.py -- orb /tmp/props [frame]
montage /tmp/props/orb??.png -tile 6x4 -geometry +0+0 -background none -quality 93 assets/fx/orb.webp
Repeat for pine, flask and tide. Orthographic width is 3.6 units.
"""
import bpy, sys
from math import pi, sin, cos, sqrt
from mathutils import Vector
from pathlib import Path

key, out, *single = sys.argv[sys.argv.index('--')+1:]
dest=Path(out)
dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.max_bounces=2
s.cycles.use_denoising=False
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=208
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Night')
s.world.color=(.34,.4,.52)
s.render.use_persistent_data=True

def node(name,src,pos):
    x=bpy.data.objects.new(name,src)
    s.collection.objects.link(x)
    x.location=pos
    return x

root=node('Flying piece',None,(0,0,0))
cam=bpy.data.cameras.new('Film')
s.camera=node('View',cam,(0,-12,0))
s.camera.rotation_euler=(pi/2,0,0)
cam.type='ORTHO'
cam.ortho_scale=3.6
for pos,color,power,size in [
    ((-3,-4,5),(1,.83,.68),880,3),
    ((4,1,3),(.35,.66,1),1150,2.7),
    ((2,-2,-4),(1,.42,.17),350,2.3),
    ((-2,3,-1),(.83,.89,1),690,2.8)]:
    lamp=bpy.data.lights.new('Rim','AREA')
    lamp.energy,lamp.color,lamp.size=power,color,size
    light=node('Studio',lamp,pos)
    light.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()

def metal(title,color,reflect=.75,rough=.31,strength=.16,emit=0):
    m=bpy.data.materials.new(title)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    main=nodes.get('Principled BSDF')
    for field,value in [('Base Color',(*color,1)),('Metallic',reflect),('Roughness',rough),('Emission Color',(*color,1)),('Emission Strength',emit)]:
        main.inputs[field].default_value=value
    if strength:
        noise=nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=34
        noise.inputs['Detail'].default_value=3
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=strength
        bump.inputs['Distance'].default_value=.032
        m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs['Normal'],main.inputs['Normal'])
    return m

iron=metal('Forged blue steel',(.042,.064,.098),.8,.36,.25)
brass=metal('Rubbed brass',(.56,.26,.054))
bronze=metal('Bronze',(.27,.106,.035))
silver=metal('Nickel',(.46,.48,.48),.88,.26)
pine=metal('Forest enamel',(.145,.202,.052),.48,.37,.23)
aqua=metal('Tide glass',(.06,.72,1),.2,.23,.04,3.2)
amber=metal('Ember glaze',(.45,.047,.006),.44,.18,.02,.12)
wax=metal('Woven linen',(.56,.35,.19),.04,.69,.45)
red=metal('Wax seal',(.42,.015,.006),.12,.36)

def finish(o,mat,bevel=0,smooth=True):
    o.parent=root
    o.data.materials.append(mat)
    if smooth:
        for f in o.data.polygons: f.use_smooth=True
    if bevel:
        b=o.modifiers.new('Edge highlights','BEVEL')
        b.width=bevel
        b.segments=3
        b.harden_normals=True
        o.modifiers.new('Facet normals','WEIGHTED_NORMAL')
    return o

def ball(pos,scale,mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,location=pos)
    o=finish(bpy.context.object,mat)
    o.scale=scale
    return o

def tube(z,r,h,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=(0,0,z))
    return finish(bpy.context.object,m,min(.023,h*.26),False)

def hoop(pos,r,b,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(location=pos,rotation=rot,major_segments=48,minor_segments=10,major_radius=r,minor_radius=b)
    return finish(bpy.context.object,m)

def box(pos,scale,m,rot=(0,0,0),bevel=.033):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos,rotation=rot)
    o=bpy.context.object
    for v in o.data.vertices:
        v.co=Vector([v.co[i]*val for i,val in enumerate(scale)])
    return finish(o,m,bevel,False)

def studs(z,r,n,m):
    for j in range(n):
        a=2*pi*j/n
        ball((cos(a)*r,sin(a)*r,z),(.054,.054,.054),m)

if key=='orb':
    ball((0,0,0),(1,1,1),iron)
    tube(0,1.008,.225,bronze)
    for z in (-.118,.118): hoop((0,0,z),.998,.027,brass)
    studs(0,1.006,14,brass)
    for z in (-.70,.70): hoop((0,0,z),.713,.021,bronze)
    tube(.932,.385,.132,bronze)
    tube(1.05,.26,.244,iron)
    tube(1.166,.299,.085,brass)
    tube(1.213,.132,.065,wax)
elif key=='pine':
    # Individual rounded plates read even at hand-card scale.
    ball((0,0,-.12),(.714,.714,1.024),iron)
    for j in range(6):
        z=(j-2.5)*.322
        r=.721*sqrt(1-(z/1.084)**2)
        for i in range(11):
            a=i*2*pi/11
            tilt=.68*z
            box((r*cos(a),r*sin(a),z-.12),(.20,r*.56,.317+.071*abs(z)),pine,(0,-tilt,a),.043)
    tube(.921,.38,.16,bronze)
    tube(1.034,.264,.167,iron)
    box((.105,0,1.205),(.91,.33,.2),silver)
    box((.721,0,.962),(.165,.33,.714),silver,(0,-.58,0))
    box((.956,0,.061),(.147,.33,1.334),silver,(0,-.074,0))
    box((-.13,-.18,1.15),(.162,.16,.19),brass)
    hoop((-.61,-.17,1.13),.303,.044,silver,(pi/2,0,0))
elif key=='tide':
    ball((0,0,0),(.84,.84,.84),iron)
    tube(0,.866,.173,bronze)
    hoop((0,0,0),.869,.032,aqua)
    for z in [-.48,.48]:
        hoop((0,0,z),.69,.025,brass)
    for i in range(12):
        a=i*pi/3+(i//6)*pi/6
        v=Vector((cos(a),sin(a),.58 if i<6 else -.58)).normalized()
        bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=.175,radius2=.04,depth=.575,location=v*1.048)
        spike=finish(bpy.context.object,brass,.012,False)
        spike.rotation_euler=v.to_track_quat('Z','Y').to_euler()
        ball(v*1.344,(.067,.067,.067),aqua)
    for z in (-.9,.9): tube(z,.245,.23,bronze)
    hoop((0,0,-1.11),.176,.046,silver,(pi/2,0,0))
elif key=='flask':
    tube(-.47,.579,1.47,amber)
    ball((0,0,.245),(.579,.579,.423),amber)
    tube(.81,.213,.64,amber)
    tube(1.105,.252,.166,brass)
    tube(1.236,.158,.216,wax)
    for z in (-1.146,-.10): hoop((0,0,z),.57,.035,brass)
    tube(-.517,.584,.485,wax)
    for z in (-.76,-.68,-.356,-.28): hoop((0,0,z),.585,.022,bronze)
    for i in range(4):
        a=i*pi/2
        box((.59*cos(a),.59*sin(a),-.515),(.047,.402,.402),red,(pi/4,0,a),.015)
        box((.622*cos(a),.622*sin(a),-.515),(.023,.18,.18),brass,(pi/4,0,a),.01)
    for i in range(4): hoop((0,0,.797+i*.059),.216,.032,wax)
else:
    raise ValueError(key)

for i in ([int(single[0])] if single else range(24)):
    t=i/23
    root.rotation_euler=(.35*cos(2*pi*t+.2),0,(-.47+3.65*t if key=='pine' else .15+4.32*t))
    s.render.filepath=str(dest/f'{key}{i:02}.png')
    bpy.ops.render.render(write_still=True)
