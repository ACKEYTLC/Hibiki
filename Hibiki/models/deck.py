"""H-02. Dimensions in millimetres, XY = deck, Z = spindle axis."""
import bpy, os, math, bmesh
from mathutils import Vector, Matrix, Euler
from math import cos, sin, pi, radians
bpy.ops.wm.read_factory_settings(use_empty=True)
base=os.path.dirname(os.path.abspath(__file__))
mats={}
def finish(name,c,metal,rough):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*c,1)
    m.metallic=metal
    m.roughness=rough
    m.use_nodes=True
    node=m.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value=(*c,1)
    node.inputs["Metallic"].default_value=metal
    node.inputs["Roughness"].default_value=rough
    mats[name]=m
finish('Nickel',(.55,.52,.46),.94,.24)
finish('Alloy',(.72,.67,.57),.88,.32)
finish('Obsidian',(.023,.027,.031),.65,.30)
finish('Patina',(.13,.123,.104),.87,.276)
finish('Rubber',(.011,.009,.008),.05,.58)
finish('Honey',(.67,.34,.074),.86,.225)
finish('Vermilion',(.61,.035,.008),.16,.249)
finish('Ivory',(.925,.777,.50),.08,.44)
finish('Lead',(.083,.25,.37),.17,.48)
finish('Copper',(.59,.115,.027),.8,.224)
finish('Jade',(.019,.282,.123),.1,.338)
finish('Lamp',(1,.185,.026),.2,.25)
layer='Chassis'
pieces={}
frame=Matrix.Identity(4)
def pos(x,y,z):return Matrix.Translation((x,y,z))
def angle(a,axis='Z'):return Matrix.Rotation(radians(a),4,axis)
def mesh(mat):
    key=(layer,mat)
    if key not in pieces:pieces[key]=bmesh.new()
    return pieces[key]
def box(mat,x,y,z,w,h,d,bevel=0,rot=0):
    bm=mesh(mat)
    vs=bmesh.ops.create_cube(bm,size=1,matrix=frame@pos(x,y,z)@angle(rot)@Matrix.Diagonal((w,h,d,1)))['verts']
    if bevel:
        es=set(e for v in vs for e in v.link_edges)
        bmesh.ops.bevel(bm,geom=list(es),offset=min(bevel,.47*min(w,h,d)),segments=3,affect='EDGES',harden_normals=True)
def spindle(mat,x,y,z,r,d,n=64,top=None,rotation=None):
    bm=mesh(mat)
    A=frame@pos(x,y,z)
    if rotation is not None:A=A@rotation
    vs=bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=top if top is not None else r,depth=d,matrix=A)['verts']
    for face in set(f for v in vs for f in v.link_faces):
        if len(face.verts)==4:face.smooth=True
def rod(mat,a,b,r,n=20,rt=None):
    D=Vector(b)-Vector(a)
    spindle(mat,*((Vector(a)+Vector(b))*.5),r,D.length,n,rt,D.to_track_quat('Z','Y').to_matrix().to_4x4())
def screw(x,y,z,r=1.4,spin=37):
    spindle('Patina',x,y,z,r,.36,28)
    spindle('Alloy',x,y,z+.218,r*.934,.09,28)
    for a in [spin,spin+90]:box('Obsidian',x,y,z+.274,r*1.36,r*.247,.041,0,a)
def lathe(x,y,z,profile,ori=None):
    for (m,r,h,rt) in profile:
        spindle(m,x,y,z+h*.5,r,h,112,rt,ori)
        z+=h
def ring(mat,x,y,z,R,n,w,h,d):
    for i in range(n):
        a=360*i/n
        box(mat,x+R*cos(radians(a)),y+R*sin(radians(a)),z,w,h,d,0,a)
I=Matrix.Identity(4)
# Isolation feet and upper controls
for x in [-143,231]:
    for y in [-137,137]:
        lathe(x,y,-68,[('Rubber',22,5,23),('Patina',22,2,25),('Alloy',25,6,25),('Rubber',24.5,6,24.5),('Obsidian',27,7,27)])
for x,y in [(-145,-135),(-145,134),(246,-139)]:
    lathe(x,y,0,[('Obsidian',16.8,1.6,17),('Patina',15.5,1.1,15.5),('Alloy',13.8,9,13.8),('Nickel',13.8,1,12.9),('Patina',12.23,.1,12.23)])
    ring('Obsidian',x,y,6.9,13.826,88,.26,.32,7.2)
    box('Ivory',x,y+8,12.04,.866,6,.105)
for x in [-109,-85]:
    box('Obsidian',x,-149,1,20,16,2,1)
    box('Alloy',x,-149,3.5,18,14,5,.675)
    box('Lamp' if x==-109 else 'Rubber',x,-146,6.1,6.5,.84,.22)
for x in [170,210]:
    box('Obsidian',x,-37,1,12,123,1.88,1.2)
    box('Rubber',x,-37,2.084,3,111,.76,.24)
    for i in range(41):
        box('Ivory',x-5.05,-87+2.5*i,2.04,1.9 if i%5 else 3.44,.21,.136)
    y=-27 if x==170 else -55
    box('Patina',x,y,5.09,14.7,13,7.166,1.27)
    for k in range(-3,4):box('Ivory' if not k else 'Alloy',x,y+k*1.45,8.687,12,.56 if k else 1,.277,.117)
for x in [235,245,255]:
    spindle('Obsidian',x,-101,1,3.3,2)
    spindle('Lamp' if x==235 else 'Patina',x,-101,2,2,2)
# Arm base, VTA lock, indexed collar and pivot
frame=pos(212,90,0)
lathe(0,0,0,[('Obsidian',49,2.9,49),('Patina',49,.84,47.9),('Alloy',44,3,43),('Rubber',41,2,41),
 ('Obsidian',36,6,36),('Honey',36,1,36),('Patina',34,7.4,34),('Nickel',34,1.6,33),('Obsidian',28,4,28),
 ('Nickel',22,4,22),('Patina',19,8,19),('Alloy',19,2,18),('Obsidian',16,5,16)])
ring('Nickel',0,0,16,34,92,.39,.36,4.8)
ring('Rubber',0,0,22,31,72,2,.34,.31)
for q in [0,120,240]:screw(45*cos(radians(q)),45*sin(radians(q)),3.89,1.85,q+23)
lathe(32,-19,6,[('Nickel',8.6,6,8.6),('Obsidian',8.6,6,8.6),('Patina',8.6,1,7.6)])
ring('Ivory',32,-19,19.06,6.4,15,1.26,.341,.14)
rod('Nickel',(31,-21,14),(38,-47,20),1.344)
rod('Rubber',(38,-47,20),(41,-56,22),2.6)
frame=I
lathe(240,-42,0,[('Obsidian',10,4,10),('Patina',6,6,6),('Alloy',4,33,4),('Obsidian',5,6,6)])
for side in [-1,1]:box('Obsidian',240+side*6,-42,52,3,7,13,1.2)
# Dynamic coordinates. Pitch about the trunnion, yaw about the VTA stack.
layer='Gimbal'
spindle('Patina',0,0,-12,16,4)
for s in [-1,1]:
    box('Patina',s*15,0,-3,6.3,15,23,1.85)
    for x,r,m in [(17,7.2,'Obsidian'),(19,5.39,'Nickel'),(20,3.981,'Patina'),(21,2.31,'Honey')]:
        rod(m,(x*s,0,0),((x+1.52)*s,0,0),r,48)
box('Alloy',0,0,10.3,35.8,12,6,2.1)
screw(0,0,13.3,3.9)
layer='Arm'
rod('Patina',(0,0,0),(0,63,0),5.6,52)
rod('Nickel',(-13,0,0),(13,0,0),9.43,48)
for start,end,r,m in [(17,20,12,'Rubber'),(20,24,14.22,'Patina'),(24,25,14.4,'Honey'),(25,33,15,'Obsidian'),
                       (33,35,14.33,'Nickel'),(35,51,15.14,'Alloy'),(51,52,14,'Patina'),(52,56,13.86,'Obsidian')]:
    rod(m,(0,start,0),(0,end,0),r,96)
frame=pos(0,42,0)@angle(-90,'X')
ring('Patina',0,0,0,15.16,102,.37,.28,12.8)
ring('Ivory',0,0,-13,15.04,42,.31,.41,4)
frame=I
tube=[(0,-5,0),(0,-22,0),(2,-54,0),(4,-87,0),(3,-114,0),(.2,-138,0),(-6,-160,0),(-14,-174,0),(-24,-191,0),(-28.34,-198.16,0)]
def spline(mat,points,r,steps=9,N=28):
    bm=mesh(mat)
    vs=list(map(Vector,points));P=[vs[0]]+vs+[vs[-1]];path=[]
    for a,b,c,d in zip(P,P[1:],P[2:],P[3:]):
        for i in range(steps):
            t=i/steps
            path.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
    path.append(P[-1]);prev=[]
    for i,p in enumerate(path):
        tangent=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
        n=tangent.cross(Vector((0,0,1))).normalized();b=tangent.cross(n)
        row=[bm.verts.new(frame@(p+r*(n*cos(j*2*pi/N)+b*sin(j*2*pi/N)))) for j in range(N)]
        if prev:
            for j in range(N):bm.faces.new([prev[j-1],prev[j],row[j],row[j-1]]).smooth=True
        prev=row
spline('Nickel',tube,4.17,7,48)
for y,r,h,mat in [(-7,6.4,7,'Patina'),(-12,5.9,3,'Alloy'),(-15,5.66,3,'Rubber')]:
    rod(mat,(0,y,0),(0,y-h,0),r,48)
# Removable headshell. Stylus tip is (-42, -228, -21.5) in arm coordinates.
frame=pos(-42,-228,0)@angle(-24.75)
for y,r,h,mat in [(38,5,5,'Nickel'),(33,6,1,'Rubber'),(32,6.35,6,'Alloy'),(26,6,.92,'Honey'),
                  (25.12,5.4,1.75,'Obsidian'),(23.4,5.42,4.61,'Patina')]:
    rod(mat,(0,y,0),(0,y-h,0),r,64)
frame0=frame
frame=frame@pos(0,29,0)@angle(90,'X')
ring('Patina',0,0,0,6.362,56,.228,.32,4.76)
frame=frame0
box('Obsidian',0,16,.12,14,8,6.75,1.48)
box('Patina',0,13,3.1,18.8,7.51,1.94,.63)
for x,w in [(-9,2.6),(9,2.6),(0,5.5)]:
    box('Obsidian',x,3,3.1,w,17,2,.58)
for x in [-6.31,6.31]:
    box('Obsidian',x,-4.83,3.1,6.18,1.826,2,.45)
    box('Obsidian',x,9.7,3.1,6.18,1.826,2,.45)
    spindle('Nickel',x,2.72,4.14,2.467,.52)
    screw(x,2.72,4.48,1.88,41+x)
    spindle('Nickel',x,2.72,1,1.47,4.33)
box('Obsidian',0,-5.25,2.2,20.73,2.51,3.74,.89)
box('Honey',0,-6.556,2.74,16.76,.184,.26,.055)
for side in [-1,1]:
    for j in range(6):box('Honey',side*10.336,-3+2.5*j,3,.194,.59,.7,.068)
spline('Patina',[(8,11,3.1),(11,10,4),(18.84,7,9.72),(24,5.1,11),(26,4.12,11)],1.16)
box('Rubber',26,4.1,11,5.78,4.872,1.913,.752,-17)
box('Patina',0,2.81,.226,17.44,13.56,3.54,.591)
box('Vermilion',0,2.83,-6.68,13.89,15.25,11.27,1.205)
box('Honey',0,-4.907,-6.393,9.34,.346,4.26,.183)
box('Obsidian',0,1.51,-12.448,11.386,11.48,2.68,.876)
box('Vermilion',0,1.93,-14.662,9.33,10.18,2.22,.549)
box('Rubber',0,3.19,-15.86,5.352,5.586,1.773,.628)
rod('Nickel',(0,3.24,-16.58),(0,-.028,-20.34),.477,24,.207)
rod('Ivory',(0,0,-20.17),(0,0,-21.5),.297,16,.022)
for i,m in enumerate(['Jade','Vermilion','Ivory','Lead']):
    s=(-1,1)[i%2];z=-4.32-(i//2)*3.14
    rod('Honey',(s*3,9.9,z),(s*3,12.5,z),.841)
    spline(m,[(s*3,12,z),(s*(4+i),14.5,z),(s*(5+i),18.4,z-1.24),(s*2,21,-4.6),(s,22,-3)],.684,5,12)
# Export one mesh per material per assembly, no hundreds of per-screw draw calls.
roots={}
for (assembly,mat),bm in pieces.items():
    if assembly not in roots:
        root=roots[assembly]=bpy.data.objects.new(assembly,None)
        bpy.context.collection.objects.link(root)
        if assembly!='Chassis':root.location=(212,90,54)
    me=bpy.data.meshes.new(assembly+'_'+mat)
    bm.to_mesh(me);bm.free();me.update()
    obj=bpy.data.objects.new(me.name,me)
    bpy.context.collection.objects.link(obj);obj.parent=roots[assembly];me.materials.append(mats[mat])
bpy.context.scene.unit_settings.system='METRIC'
bpy.context.scene.unit_settings.scale_length=.001
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(base,'H02.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(base,'..','public','objects','H02.glb'),export_format='GLB',export_yup=True,export_materials='EXPORT')
