// Fixed crossed canopy cards throughout the scene. The silhouette, sunlit leaf
// clusters and branch gaps are painted once and shared by every instance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './model-tools.js';

export function coastalCanopy() {
  const size=256, canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'), random=seeded(1814);
  function branch(x,y,length,angle,depth) {
    const ex=x+Math.cos(angle)*length, ey=y+Math.sin(angle)*length;
    ctx.strokeStyle=depth>2?'#766952':'#6e7353';
    ctx.lineWidth=Math.max(.8,depth*depth*.28); ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
    if(depth>0) {
      for(const side of [-1,1]) branch(ex,ey,length*(.63+random()*.13),angle+side*(.29+random()*.45),depth-1);
    } else {
      for(let i=0;i<34;i++) {
        const a=random()*Math.PI*2,r=Math.sqrt(random());
        const lx=ex+Math.cos(a)*r*14, ly=ey+Math.sin(a)*r*11;
        const tint=30+random()*15+(1-ly/200)*18;
        ctx.fillStyle='hsl('+(66+random()*22)+',22%,'+tint+'%)';
        ctx.beginPath();ctx.ellipse(lx,ly,1.3+random()*3.8,1+random()*2.9,a,0,Math.PI*2);ctx.fill();
      }
    }
  }
  for(const [x,angle,length] of [[121,-2.16,42],[125,-1.7,51],[130,-1.22,48],[129,-.91,36]]) branch(x,235,length,angle,5);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  const planes=[0,Math.PI/3,2*Math.PI/3].map(angle=>{
    const g=new THREE.PlaneGeometry(3.5,3.8);g.translate(0,.27,0);g.rotateX(.31);g.rotateY(angle);return g;
  });
  const geometry=mergeGeometries(planes);
  // Upward-biased normals keep adjacent cards from alternating light and dark.
  const normals=geometry.attributes.normal;
  for(let i=0;i<normals.count;i++)normals.setXYZ(i,0,1,0);
  const material=new THREE.MeshLambertMaterial({map:texture,alphaTest:.32,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return {geometry,material};
}
