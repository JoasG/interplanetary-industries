// Exterior shells in metres. The roof section is closed so the clerestories also
// read correctly from the end of a bay and at near-ground camera angles.
import * as THREE from 'three';
import { box, cylinder, member, mesh, label } from './model-tools.js';

function shed(g, m, x, z, width, depth, eave, rise, wall, ridge = .5) {
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2, 0);
  shape.lineTo(depth / 2, 0);
  shape.lineTo(depth / 2, eave);
  shape.lineTo(depth * (.5 - ridge), eave + rise);
  shape.lineTo(-depth / 2, eave);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {depth:width, bevelEnabled:false});
  geometry.rotateY(Math.PI / 2);
  const uv = geometry.attributes.uv;
  const pos=geometry.attributes.position, normal=geometry.attributes.normal;
  for(let i=0;i<uv.count;i++) {
    const u=Math.abs(normal.getX(i))>.7 ? pos.getZ(i) : pos.getX(i);
    const v=Math.abs(normal.getY(i))>.7 ? pos.getZ(i) : pos.getY(i);
    uv.setXY(i,u/9,v/9);
  }
  mesh(g, geometry, wall, x-width/2, .2, z);
  const peak = z + depth * (ridge - .5);
  for (const edge of [z-depth/2-.23,z+depth/2+.23]) {
    const run = edge - peak;
    const roof = box(g,m.roof,width+.55,.18,Math.hypot(run,rise),x,eave+rise/2+.31,(edge+peak)/2);
    roof.rotation.x = Math.atan(rise/run);
  }
  for(const side of [-1,1]) {
    box(g,m.slab,width,1.1,.16,x,.66,z+side*depth/2);
    box(g,m.steel,width+.55,.24,.23,x,eave+.23,z+side*(depth/2+.2));
  }
}

function glazing(g,m,x,z,w,y,h) {
  box(g,m.glass,w,h,.14,x,y,z);
  for(let dx=-w/2; dx<=w/2; dx+=2.45) box(g,m.silver,.10,h,.21,x+dx,y,z);
  box(g,m.silver,w+.2,.13,.22,x,y-h/2,z);
}

function shutter(g,m,x,z,w,h,raised=0) {
  box(g,m.dark,w+.55,h+.42,.26,x,raised+h/2+.21,z);
  box(g,m.steel,w,h,.2,x,raised+h/2+.12,z+.16);
  for(let y=.45;y<h;y+=.48) box(g,m.silver,w,.045,.045,x,raised+y,z+.28,false);
  for(const side of [-1,1]) cylinder(g,m.yellow,.13,.14,1.22,x+side*(w/2+.42),.63,z+.74,8);
}

function sign(g,m,text,x,y,z) {
  label(g,text,{width:9,height:1.55,x,y,z,background:'#253e46'});
}
function airHandler(g,m,x,y,z) {
  box(g,m.dark,4.7,.35,2.65,x,y+.18,z);
  box(g,m.silver,4.45,1.5,2.5,x,y+1,z);
  for(const dx of [-1,1]) {
    cylinder(g,m.dark,.85,.85,.14,x+dx,y+1.79,z,18);
    for(let i=-2;i<=2;i++)box(g,m.silver,1.42-Math.abs(i)*.16,.045,.055,x+dx,y+1.88,z+i*.25);
  }
  for(let j=0;j<5;j++)box(g,m.steel,3.8,.065,.09,x,y+.55+j*.19,z+1.28);
}

export function productionHall(g,m,site,id) {
  const {width:w,depth:d}=site;
  const front=d/2;
  if(id==='structures') {
    // Parallel forming lines with glazed northlights.
    for(let i=0;i<3;i++) {
      const z=-d/2+(i+.5)*d/3;
      shed(g,m,0,z,w,d/3-.16,9,3.8,m.zinc,.13);
      glazing(g,m,0,z-d/6+.9,w*.92,10.6,2.4);
      box(g,m.glass,w*.96,.14,3.97,0,11.25,z-d/6+.83).rotation.x=-1.14;
    }
    // Roof monitors sit above the paired forming lines.
    for(const z of [-d*.29,d*.06]) {
      box(g,m.steel,w*.76,1.35,2.4,-w*.03,13,z);
      glazing(g,m,-w*.03,z+1.23,w*.73,13.13,.91);
      box(g,m.enamel,w*.78,.21,2.95,-w*.03,13.77,z);
    }
    for(const x of [-w*.28,w*.17]) shutter(g,m,x,front+.18,8,6.6);
  } else if(id==='assembly' || id==='hif') {
    const side=d*.27;
    const recess=id==='hif'?1.5:0;
    shed(g,m,-recess/2,-side/2,w-recess,d-side,15.2,2.65,m.enamel);
    if(recess) {
      // Door slides over an opaque recessed back wall during rollout.
      const west=-d/2, east=d/2-side;
      for(const [a,b] of [[west,-4.7],[4.7,east]]) box(g,m.enamel,recess,15.2,b-a,w/2-recess/2,7.8,(a+b)/2);
      box(g,m.enamel,recess,8.75,9.4,w/2-recess/2,11.225,0);
      box(g,m.dark,.06,6.45,9.4,w/2-recess+.1,3.625,0);
    }
    shed(g,m,-w*.10,(d-side)/2,w*.80,side,6.4,1,m.zinc);
    glazing(g,m,0,front-side+.16,w*.91,11.7,2.1);
    for(const x of [-w*.31,-w*.09]) shutter(g,m,x,front+.12,5.4,4.9);
    for(const x of [-w*.35,-w*.15,w*.13,w*.33]) {
      const z=-side/2-2;
      box(g,m.steel,5,.54,3.8,x,17.8,z);
      box(g,m.glass,4.7,.16,3.45,x,18.16,z).rotation.x=-.14;
    }
    for(const x of [-w*.33,w*.23]) airHandler(g,m,x,7.65,d*.36);
    const portal=new THREE.Group();
    g.add(portal);
    portal.position.set(w/2+.22,0,id==='hif'?0:-side/2);
    portal.rotation.y=Math.PI/2;
    if(id!=='hif') shutter(portal,m,0,0,15,12);
    for(const side of [-1,1]) box(portal,m.steel,.65,13.3,1.4,side*8,6.65,0);
    box(portal,m.hazard,16.7,.95,1.4,0,13.05,0);
    for(let x=-w*.47;x<w*.49;x+=7) box(g,m.silver,.24,7.7,.32,x,11.7,front-side+.2);
  } else if(id==='engine') {
    shed(g,m,-w*.17,-d*.13,w*.66,d*.74,12.4,2,m.charcoalPanel);
    shed(g,m,w*.33,0,w*.34,d,8,1.5,m.zinc);
    shed(g,m,-w*.17,d*.37,w*.66,d*.26,5.2,.65,m.slab);
    glazing(g,m,-w*.17,d*.24+.13,w*.60,9.8,1.8);
    for(const x of [-w*.33,-w*.12]) shutter(g,m,x,front+.12,5,4.2);
    for(const x of [w*.22,w*.39]) {
      cylinder(g,m.silver,.59,.79,8.5,x,12.7,-d*.18,16);
      cylinder(g,m.steel,.8,.69,.38,x,17,-d*.18,16);
      airHandler(g,m,x,9.45,d*.1);
    }
    box(g,m.steel,w*.52,.68,2.45,-w*.17,14.4,-d*.13);
    for(const x of [-w*.34,-w*.16,w*.005]) {
      cylinder(g,m.silver,.81,1.05,1.4,x,15.2,-d*.13,16);
      cylinder(g,m.dark,.87,.87,.17,x,15.96,-d*.13,16);
    }
    // A louvred service wall feeds the two roof exhaust risers.
    for(const x of [w*.23,w*.40]) {
      box(g,m.steel,4.7,2.4,.29,x,2.15,front+.18);
      for(let j=0;j<9;j++) box(g,m.silver,4.4,.10,.29,x,1.15+j*.24,front+.39);
    }
    for(let x=-w*.48;x<w*.15;x+=5.4)box(g,m.silver,.10,6.65,.16,x,9.24,d*.24+.13);
    for(const x of [-w*.38,-w*.29]) {
      box(g,m.silver,1.35,1.05,1.95,x,5.98,front-1.6);
      member(g,m.pipe,[x,12,d*.24+.85],[x,12,d*.24-.1],.42,true);
      member(g,m.pipe,[x,6.4,front-1],[x,6.4,d*.24+.85],.42,true);
      member(g,m.pipe,[x,6.4,d*.24+.85],[x,12,d*.24+.85],.42,true);
    }
  } else {
    shed(g,m,0,0,w,d,6.7,1.6,id==='warehouse'?m.warmPanel:m.zinc);
    const count=Math.max(2,Math.floor(w/8));
    box(g,m.slab,w*.91,1,2.8,0,.52,front+1.25);
    for(let i=0;i<count;i++) shutter(g,m,(i-(count-1)/2)*w/(count+.55),front+.18,3.15,3.8,1);
    box(g,m.steel,w*.94,.24,4.4,0,5.5,front+1.85);
  }
  const names={engine:'II   /   PROPULSION',structures:'II   /   FORMING',assembly:'II   /   ASSEMBLY',warehouse:'II   /   FREIGHT',test_workshop:'II   /   SERVICE',hif:'II   /   INTEGRATION'};
  sign(g,m,names[id],id==='engine'?w*.32:0,id==='engine'?6.5:id==='warehouse'?6.14:5.95,front+.33);
}

export function campusOffice(g,m,site,id) {
  const {width:w,depth:d}=site;
  const admin=id==='admin', h=admin?7.2:4.7;
  box(g,m.concrete,w,h,d,0,h/2,0);
  for(const s of [-1,1]) {
    const facade=new THREE.Group();
    g.add(facade); facade.position.z=s*(d/2+.13); facade.rotation.y=s===1?0:Math.PI;
    glazing(facade,m,0,0,w*.93,h-1.6,1.85);
    if(admin) glazing(facade,m,-w*.1,0,w*.7,2.15,1.68);
    box(facade,m.enamel,w+.3,.3,.75,0,h-.54,0);
  }
  box(g,m.roofWarm,w+.6,.3,d+.55,0,h+.1,0);
  if(!admin) {
    box(g,m.slab,w*.59,2.5,d*.57,-w*.11,h+1.3,0);
    glazing(g,m,-w*.11,d*.285+.09,w*.55,h+1.47,.98);
    box(g,m.roof,w*.62,.28,d*.62,-w*.11,h+2.67,0);
    cylinder(g,m.silver,.05,.11,4,w*.3,h+2,0,8);
  }
  airHandler(g,m,-w*.29,h+.28,-d*.34);
  box(g,m.dark,2.2,2.35,.2,w*.32,1.2,d/2+.16);
  box(g,m.steel,5,.25,2.9,w*.32,2.75,d/2+1.2);
  for(const dx of [-2,2]) box(g,m.silver,.13,2.64,.13,w*.32+dx,1.32,d/2+2.45);
}

export function serviceWing(g,m,site) {
  const {width:w,depth:d,form}=site;
  const apron = Math.min(4,d*.24);
  box(g,m.concrete,w,.32,d,0,.06,0);
  const shellDepth=d-apron;
  const h={office:3.7,plant:3.6,clean:7.8,forming:9,bay:11,dock:6.1}[form];
  const front=d/2-apron;
  shed(g,m,0,-apron/2,w-.6,shellDepth,h,form==='office'?.35:1.55,
    form==='plant'?m.steel:form==='forming'?m.warmPanel:m.enamel);
  if(form==='office') glazing(g,m,0,front+.12,w*.81,2.1,1.52);
  else if(form==='plant') {
    for(const dx of [-.22,.22]) airHandler(g,m,w*dx,h+1.6,-apron/2);
    for(let i=0;i<6;i++) box(g,m.dark,w*.55,.14,.15,0,1.1+i*.29,front+.13);
  } else {
    shutter(g,m,0,front+.18,Math.min(w*.62,form==='bay'?11:6),h*.67);
    if(form==='dock') box(g,m.steel,w,.17,apron,0,h-.3,d/2-apron/2);
    if(form==='forming'||form==='bay') glazing(g,m,0,front+.12,w*.86,h-.82,1.1);
  }
}

export function researchCenter(g, m) {
  // High-bay laboratories share a central glazed analysis and circulation block.
  box(g, m.concrete, 30, .32, 20, 0, .06, 0);
  shed(g, m, -9.1, -1.35, 10.8, 15.9, 6.4, 1.1, m.enamel);
  shed(g, m, 9.1, -.65, 10.8, 17.3, 6.8, .9, m.silver);
  box(g, m.slab, 8.6, 8.75, 16.4, 0, 4.45, -.25);
  box(g, m.roof, 9.05, .28, 17, 0, 8.88, -.25);
  glazing(g, m, 0, 8.02, 7.7, 6.22, 2.5);
  glazing(g, m, 0, -8.51, 7.5, 6.2, 1.9);
  box(g, m.glass, 2.4, 2.55, .16, 0, 1.49, 8.18);
  box(g, m.steel, 5, .19, 2.12, 0, 3.04, 8.85);
  shutter(g, m, -9.1, 6.7, 4.9, 4.25);
  shutter(g, m, 9.1, 8.1, 5.1, 4.6);
  glazing(g, m, -9.1, 6.73, 7.9, 5.2, .95);
  glazing(g, m, 9.1, 8.12, 7.9, 5.65, .95);
  airHandler(g, m, 0, 9, -2.8);
  sign(g, m, 'RESEARCH  /  RD–01', 0, 7.96, 8.16);
  label(g, 'PROPULSION', { width: 5.7, height: .88, x: -9.1, y: 6, z: 6.81, background: '#253e46' });
  label(g, 'STRUCTURES', { width: 5.7, height: .88, x: 9.1, y: 6.43, z: 8.18, background: '#253e46' });
}
