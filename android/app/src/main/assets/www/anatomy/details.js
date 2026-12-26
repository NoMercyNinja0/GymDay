/* A fitted, weighted garment. The anatomical layer remains visible for hip targets. */
window.GDShorts=function(T,skel,scene){
 const objects=[],mat=new T.MeshStandardMaterial({color:0x24252a,roughness:.73,side:T.DoubleSide});
 const seam=new T.MeshStandardMaterial({color:0x414249,roughness:.64,side:T.DoubleSide});
 function band(side,rings,material){
  const n=56,points=[],idx=[],indices=[],weights=[];
  for(let r=0;r<rings.length;r++){
   const [y,rx,rz,z0,cx,thigh,pow]=rings[r];
   for(let i=0;i<n;i++){
    const u=i*2*Math.PI/n,s=Math.sin(u),c=Math.cos(u),sp=a=>Math.sign(a)*Math.pow(Math.abs(a),pow||1);
    const x=side*cx+rx*sp(s),z=z0+rz*sp(c);
    const bone=side?side<0?23:27:x<0?23:27;
    points.push(x,y,z);indices.push(1,bone,0,0);weights.push(1-thigh,thigh,0,0);
    if(r>0){const a=(r-1)*n+i,b=(r-1)*n+(i+1)%n;idx.push(a,b,a+n,b,b+n,a+n)}
   }
  }
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));g.computeVertexNormals();
  const mesh=new T.SkinnedMesh(g,material);mesh.bind(skel,new T.Matrix4());mesh.frustumCulled=false;scene.add(mesh);objects.push(mesh);
 }
 band(0,[[.712,.151,.079,.084,0,.66,.72],[.745,.164,.093,.078,0,.44,.78],[.788,.174,.107,.077,0,.21,.83],[.84,.173,.113,.082,0,.06,.88],[.875,.166,.114,.094,0,.02,.9],[.914,.156,.108,.104,0,0,.88],[.929,.152,.106,.107,0,0,.88]],mat);
 band(0,[[.907,.159,.111,.102,0,0,.88],[.912,.159,.112,.103,0,0,.88],[.931,.154,.109,.106,0,0,.88]],seam);
 for(const side of [-1,1]){
  band(side,[[.64,.090,.089,.085,.086,1],[.67,.091,.091,.085,.086,.99],[.71,.086,.081,.084,.084,.87],[.756,.087,.089,.077,.082,.56],[.799,.084,.089,.076,.077,.29],[.828,.077,.09,.076,.071,.1]],mat);
  band(side,[[.639,.091,.090,.085,.086,1],[.648,.092,.091,.085,.086,1]],seam);
 }
 return {get visible(){return objects[0].visible},update(list){const show=!list.some(n=>/glute|adductor|abductor|hip flexor|lower rectus|oblique|vastus|femoris|hamstrings|erector/i.test(n));for(const m of objects)m.visible=show},
 destroy(){for(const m of objects)m.geometry.dispose();mat.dispose();seam.dispose()}};
};
