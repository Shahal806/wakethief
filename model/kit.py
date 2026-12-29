import bpy, bmesh, math, random
from mathutils import Vector, Matrix
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
MATS={}
SPEC={'hull':((.045,.052,.06),.6,.55),'deck':((.06,.062,.066),.35,.75),'plate':((.11,.12,.13),.8,.42),'dark':((.012,.013,.016),.5,.6),'rust':((.16,.055,.025),.4,.8),'steel':((.32,.33,.35),1,.32),
 'red':((.30,.02,.015),.3,.5),'glow':((1,.42,.12),0,.5),'lamp':((1,.82,.55),0,.5),'cyan':((.35,.85,1),0,.5),'glass':((.01,.02,.03),.9,.08),
 'cloth':((.022,.022,.027),0,.92),'armor':((.075,.08,.09),.85,.38),'bone':((.42,.38,.31),.25,.55),'leather':((.055,.03,.018),0,.7),'gold':((.5,.27,.07),1,.35),'blade':((.6,.63,.68),1,.16),'redcloth':((.2,.008,.01),0,.9)}
EMIT={'glow':14,'lamp':8,'cyan':9}
def mat(n):
    if n in MATS and n in bpy.data.materials: return bpy.data.materials[n]
    c,m,r=SPEC[n]; M=bpy.data.materials.new(n); M.use_nodes=True; b=M.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Metallic'].default_value=m; b.inputs['Roughness'].default_value=r
    if n in EMIT: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=EMIT[n]
    MATS[n]=M; return M
def obj(name,bm,m,smooth=False,bevel=0,seg=2,sub=0,ang=35):
    me=bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    for x in (m if isinstance(m,(list,tuple)) else [m]): me.materials.append(mat(x))
    if smooth or bevel or sub: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    if bevel: q=o.modifiers.new('b','BEVEL'); q.width=bevel; q.segments=seg; q.limit_method='ANGLE'; q.angle_limit=math.radians(ang); q.harden_normals=True
    return o
def box(x,y,z,sx,sy,sz,m='hull',bevel=.06,taper=(1,1),shift=(0,0),rot=0,name='box',seg=1):
    """x,y centre; z base. taper/shift act on the top face"""
    bm=bmesh.new(); v=[]
    for k,(tx,ty) in enumerate(((1,1),taper)):
        for a,b in ((-1,-1),(1,-1),(1,1),(-1,1)): v.append(bm.verts.new((a*sx/2*tx+(shift[0] if k else 0),b*sy/2*ty+(shift[1] if k else 0),k*sz)))
    for f in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)): bm.faces.new([v[i] for i in f])
    o=obj(name,bm,m,bevel=min(bevel,min(sx,sy,sz)*.3),seg=seg); o.location=(x,y,z); o.rotation_euler[2]=rot; return o
def cyl(a,b,r,m='steel',n=12,r2=None,name='cyl',bevel=0):
    a,b=Vector(a),Vector(b); d=b-a; bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length)
    o=obj(name,bm,m,smooth=True,bevel=bevel or r*.08,seg=1); o.matrix_world=Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(); return o
def ball(c,r,m,s=(1,1,1),n=20):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=n//2,radius=r); o=obj('ball',bm,m,smooth=True); o.location=c; o.scale=s; return o
def loft(rings,m,n=16,name='loft',sub=1,cap=True,power=2.0,bevel=0):
    """rings: (z, rx, ry, ox, oy[, power])"""
    bm=bmesh.new(); R=[]
    for q in rings:
        z,rx,ry,ox,oy=q[:5]; p=q[5] if len(q)>5 else power; r=[]
        for i in range(n):
            t=2*math.pi*i/n; c,s=math.cos(t),math.sin(t)
            r.append(bm.verts.new((ox+rx*math.copysign(abs(c)**(2/p),c),oy+ry*math.copysign(abs(s)**(2/p),s),z)))
        R.append(r)
    for a,b in zip(R,R[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    if cap: bm.faces.new(list(reversed(R[0]))); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return obj(name,bm,m,smooth=True,sub=sub,bevel=bevel)
def sheet(pts,faces,m,thick=.02,sub=1,bevel=0,name='sheet'):
    bm=bmesh.new(); v=[bm.verts.new(p) for p in pts]
    for f in faces: bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=obj(name,bm,m,smooth=True)
    q=o.modifiers.new('t','SOLIDIFY'); q.thickness=thick; q.offset=1
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    if bevel: q=o.modifiers.new('b','BEVEL'); q.width=bevel; q.segments=1
    return o
def mirror(o):
    c=o.copy(); c.data=o.data.copy(); 
    for q in list(c.modifiers): pass
    bpy.context.scene.collection.objects.link(c)
    c.matrix_world=Matrix.Scale(-1,4,(1,0,0))@o.matrix_world; return c
def join(objs,name,origin=(0,0,0)):
    dg=bpy.context.evaluated_depsgraph_get(); dg.update(); out=bmesh.new(); names=[]; 
    me=bpy.data.meshes.new(name)
    bpy.context.view_layer.update()
    for o in objs:
        ev=o.evaluated_get(dg); m=bpy.data.meshes.new_from_object(ev); m.transform(Matrix.Translation(-Vector(origin))@o.matrix_world)
        if o.matrix_world.determinant()<0: m.flip_normals()
        idx=[]
        for x in m.materials:
            if x.name not in names: names.append(x.name)
            idx.append(names.index(x.name))
        mi=[idx[p.material_index] if idx else 0 for p in m.polygons]; m.polygons.foreach_set('material_index',mi)
        out.from_mesh(m); bpy.data.meshes.remove(m)
    out.to_mesh(me); out.free()
    for n in names: me.materials.append(mat(n))
    for o in objs: bpy.data.objects.remove(o,do_unlink=True)
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=origin; return o
def boxuv(o,scale=.25,layer='UV0'):
    me=o.data; uv=me.uv_layers.get(layer) or me.uv_layers.new(name=layer); M=o.matrix_world
    for p in me.polygons:
        n=p.normal; a=max(range(3),key=lambda i:abs(n[i]))
        for l in p.loop_indices:
            v=me.vertices[me.loops[l].vertex_index].co
            uv.data[l].uv=((v.y,v.z),(v.x,v.z),(v.x,v.y))[a][0]*scale,((v.y,v.z),(v.x,v.z),(v.x,v.y))[a][1]*scale
def bake_ao(o,path,size,samples=24,dist=3):
    me=o.data; uv=me.uv_layers.new(name='UV1'); me.uv_layers.active=uv
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1,island_margin=.0012); bpy.ops.object.mode_set(mode='OBJECT')
    im=bpy.data.images.new('ao',size,size); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples
    if not s.world: s.world=bpy.data.worlds.new('w')
    s.world.light_settings.distance=dist
    for m in me.materials:
        t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; t.name='AO'; m.node_tree.nodes.active=t
    bpy.ops.object.bake(type='AO',margin=4)
    im.filepath_raw=path; im.file_format='PNG'; im.save()
    for m in me.materials: m.node_tree.nodes.remove(m.node_tree.nodes['AO'])
def export(path,objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format='GLB',export_apply=True,export_yup=True,export_draco_mesh_compression_enable=False,export_animations=False,export_extras=True)
def shot(path,cam,look,w=960,h=640,samples=24,lens=35,key=3,world=.25):
    s=bpy.context.scene; c=bpy.data.objects.get('Cam')
    if not c: c=bpy.data.objects.new('Cam',bpy.data.cameras.new('Cam')); s.collection.objects.link(c)
    c.data.lens=lens; c.data.clip_end=2000; c.location=cam; c.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); s.camera=c
    for nm,rot,e,col in (('K',(.7,.3,.6),key,(1,.86,.7)),('R',(1.2,0,3.6),key*1.2,(.55,.75,1))):
        l=bpy.data.objects.get(nm)
        if not l: l=bpy.data.objects.new(nm,bpy.data.lights.new(nm,'SUN')); s.collection.objects.link(l)
        l.rotation_euler=rot; l.data.energy=e; l.data.color=col; l.data.angle=.1
    if not s.world: s.world=bpy.data.worlds.new('w')
    s.world.use_nodes=True; s.world.node_tree.nodes['Background'].inputs[0].default_value=(.35,.45,.6,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=world
    s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=False; s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.view_transform='AgX'; s.render.filepath=path; bpy.ops.render.render(write_still=True)
