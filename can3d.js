// Revolved body, crimped rims and nozzle projected from model space.
(()=>{
const ctx=canView.getContext('2d'),pi=Math.PI,cos=Math.cos,sin=Math.sin
let W,H,prev=0
new ResizeObserver(()=>{
 const d=Math.min(2,devicePixelRatio)
 W=canView.width=Math.round(canView.clientWidth*d)
 H=canView.height=Math.round(canView.clientHeight*d)
}).observe(canView)
const metal=[[0,'#383b40'],[.08,'#969da7'],[.22,'#fcffff'],[.3,'#c4c8ce'],[.56,'#686e78'],[.76,'#333740'],[.93,'#a0a3a7'],[1,'#35373c']]
const black=[[0,'#060707'],[.17,'#363940'],[.3,'#282a2f'],[.78,'#08090b'],[.98,'#27292b'],[1,'#0a0c0d']]
function render(t){
 requestAnimationFrame(render)
 if(!W||!H||!started||document.hidden||t-prev<30)return
 prev=t
 const k=Math.max(0,1-(t-kick)/600),j=k*k*sin((t-kick)*.052),s=Math.min(H/326,W/245)
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H)
 ctx.translate(W*.5,H*.46+j*30*s);ctx.scale(s,s)
 ctx.rotate(.12+tilt+j*.42+.025*sin(t*.0015))
 const pitch=.245+.07*sin(t*.001)+.23*j,yaw=-.22+.16*sin(t*.0013)+j*.45
 const cp=cos(pitch),sp=sin(pitch)
 function P(x,y,z){
   const depth=z*cp-y*sp,f=850/(850-depth)
   return [x*f,(y*cp+z*sp)*f]
 }
 function surface(r,y,u){return P(r*sin(u+yaw),y,r*cos(u+yaw))}
 function path(points,paint,edge){
   ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i])
   ctx.closePath();ctx.fillStyle=paint;ctx.fill()
   if(edge){ctx.lineWidth=.65;ctx.strokeStyle=edge;ctx.stroke()}
 }
 function ring(y,r,front=true){
   let points=[]
   for(let i=0;i<=48;i++){let u=pi*(i/48-.5);points.push(P(r*sin(u),y,r*cos(u)*(front?1:-1)))}
   return points
 }
 function lathe(y0,r0,y1,r1,paint,top){
   const points=ring(y0,r0).concat(ring(y1,r1).reverse())
   let g=paint
   if(Array.isArray(paint)){g=ctx.createLinearGradient(-r0,0,r0,0);for(let [x,col] of paint)g.addColorStop(x,col)}
   path(points,g)
   if(top)path(ring(y1,r1).concat(ring(y1,r1,false).reverse()),top,'#ffffff50')
 }
 function wrap(u0,u1,y0,y1,paint,r=46){
   let line=[];for(let i=0;i<=24;i++)line.push(surface(r,y0,u0+(u1-u0)*i/24))
   for(let i=24;i>=0;i--)line.push(surface(r,y1,u0+(u1-u0)*i/24))
   path(line,paint)
 }
 lathe(122,44,116,46,metal)
 lathe(117,46,-69,46,black)
 lathe(106,46,64,46,a.c)
 lathe(65,46,61,46,'#e9e9e4')
 lathe(-44,46,-68,46,a.c)
 for(let i=0;i<7;i++){
   let u=-.76+i*.215
   if(u+yaw> -1.52&&u+yaw<1.4)wrap(u,u+.14,-32,47-i*8,i<pressure*7?a.c:'#54575a')
 }
 for(let i=0;i<24;i++){
   let u=-.7+i*.06
   if(u+yaw> -1.5&&u+yaw<1.5)wrap(u,u+(i%3?.016:.04),76,92,'#151618')
 }
 let shine=ctx.createLinearGradient(-46,0,46,0)
 for(let [x,c] of [[0,'#0009'],[.12,'#fff0'],[.2,'#fff4'],[.29,'#fff0'],[.64,'#0001'],[.83,'#0008'],[1,'#fff1']])shine.addColorStop(x,c)
 lathe(116,46,-68,46,shine)
 lathe(124,44,120,47,metal);lathe(120,47,116,47,metal)
 lathe(-68,46,-73,47,metal,'#b1b7bb')
 lathe(-73,45,-80,43,metal);lathe(-80,43,-89,36,metal);lathe(-89,36,-96,23,metal,'#696b6e')
 lathe(-96,24,-101,24,metal,'#989da1')
 lathe(-101,9,-109,9,black)
 let cap=a.p?-104:-110
 lathe(cap,16,cap-21,16,black,'#50545a')
 function port(r,col,z){let pts=[];for(let i=0;i<36;i++){let u=i*pi/18;pts.push(surface(z,cap-11+r*sin(u),cos(u)*r/16))}path(pts,col)}
 port(6,'#eee',16.4);port(4,a.c,16.8);port(1.8,'#101113',17)
}
requestAnimationFrame(render)
})()
