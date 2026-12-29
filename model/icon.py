import sys; import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT+'/model'); os.makedirs(ROOT+'/out',exist_ok=True)
from chars import *
reset(); body('hero'); s=bpy.context.scene; s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True
shot(ROOT+'/out/icon_b.png',(.95,2.0,1.60),(.0,.02,1.53),640,640,200,112,2.2,.12)
for nm,c,e in(('K',(.45,.85,1),4.5),('R',(1,.5,.2),3.2)): l=bpy.data.objects[nm]; l.data.color=c; l.data.energy=e
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.01,.025,.04,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=1; s.render.film_transparent=False; bpy.ops.render.render(write_still=True)
