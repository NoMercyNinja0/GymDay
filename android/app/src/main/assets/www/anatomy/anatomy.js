/* GymDay 1.50, from ChatGPT's pack for build 79 (fix150a.py). The parts table (exparts.js) stays the single source of exercise scores.
   rows (part -> [anatomical name, the 3D body's mesh groups]), roles, connect and refine are the pack's, untouched: they decide what is
   red and blue and shape the 3D body. Changed for the app (fix150b.py): where the pictures are found (art), and chips() in the app's style. */
window.GDAnatomy = (()=>{
 const rows={
  upperChest:['Chest · clavicular region','pec_clav'],midChest:['Chest · sternal region','pec_stern'],lowerChest:['Chest · lower region','pec_abd'],
  frontDelt:['Anterior deltoid','delt_front'],sideDelt:['Lateral deltoid','delt_side'],rearDelt:['Posterior deltoid','delt_rear'],
  bicepsLong:['Biceps · long head','biceps_long'],bicepsShort:['Biceps · short head','biceps_short'],brachialis:['Brachialis','brachialis'],
  tricepsLong:['Triceps · long head','triceps_long'],tricepsLat:['Triceps · lateral head','triceps_lat'],tricepsMed:['Triceps · medial head','triceps_med'],
  latsUpper:['Lats · upper region','lats'],latsLower:['Lats · lower region','lats_lower'],rhomboids:['Rhomboids','rhomboids'],
  upperTraps:['Upper trapezius','traps_upper'],midTraps:['Middle trapezius','traps_mid'],lowerTraps:['Lower trapezius','traps_lower'],teres:['Teres major','teres_major'],
  absUpper:['Upper rectus abdominis','rectus_upper'],absLower:['Lower rectus abdominis','rectus_lower'],obliques:['Obliques','obliques'],
  brachiorad:['Brachioradialis','brachioradialis'],foreFlex:['Forearm flexors','forearm_flex'],foreExt:['Forearm extensors','forearm_ext'],
  rectusFem:['Rectus femoris','quads_rf'],vastusLat:['Vastus lateralis','quads_vl'],vastusMed:['Vastus medialis','quads_vm'],
  hamsOuter:['Biceps femoris','hams_bf'],hamsInner:['Medial hamstrings','hams_st','hams_sm'],
  gluteMain:['Gluteus maximus','glute_max'],gluteSide:['Gluteus medius','glute_med'],
  gastroMed:['Gastrocnemius · medial head','gastroc'],gastroLat:['Gastrocnemius · lateral head','gastroc_lat'],soleus:['Soleus','soleus'],
  lowerBack:['Erector spinae','erectors'],adductors:['Hip adductors','adductors','gracilis','pectineus'],
  hipFlexors:['Hip flexors','iliopsoas','sartorius','tfl','quads_rf'],abductors:['Hip abductors','glute_med','tfl'],
  tibialis:['Tibialis anterior','tibialis'],neck:['Neck','neck'],rotatorCuff:['Rotator cuff','cuff'],serratus:['Serratus anterior','serratus']
 };
 // The pack's five picture sheets, as supplied (anatomy/art/*.jpg): which cell of which sheet is which picture.
 const tiles={upper:['chest','shoulders','biceps','triceps'],core:['back','traps','abs','obliques'],legs:['quads','hamstrings','glutes','calves'],other:['forearms','lowerback','adductors','weight'],equipment:['barbell','dumbbell','kettlebell','cable','machine','smith','treadmill','mat','bench']};
 // One cell of a sheet as an element's background. 1.50 fix: the sheet is named from the page (the pack used CSS variables holding
 // relative URLs, which the browser resolved against the page instead of the stylesheet: every picture was a black square).
 function art(key){
  for(const [file,items] of Object.entries(tiles)){
   const i=items.indexOf(key);if(i<0)continue;
   const n=Math.sqrt(items.length);
   return 'background-image:url(anatomy/art/'+file+'.jpg);background-size:'+n*100+'% '+n*100+'%;background-position:'+(i%n)*100/(n-1)+'% '+Math.floor(i/n)*100/(n-1)+'%;background-repeat:no-repeat;background-color:#000;aspect-ratio:1';
  }return '';
 }
 function equipment(e){
  if(/^(kb-|kettlebell|turkish-get-up)/.test(e.id))return 'kettlebell';
  if(e.id==='treadmill')return 'treadmill';
  if(e.id==='bench-dip')return 'bench';
  return ({Dumbbell:'dumbbell',Barbell:'barbell',Cable:'cable',Machine:'machine',Smith:'smith'})[e.equip]||'';
 }
 const GEAR={barbell:'Barbell',dumbbell:'Dumbbell',kettlebell:'Kettlebell',cable:'Cable machine',machine:'Machine',smith:'Smith machine',treadmill:'Treadmill',bench:'Bench'};
 function gear(e){const k=equipment(e);return k?{key:k,name:GEAR[k],style:art(k)}:null}
 function roles(ex,only){
  const all=Object.keys(ex.parts||{}).filter(k=>rows[k]&&ex.parts[k]>0).sort((a,b)=>ex.parts[b]-ex.parts[a]);
  if(!all.length)return {p:ex.primary||[],s:ex.secondary||[],all};
  const peak=ex.parts[all[0]],p=[],s=[];
  for(const k of all) if(!only||only===k) (ex.parts[k]===peak?p:s).push(rows[k][0]);
  return {p,s,all};
 }
 function connect(L){
  for(const r of Object.values(rows))L.LABELS[r[0]]=r.slice(1);
  for(const [k,g] of Object.entries(L.LABELS)){
   if(g.includes('gastroc')&&!g.includes('gastroc_lat')&&k!==rows.gastroMed[0])g.push('gastroc_lat');
   if(g.includes('lats')&&!g.includes('lats_lower')&&k!==rows.latsUpper[0])g.push('lats_lower');
  }
  L.LABELS['Lats (lower)']=['lats_lower'];
 }
 // Split calf heads by connected surfaces, not a vertical colour cut. The lat is one continuous muscle.
 function refine(head,pos,grp,idx){
  const G=head.groups,calf=G.indexOf('gastroc'),lat=G.indexOf('lats');
  if(G.includes('gastroc_lat'))return;
  const lateral=G.push('gastroc_lat')-1,lower=G.push('lats_lower')-1;
  const roots=new Map(), sums=new Map();
  function root(i){let r=i;while(roots.has(r))r=roots.get(r);if(r!==i)roots.set(i,r);return r}
  for(const c of head.chunks) for(let j=c.i0;j<c.i0+c.in_;j+=3){
   let i=c.v0+idx[j];if(grp[i]!==calf)continue;
   let a=root(i);for(let k=1;k<3;k++){let b=root(c.v0+idx[j+k]);if(a!==b)roots.set(b,a)}
  }
  for(let i=0;i<grp.length;i++)if(grp[i]===calf){
   let r=root(i),s=sums.get(r)||[0,0];s[0]+=Math.abs(pos[i*3]);s[1]++;sums.set(r,s)
  }
  for(let i=0;i<grp.length;i++){
   const j=i*3,x=pos[j],y=pos[j+1],z=pos[j+2],ax=Math.abs(x),sign=Math.sign(x);
   if(grp[i]===calf){const s=sums.get(root(i));if(s[0]/s[1]>.070)grp[i]=lateral}
   if(grp[i]===lat && y<1.065+ax*.44)grp[i]=lower;
   const g=G[grp[i]];
   // Gentle envelope changes in bind space, tapering to zero at joints. Preserve the rig, hands and prop anchors.
   const bell=(m,w)=>Math.exp(-(((y-m)/w)**2));
   const expand=(cx,cz,dx,dz)=>{pos[j]+=sign*(ax-cx)*dx;pos[j+2]+=(z-cz)*dz};
   if(/^(biceps_|triceps_|brachialis|coracobrachialis)/.test(g)){
    let t=bell(1.164,.101);expand(.211-(y-1.05)*.208,.065,.37*t,.72*t);
    if(g.startsWith('biceps'))pos[j+2]+=.018*t;
   }else if(g.startsWith('delt_'))expand(.145,.070,.30,.45);
   else if(g.startsWith('pec_')){
    const t=bell(1.232,.102)*Math.min(1,ax/.050);pos[j+2]+=.029*t;pos[j]+=sign*.009*t;
   }
   else if(g==='obliques'||g==='lats'||g==='lats_lower'){pos[j]+=sign*.017*bell(1.165,.118)}
   else if(g==='neck'||g==='traps_upper')expand(0,.068,.18*bell(1.394,.061),.22*bell(1.394,.061));
   else if(g.startsWith('rectus_')){const t=bell(1.045,.12);pos[j+2]+=.008*t+.004*t*Math.cos((y-1.054)*85)}
   else if(g==='head'||g==='eye'||g==='pupil'||g==='iris'){pos[j]*=1.045;pos[j+1]=1.527+(y-1.527)*1.018}
   else if(g.startsWith('forearm_')||g==='brachioradialis'){let t=bell(.978,.087);expand(.210+(.99-y)*.17,.076,.22*t,.25*t)}
   else if(/^(quads_|hams_|adductors|sartorius|itband)/.test(g)){let t=bell(.590,.13);expand(.082,.083,.13*t,.19*t)}
   else if(g.startsWith('gastroc')||g==='soleus'){let t=bell(.268,.108);expand(.07,.060,.19*t,.30*t)}
  }
 }
 // 1.50: the muscle heads of an exercise as the app's own chips, under the app's own words, with the app's names for the parts
 // (BodyFig.name); data-region is the part, data-title its anatomical name (shown while it is the one picked)
 const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const TAP='Tap a muscle to see only it. Tap it again to show all.';
 function chips(e){
  const {p,s,all}=roles(e);if(!all.length)return '';
  const nm=k=>(window.BodyFig&&window.BodyFig.name(k))||rows[k][0];
  const row=(label,list,tone)=>!list.length?'':'<div class="tm-row gd-line gd-'+tone+'"><i class="tm-dot '+tone+'" aria-hidden="true"></i><div class="grow"><div class="tm-k">'+label+'</div><div class="gd-chips">'+list.map(n=>{
   const k=all.find(t=>rows[t][0]===n);return '<button type="button" class="chip" aria-pressed="false" data-region="'+k+'" data-title="'+esc(n)+'">'+esc(nm(k))+'</button>'}).join('')+'</div></div></div>';
  return '<div class="tm-names gd-parts">'+row('Main muscles',p,'red')+row('Also works',s,'blue')+'<p class="xs dim gd-tap" aria-live="polite">'+TAP+'</p></div>';
 }
 return {rows,tiles,roles,connect,refine,art,equipment,gear,chips,TAP};
})();
