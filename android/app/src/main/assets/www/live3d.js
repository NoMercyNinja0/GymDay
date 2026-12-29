/* GymDay live 3D (1.49): the anatomy figure drawn by the phone, playing an exercise as a smooth loop.
   Loads three.js (three.gd.js) and the body (body.json + body.bin) once, on first use. Each viewer has its own
   skeleton and materials and shares the body geometry. Exercise files come from bake_live.py (17 poses per rep). */
(function () {
  'use strict';
  const L = {};
  let THREE = null, bodyP = null;
  const base = () => (window.LIVE3D_BASE || '3d/');
  // 1.66: the new body's colours (the same as the muscle map's): skin, resting muscle, hair; a working muscle is cyan and glows, a helper is blue
  const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  let SKIN, MUS, HEADC, HAIR, MAIN, HELP, MAING, HELPG; const paints = () => { [SKIN, MUS, HEADC, HAIR, MAIN, HELP, MAING, HELPG] = ['#8D9DC2', '#6C80AE', '#97A6C8', '#2B3A63', '#19C8FF', '#3A86FF', '#22D8FF', '#2F6BF0'].map(c => lin(window.K178 ? window.K178(c) : c)); }; paints(); if (window.Colour178) window.Colour178.on(paints);          // 1.78 (63): turned with the rest
  const EAR = [0.0765, 1.5150, 0.0760];          // where an ear sits on the standing body (x to each side)
  const PLAIN = new Set(['other', 'bone', 'head', 'eye', 'iris', 'pupil', 'hand', 'foot', 'itband', 'achilles', 'shin_other']);
  const LABELS = {
    'Chest': ['pec_clav', 'pec_stern', 'pec_abd'], 'Mid chest': ['pec_stern'], 'Upper chest': ['pec_clav'], 'Lower chest': ['pec_abd'],
    'Front delts': ['delt_front'], 'Side delts': ['delt_side'], 'Rear delts': ['delt_rear'], 'Shoulders': ['delt_front', 'delt_side', 'delt_rear'],
    'Triceps': ['triceps_long', 'triceps_lat', 'triceps_med'], 'Triceps (long head)': ['triceps_long'],
    'Biceps': ['biceps_long', 'biceps_short'], 'Biceps (long head)': ['biceps_long'], 'Biceps (short head)': ['biceps_short'], 'Brachialis': ['brachialis'],
    'Forearms': ['brachioradialis', 'forearm_flex', 'forearm_ext'], 'Forearms (brachioradialis)': ['brachioradialis'],
    'Forearm flexors': ['forearm_flex'], 'Forearm extensors': ['forearm_ext'], 'Grip': ['forearm_flex'],
    'Lats': ['lats', 'teres_major'], 'Lats (lower)': ['lats'],
    'Upper back': ['traps_mid', 'rhomboids', 'teres_major', 'cuff'], 'Mid back': ['traps_mid', 'traps_lower', 'rhomboids'],
    'Upper traps': ['traps_upper'], 'Mid traps': ['traps_mid'],
    'Back': ['lats', 'traps_upper', 'traps_mid', 'traps_lower', 'rhomboids', 'teres_major', 'erectors'], 'Lower back': ['erectors'],
    'Abs': ['rectus_upper', 'rectus_lower'], 'Upper abs': ['rectus_upper'], 'Lower abs': ['rectus_lower'], 'Abs (lower)': ['rectus_lower'],
    'Core': ['rectus_upper', 'rectus_lower', 'obliques'], 'Obliques': ['obliques'], 'Serratus': ['serratus'],
    'Teres major': ['teres_major'], 'Rotator cuff': ['cuff'],
    'Glutes': ['glute_max', 'glute_med'], 'Glutes (side)': ['glute_med', 'tfl'], 'Abductors': ['glute_med', 'tfl'],
    'Quads': ['quads_rf', 'quads_vl', 'quads_vm'], 'Hamstrings': ['hams_bf', 'hams_st', 'hams_sm'],
    'Adductors': ['adductors', 'gracilis', 'pectineus'], 'Adductors (inner thigh)': ['adductors', 'gracilis', 'pectineus'],
    'Hip flexors': ['iliopsoas', 'sartorius', 'tfl', 'quads_rf'],
    'Calves': ['gastroc', 'soleus'], 'Calves (gastrocnemius)': ['gastroc'], 'Calves (soleus)': ['soleus'],
    'Legs': ['quads_rf', 'quads_vl', 'quads_vm', 'hams_bf', 'hams_st', 'hams_sm', 'glute_max', 'gastroc', 'soleus', 'adductors'],
    'Arms': ['biceps_long', 'biceps_short', 'triceps_long', 'triceps_lat', 'triceps_med', 'brachialis', 'brachioradialis'],
    'Neck': ['neck'], 'Shins': ['tibialis', 'shin_other']
  };
  L.LABELS = LABELS; window.GDAnatomy.connect(L);

  function script(src) {
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src)); document.head.appendChild(s); });
  }
  function get(url, type) {
    return new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = type;
      x.onprogress = e => { if (L.onProgress) L.onProgress(url, e.loaded, e.total || 0); };
      x.onload = () => (x.status === 200 || (x.status === 0 && x.response)) ? ok(x.response) : no(new Error(url + ' ' + x.status));
      x.onerror = () => no(new Error(url)); x.send();
    });
  }
  // the web sample keeps the body as gzip + base64 text (its host serves text, not .bin); the app reads body.bin directly
  async function fetchBody(url) {
    if (!/\.b64\.txt$/.test(url)) return get(url, 'arraybuffer');
    if (!('DecompressionStream' in window)) throw new Error('this browser is too old for the 3D body');
    const raw = atob((await get(url, 'text')).trim()), u8 = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
    return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  let can = null;          // 1.72: asked once: every question opened another drawing surface on the phone
  L.supported = function () {
    if (can !== null && window.__speed172 !== false) return can;
    try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); can = !!g; if (g) { const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } } catch (e) { can = false; }
    return can;
  };
  // 1.66: the new body is one smooth skin (body2.bin, from envelope.py) plus the head, hands and feet as they were
  function loadBody() {
    if (bodyP) return bodyP;
    bodyP = (async () => {
      if (!window.THREE) await script(base() + 'three.gd.js');
      THREE = window.THREE;
      const bodyFile = window.LIVE3D_BODY || 'body3m.bin';          // body2m.bin is the lighter one for phones; its list of contents has the same name with .json
      const [head, bin] = await Promise.all([get(base() + bodyFile.replace(/\.(bin|b64\.txt)$/, '.json'), 'json'), fetchBody(base() + bodyFile)]);
      const geos = head.parts.map(p => {
        const A = p.arrays, view = (n, T) => new T(bin, A[n][0], A[n][1]), g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(view('pos', Float32Array), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(view('nrm', Int8Array), 3, true));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(view('skin', Uint8Array), 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(view('wgt', Uint8Array), 4, true));
        g.setAttribute('agrp', new THREE.BufferAttribute(view('grp', Uint8Array), 1));
        g.setAttribute('aao', new THREE.BufferAttribute(view('ao', Uint8Array), 1, true));
        g.setAttribute('abd', new THREE.BufferAttribute(view('bd', Uint8Array), 1, true));
        g.setAttribute('acut', new THREE.BufferAttribute(view('cut', Uint8Array), 1, true));
        g.setIndex(new THREE.BufferAttribute(view('idx', Uint32Array), 1));
        g.computeBoundingSphere(); return g;
      });
      return { head, geos };
    })();
    bodyP.catch(() => { bodyP = null; });
    return bodyP;
  }
  L.preload = () => loadBody().then(() => true, () => false);

  function material(colors) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.0, side: THREE.DoubleSide });
    m.userData.u = { uCol: { value: colors.col }, uGlw: { value: colors.glw }, uEffort: { value: 1.0 }, uHair: { value: new THREE.Vector3(...HAIR) }, uHead: { value: new THREE.Vector3(...HEADC) }, uCover: { value: 1.0 }, uMask: { value: 0.0 }, uDQ: { value: colors.dq }, uDQS: { value: 1.0 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute float agrp; attribute float aao; attribute float abd; attribute float acut;
uniform vec3 uCol[64]; uniform vec3 uGlw[64]; uniform float uCover; uniform vec4 uDQ[72]; uniform float uDQS;
varying vec3 vGCol; varying vec3 vGlw; varying float vAO; varying float vBD; varying float vCut; varying vec3 vRest; varying vec4 vPaint;`)
        // the skin follows the bones as blended turns (dual quaternions), not blended matrices: a raised arm keeps its thickness
        .replace('#include <skinnormal_vertex>', `
int gdI0 = int(skinIndex.x + 0.5) * 2, gdI1 = int(skinIndex.y + 0.5) * 2, gdI2 = int(skinIndex.z + 0.5) * 2, gdI3 = int(skinIndex.w + 0.5) * 2;
vec4 gdR0 = uDQ[gdI0];
float gdS1 = dot(uDQ[gdI1], gdR0) < 0.0 ? -skinWeight.y : skinWeight.y, gdS2 = dot(uDQ[gdI2], gdR0) < 0.0 ? -skinWeight.z : skinWeight.z, gdS3 = dot(uDQ[gdI3], gdR0) < 0.0 ? -skinWeight.w : skinWeight.w;
vec4 gdR = skinWeight.x * gdR0 + gdS1 * uDQ[gdI1] + gdS2 * uDQ[gdI2] + gdS3 * uDQ[gdI3];
vec4 gdD = skinWeight.x * uDQ[gdI0 + 1] + gdS1 * uDQ[gdI1 + 1] + gdS2 * uDQ[gdI2 + 1] + gdS3 * uDQ[gdI3 + 1];
float gdLen = max(length(gdR), 1e-6); gdR /= gdLen; gdD /= gdLen;
mat4 gdSkinM = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW;
vec3 gdNl = (gdSkinM * vec4(objectNormal, 0.0)).xyz;
vec3 gdNq = objectNormal + 2.0 * cross(gdR.xyz, cross(gdR.xyz, objectNormal) + gdR.w * objectNormal);
objectNormal = normalize(mix(gdNl, gdNq, uDQS));`)
        .replace('#include <skinning_vertex>', `
vec3 gdPl = (gdSkinM * vec4(transformed, 1.0)).xyz;
vec3 gdPq = transformed + 2.0 * cross(gdR.xyz, cross(gdR.xyz, transformed) + gdR.w * transformed) + 2.0 * (gdR.w * gdD.xyz - gdD.w * gdR.xyz + cross(gdR.xyz, gdD.xyz));
transformed = mix(gdPl, gdPq, uDQS);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vGCol = uCol[int(agrp + 0.5)]; vGlw = uGlw[int(agrp + 0.5)]; vBD = abd; vAO = aao; vCut = acut; vRest = position;
// what may be painted on this point: shorts (not on an arm or a hand hanging by the hip), the head, an eye, a shoe
vPaint = vec4((abs(agrp-4.)>0.1 && (agrp<2. || agrp>21.5)) ? 1.0 : 0.0, abs(agrp-2.)<0.1 ? 1.0 : 0.0, (abs(agrp-3.)<0.1 || abs(agrp-59.)<0.1 || abs(agrp-60.)<0.1) ? 1.0 : 0.0, abs(agrp-5.)<0.1 ? 1.0 : 0.0);
if(uCover>0.5 && vPaint.x>0.5 && position.y>0.640 && position.y<0.936 && abs(position.x)<0.188){
 // the shorts are part of the skin: they can never slip or let the body poke through
 float hem = smoothstep(0.640,0.646,position.y) * (1.0 - smoothstep(0.930,0.936,position.y));
 transformed += normalize(objectNormal) * 0.0024 * hem;
}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uEffort; uniform float uMask; uniform float uCover; uniform vec3 uHair; uniform vec3 uHead;
varying vec3 vGCol; varying vec3 vGlw; varying float vAO; varying float vBD; varying float vCut; varying vec3 vRest; varying vec4 vPaint;`)
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `if (vCut < 0.5) discard;          // a hand, foot or the head begins a little inside its edge: a clean line, the skin under it
// painted for every dot of the picture from where it sits on the standing body, so edges stay clean however close the view
vec3 gdP = vRest; float gdAx = abs(gdP.x); vec3 gCol = vGCol; vec3 gGlw = vGlw; float gBD = vBD; float gAO = vAO;
if (uCover > 0.5 && vPaint.x > 0.5 && gdP.y > 0.640 && gdP.y < 0.936 && gdAx < 0.188) {          // the shorts, a paler waistband and hem
 float hem = smoothstep(0.640, 0.6425, gdP.y) * (1.0 - smoothstep(0.9335, 0.936, gdP.y));
 float band = max(smoothstep(0.910, 0.9115, gdP.y), 1.0 - smoothstep(0.6525, 0.654, gdP.y));
 gCol = mix(gCol, mix(vec3(0.020,0.036,0.085), vec3(0.050,0.092,0.20), band), hem); gGlw *= 1.0 - hem; gBD = mix(gBD, 1.0, hem); gAO = mix(gAO, 1.0, hem * 0.6);
}
if (vPaint.y > 0.5) {          // the head: hair, eyebrows and lips (a face, kept calm)
 float line = 1.507 + 0.065 * smoothstep(0.077, 0.17, gdP.z) - 0.025 * smoothstep(0.046, 0.078, gdAx) - 0.030 * (1.0 - smoothstep(0.000, 0.070, gdP.z));
 gCol = mix(gCol, uHair, smoothstep(line, line + 0.003, gdP.y));
 float by = gdP.y - 0.10 * (gdAx - 0.012) + 0.55 * max(0.0, gdAx - 0.040);
 float brow = smoothstep(0.010, 0.016, gdAx) * (1.0 - smoothstep(0.040, 0.058, gdAx)) * smoothstep(1.5362, 1.5398, by) * (1.0 - smoothstep(1.5428, 1.5466, by)) * step(0.13, gdP.z);
 gCol = mix(gCol, uHair, brow * 0.80);
 float ly = gdP.y + 14.0 * gdAx * gdAx;          // the line of the closed mouth, its corners a touch lower
 float lip = (1.0 - smoothstep(0.012, 0.023, gdAx)) * smoothstep(1.4560, 1.4580, ly) * (1.0 - smoothstep(1.4598, 1.4618, ly)) * step(0.165, gdP.z);
 gCol = mix(gCol, gCol * vec3(0.52,0.50,0.66), lip * 0.9);
}
if (vPaint.z > 0.5) {          // the eye: lids come down over it and up under it (skin, with a lash line), so it looks at ease
 float lidT = smoothstep(1.5200, 1.5212, gdP.y), lidB = 1.0 - smoothstep(1.5108, 1.5120, gdP.y);
 float lash = smoothstep(1.5186, 1.5198, gdP.y) * (1.0 - smoothstep(1.5216, 1.5228, gdP.y));
 gCol = mix(gCol, uHead * 0.93, max(lidT, lidB)); gCol = mix(gCol, uHair * 0.8, lash * 0.9);
}
if (vPaint.w > 0.5) {          // the shoe: a light sole, a dark upper with laces, a paler toe cap and heel
 float sole = 1.0 - smoothstep(-0.0600, -0.0588, gdP.y);
 float welt = (1.0 - smoothstep(-0.0575, -0.0563, gdP.y)) * (1.0 - sole);
 float toe = smoothstep(0.200, 0.214, gdP.z) * (1.0 - sole);
 float heel = (1.0 - smoothstep(0.020, 0.032, gdP.z)) * (1.0 - sole) * smoothstep(-0.056, -0.040, gdP.y);
 float xc = sign(gdP.x) * (0.071 + 0.28 * (gdP.z - 0.079));          // the middle line of the foot, heel to toe
 float lz = fract((gdP.z - 0.098) / 0.0175);
 float lace = (1.0 - smoothstep(0.015, 0.018, abs(gdP.x - xc))) * smoothstep(0.098, 0.100, gdP.z) * (1.0 - smoothstep(0.172, 0.174, gdP.z)) * step(-0.040, gdP.y) * smoothstep(0.46, 0.54, lz) * (1.0 - smoothstep(0.92, 1.0, lz)) * (1.0 - sole);
 vec3 upper = mix(vec3(0.008,0.015,0.045), vec3(0.045,0.085,0.200), max(toe, heel));
 upper = mix(upper, vec3(0.55,0.63,0.78), lace);
 gCol = mix(mix(upper, vec3(0.003,0.005,0.012), welt), vec3(0.70,0.77,0.90), sole); gBD = 1.0; gAO = mix(gAO, 1.0, 0.5); gGlw = vec3(0.);
}
vec4 diffuseColor = vec4( gCol, opacity );
float gdAO = smoothstep(0.0, 0.95, gAO);
float gdLine = 1.0 - smoothstep(0.16, 0.34, gBD);                // the dark line where two muscles meet
float gdPad = smoothstep(0.05, 0.98, gBD);                       // each muscle a soft cushion
diffuseColor.rgb *= mix(0.40, 1.0, gdAO) * mix(0.70, 1.0, gdPad) * mix(1.0, 0.30, gdLine);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(0.78, roughnessFactor, gdAO * gdPad);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float gdFr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);
vec3 gdGlow = gGlw * uEffort * (0.30 + 0.50 * gdAO * gdPad + 0.85 * gdFr) * mix(1.0, 0.25, gdLine);
totalEmissiveRadiance += gdGlow;`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
if (uMask > 0.5) gl_FragColor = vec4(gGlw * uEffort * mix(1.0, 0.3, gdLine), 1.0);`);
    };
    m.customProgramCacheKey = () => 'gd-skin-11';
    return m;
  }
  function envMap(renderer) {
    const s = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = vP.y; vec3 top = vec3(1.25,1.32,1.45); vec3 mid = vec3(0.32,0.36,0.44); vec3 bot = vec3(0.05,0.06,0.08);' +
        ' vec3 c = y > 0.0 ? mix(mid, top, pow(y, 0.7)) : mix(mid, bot, pow(-y, 0.6));' +
        ' float k = pow(max(0.0, dot(vP, normalize(vec3(-0.5,0.6,0.6)))), 24.0) * 6.0; gl_FragColor = vec4(c + k, 1.0); }' });
    s.add(new THREE.Mesh(geo, mat));
    const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, 0.04); pm.dispose(); geo.dispose(); mat.dispose();
    return rt.texture;
  }
  const MATS = { steel: [0.62, 0.68, 0.78, 1.0, 0.30], plate: [0.018, 0.030, 0.066, 0.0, 0.46], pad: [0.022, 0.040, 0.094, 0.0, 0.66], frame: [0.036, 0.058, 0.118, 0.50, 0.42],
    kb: [0.05, 0.052, 0.058, 0.3, 0.5], knurl: [0.36, 0.40, 0.48, 1.0, 0.62], hook: [0.50, 0.56, 0.66, 1.0, 0.36], cap: [0.010, 0.014, 0.024, 0.0, 0.9], hole: [0.004, 0.006, 0.012, 0.0, 1.0], rope: [0.42, 0.36, 0.26, 0.0, 0.8], box: [0.2, 0.15, 0.1, 0.0, 0.7], rubber: [0.02, 0.022, 0.025, 0.0, 0.85], cable: [0.30, 0.36, 0.48, 0.5, 0.45],
    ball: [0.045, 0.10, 0.22, 0.0, 0.42], wood: [0.20, 0.155, 0.12, 0.0, 0.75], band: [0.02, 0.23, 0.34, 0.0, 0.55], stack: [0.030, 0.045, 0.090, 0.35, 0.40], grip: [0.012, 0.018, 0.032, 0.0, 0.85], red: [0.02, 0.30, 0.46, 0.0, 0.45], sack: [0.10, 0.125, 0.17, 0.0, 0.92], stone: [0.19, 0.21, 0.25, 0.0, 0.95], wall: [0.050, 0.078, 0.150, 0.0, 0.95], mat: [0.020, 0.034, 0.075, 0.0, 0.95], glass: [0.02, 0.05, 0.10, 0.2, 0.15] };
  function equipMesh(e, cache) {
    let geo;
    if (e.prim === 'cyl') geo = new THREE.CylinderGeometry(e.dims[0], e.dims[0], e.dims[1], Math.max(16, Math.min(48, e.segs || 32)));
    else if (e.prim === 'sph') geo = new THREE.SphereGeometry(e.dims[0], 28, 18);
    else if (e.prim === 'rbox') {          // a box with rounded long edges: dims = [width, height, length, corner]; it runs along z
      const [w, h, d, r0] = e.dims, r = Math.min(r0, w / 2 - 1e-4, h / 2 - 1e-4), s = new THREE.Shape();
      s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      const bv = Math.min(r * 0.6, 0.008); geo = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 6 }); geo.translate(0, 0, -(d - 2 * bv) / 2);
    }
    else if (e.prim === 'tube') { const c = new THREE.CatmullRomCurve3(e.pts.map(q => new THREE.Vector3(q[0], q[1], q[2])), !!e.closed, 'centripetal'); geo = new THREE.TubeGeometry(c, Math.max(8, Math.min(160, e.pts.length * 4)), e.dims[0], e.segs || 12, !!e.closed); }          // a bent bar: the points it runs through
    else if (e.prim === 'tor') geo = new THREE.TorusGeometry(e.dims[0], e.dims[1], 14, 48, (e.dims[2] || 360) * Math.PI / 180);
    else if (e.prim === 'cone') geo = new THREE.CylinderGeometry(e.dims[0], e.dims[1], e.dims[2], e.segs || 36);
    else if (e.prim === 'plane') geo = new THREE.PlaneGeometry(e.dims[0], e.dims[1]);          // a wall: seen only from the side the person is on, so it never hides them
    else if (e.prim === 'dome') { geo = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(e.dims[0], e.dims[1], e.dims[0]); }          // half a ball, its flat side down
    else if (e.prim === 'ell') { geo = new THREE.SphereGeometry(1, 32, 22); geo.scale(e.dims[0], e.dims[1], e.dims[2]); }
    else if (e.prim === 'hex') { geo = new THREE.CylinderGeometry(e.dims[0], e.dims[0], e.dims[1], 6).toNonIndexed(); geo.computeVertexNormals(); }
    else if (e.prim === 'lathe') geo = new THREE.LatheGeometry(e.pts.map(q => new THREE.Vector2(q[0], q[1])), e.segs || 40);
    else if (e.prim === 'line' || e.prim === 'poly') geo = new THREE.CylinderGeometry(e.dims[0], e.dims[0], 1, 10);          // a cable, a band or a rope: placed between two points as it moves
    else geo = new THREE.BoxGeometry(e.dims[0], e.dims[2], e.dims[1]);
    let m = cache[e.mat];
    if (!m) { const v = MATS[e.mat] || MATS.frame; m = cache[e.mat] = new THREE.MeshStandardMaterial({ color: new THREE.Color(v[0], v[1], v[2]), metalness: v[3], roughness: v[4] }); }
    if(e.prim==='cyl' && ['plate','kb'].includes(e.mat)){
      const r=e.dims[0],h=e.dims[1]/2,b=Math.min(h*.28,r*.1);
      const pts=[[0,-h],[r*.42,-h],[r*.44,-h+b*.3],[r*.82,-h+b*.3],[r*.84,-h],[r-b,-h],[r-b*.28,-h+b*.28],[r,-h+b],[r,h-b],[r-b*.28,h-b*.28],[r-b,h],[r*.84,h],[r*.82,h-b*.3],[r*.44,h-b*.3],[r*.42,h],[0,h]];
      geo.dispose();geo=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),48);
    }
    const mesh = new THREE.Mesh(geo, m); mesh.matrixAutoUpdate = false; return mesh;
  }
  function stageTex(c) {          // the card's own gradient behind the figure
    const k = document.createElement('canvas'); k.width = 16; k.height = 512; const x = k.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
    c.forEach((s, i) => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, 16, 512); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function shadowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.55, 'rgba(0,0,0,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function colorsFor(head, primary, secondary) {
    const G = head.groups, idx = {}; G.forEach((g, i) => { idx[g] = i; });
    const col = [], glw = []; for (let i = 0; i < 64; i++) { col.push(new THREE.Vector3(...(PLAIN.has(G[i]) || !G[i] ? SKIN : MUS))); glw.push(new THREE.Vector3(0, 0, 0)); }
    const set = (g, c, e) => { if (idx[g] != null) { col[idx[g]].set(...c); if (e) glw[idx[g]].set(...e); } };
    set('head', HEADC); set('eye', lin('#C9D4EA')); set('iris', lin('#27407A')); set('pupil', lin('#070B14'));          // eyes as eyes: light, a blue iris, a dark pupil (the lid's shadow is added in the shader)
    for (const lab of secondary || []) for (const g of LABELS[lab] || []) set(g, HELP, HELPG.map(v => v * 0.35));
    for (const lab of primary || []) for (const g of LABELS[lab] || []) set(g, MAIN, MAING.map(v => v * 0.85));
    const dq = []; for (let i = 0; i < 72; i++) dq.push(new THREE.Vector4(0, 0, 0, i % 2 ? 0 : 1));
    return { col, glw, dq };
  }
  L.groupsFor = lab => (LABELS[lab] || []).slice();

  // 1.66: a packed exercise file (pack.py) opened into poses: q = turns of the bones that move, r = the hips' path, t = the paths of moving gear
  function ints(b64) { const s = atob(b64), n = s.length >> 1, a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = (s.charCodeAt(i) << 8 | s.charCodeAt(n + i)) << 16 >> 16; return a; }
  function series(b64, cols) { const a = ints(b64), n = a.length / cols, o = []; for (let c = 0; c < cols; c++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + a[c * n + i]) << 16 >> 16; (o[i] || (o[i] = []))[c] = v; } } return o; }
  L.unpack = function (ex, head) {
    if (!ex || !ex.pk) return ex; const nb = head.bones.length, m4 = new THREE.Matrix4(), rest = head.bones.map(b => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m4.fromArray(b.local).decompose(p, q, s); return [q.x, q.y, q.z, q.w, p.x, p.y, p.z]; });
    const mv = ex.pk.b, Q = series(ex.pk.q, mv.length * 4), R = series(ex.pk.r, 3), fx = ex.pk.f || {}, samples = Q.map((row, i) => { const f = rest.map(v => v.slice()); for (const k in fx) { const v = fx[k]; for (let c = 0; c < 4; c++) f[k][c] = v[c] / 32767; } mv.forEach((b, k) => { for (let c = 0; c < 4; c++) f[b][c] = row[k * 4 + c] / 32767; }); for (let c = 0; c < 3; c++) f[0][4 + c] = R[i][c] / 8000; return f; });
    const tracks = {}; for (const k in ex.pk.t || {}) { const w = ex.pk.t[k], c = w[0], S = series(w[1], c); tracks[k] = S.map(r => { const o = [r[0] / 8000, r[1] / 8000, r[2] / 8000]; for (let i = 3; i < c; i++) o.push(r[i] / 32767); return o; }); }
    const equip = (ex.equip || []).map(e => (e.pp ? Object.assign({}, e, { pts: series(e.pp[1], e.pp[0] * 3).map(r => { const o = []; for (let i = 0; i < e.pp[0]; i++) o.push([r[i * 3] / 8000, r[i * 3 + 1] / 8000, r[i * 3 + 2] / 8000]); return o; }) }) : e));
    return Object.assign({}, ex, { samples, tracks, equip, pk: null });
  };

  // 1.72: getting a picture ready is split up, so the page can still be scrolled and tapped meanwhile
  const rest = () => (window.__speed172 === false ? null : new Promise(r => setTimeout(r, 0)));

  /* mount(el, { data: exercise object or url, primary: [...], secondary: [...], period: seconds, spin: bool }) */
  L.mount = async function (el, opt) {
    opt = opt || {};
    const B = await loadBody();
    const ex = L.unpack(typeof opt.data === 'string' ? await get(opt.data, 'json') : opt.data, B.head);
    const W = () => Math.max(1, el.clientWidth), H = () => Math.max(1, el.clientHeight);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(opt.dpr || Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W(), H(), false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.10;
    renderer.setClearColor(0x000000, 0);
    let shaderBad = false; renderer.debug.onShaderError = () => { shaderBad = true; };          // 1.66: a phone that can't build the picture's programs must say so, not show an empty stage
    const cv = renderer.domElement; cv.style.width = '100%'; cv.style.height = '100%'; cv.style.display = 'block'; cv.style.touchAction = 'none';
    el.appendChild(cv);
    await rest(); const scene = new THREE.Scene(); scene.environment = envMap(renderer); scene.environmentIntensity = 0.42; await rest();
    if (opt.stage) {          // the card's gradient behind, and a soft pool of light on the floor
      scene.background = stageTex(opt.stage);
      const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, K178('rgba(86,132,220,0.30)')); g.addColorStop(0.45, K178('rgba(60,100,190,0.13)')); g.addColorStop(1, K178('rgba(40,70,150,0)')); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      const ft = new THREE.CanvasTexture(k); ft.colorSpace = THREE.SRGBColorSpace;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false })); fl.rotation.x = -Math.PI / 2; fl.position.y = (ex.floor || 0) - 0.001; fl.renderOrder = -2; fl.userData.stage = 1; scene.add(fl);
    }
    const cam = new THREE.PerspectiveCamera(ex.cam.fov, W() / H(), 0.05, 40);
    scene.add(cam);
    const key = new THREE.DirectionalLight(0xffffff, 1.85); key.position.set(-2.2, 2.4, 1.2); cam.add(key); key.target.position.set(0, 0, -3); cam.add(key.target);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.32); fill.position.set(2.5, 0.4, 1.0); cam.add(fill); fill.target.position.set(0, 0, -3); cam.add(fill.target);
    const rim1 = new THREE.DirectionalLight(0xbfdcff, 1.5), rim2 = new THREE.DirectionalLight(0xbfdcff, 1.2);
    scene.add(rim1, rim2);
    scene.add(new THREE.HemisphereLight(0xbfd2ff, 0x202530, 0.30));
    // skeleton + skinned body
    const bones = B.head.bones.map(() => new THREE.Bone()), m4 = new THREE.Matrix4();
    B.head.bones.forEach((b, i) => {
      m4.fromArray(b.local); m4.decompose(bones[i].position, bones[i].quaternion, bones[i].scale); bones[i].name = b.name;
      if (b.parent >= 0) bones[b.parent].add(bones[i]);
    });
    const inv = B.head.bones.map(b => new THREE.Matrix4().fromArray(b.world).invert());
    const root = bones[B.head.bones.findIndex(b => b.parent < 0)];
    const mat = material(colorsFor(B.head, opt.primary || ex.primary, opt.secondary || ex.secondary));          // an exercise file can name its own muscles
    const skel = new THREE.Skeleton(bones, inv), holder = new THREE.Group(); holder.add(root); scene.add(holder); const blackMat = new THREE.MeshBasicMaterial({ color: 0 });
    for (const g of B.geos) { const mesh = new THREE.SkinnedMesh(g, mat); mesh.frustumCulled = false; mesh.boundingSphere = g.boundingSphere.clone(); mesh.bind(skel, new THREE.Matrix4()); scene.add(mesh); }          // 1.72: its size is known: three.js would move all of its points by hand to find it
    // 1.66: ears. The head model has none, which shows once the view can be turned: two small soft shapes ride on the head's bone
    const earBits = [];
    if (opt.ears !== false) {
      const hi = B.head.bones.findIndex(b => b.name === 'head');
      if (hi >= 0) {
        const eg = new THREE.SphereGeometry(1, 22, 16), em = new THREE.MeshStandardMaterial({ color: new THREE.Color(HEADC[0], HEADC[1], HEADC[2]), roughness: 0.62, metalness: 0 }), ei = new THREE.MeshStandardMaterial({ color: new THREE.Color(HEADC[0] * 0.52, HEADC[1] * 0.55, HEADC[2] * 0.66), roughness: 0.85, metalness: 0 });
        earBits.push(eg, em, ei);
        for (const sg of [-1, 1]) {
          const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.20, sg * -0.42, sg * -0.10)), out = new THREE.Vector3(sg, 0, 0).applyQuaternion(turn), at = new THREE.Vector3(sg * EAR[0], EAR[1], EAR[2]);
          const put = (m, pos, s) => { const e = new THREE.Mesh(eg, m); e.matrixAutoUpdate = false; e.matrix.copy(inv[hi]).multiply(new THREE.Matrix4().compose(pos, turn, s)); bones[hi].add(e); };
          put(em, at, new THREE.Vector3(0.0080, 0.0290, 0.0160));                                                      // the ear
          put(ei, at.clone().addScaledVector(out, 0.0054).add(new THREE.Vector3(0, -0.0035, 0.0040)), new THREE.Vector3(0.0032, 0.0125, 0.0068));          // its hollow, toward the front
        }
      }
    }
    const garment = { visible: true, update(list) { this.visible = !list.some(n => /glute|adductor|abductor|hip flexor|lower rectus|oblique|vastus|femoris|hamstrings|erector/i.test(n)); }, destroy() {} };
    garment.update([...(opt.primary||ex.primary||[]),...(opt.secondary||ex.secondary||[])]);mat.userData.u.uCover.value=garment.visible?1:0;
    // equipment
    const eqCache = {}, V4 = (ex.v || 0) >= 4, lines = [], polys = [];
    let tEq = performance.now(); const eq = []; for (const e of ex.equip || []) { if (performance.now() - tEq > 10) { await rest(); tEq = performance.now(); } eq.push((e => {
      if (V4 && e.prim === 'line') { const mm = equipMesh(e, eqCache); scene.add(mm); lines.push({ mm, a: e.a, b: e.b, pa: new THREE.Vector3().fromArray(e.pa || [0, 0, 0]), pb: new THREE.Vector3().fromArray(e.pb || [0, 0, 0]) }); return { mm, dec: null }; }
      if (V4 && e.prim === 'poly') {          // a rope: its points for every pose, drawn as short pieces
        const m = e.pts[0].length, ms = []; for (let k = 0; k < m - 1; k++) { const mm = equipMesh(e, eqCache); scene.add(mm); ms.push(mm); } const a = new Float32Array(e.pts.length * m * 3); e.pts.forEach((f, q) => f.forEach((v, k) => a.set(v, (q * m + k) * 3)));
        polys.push({ ms, a, m }); return { mm: ms[0], dec: null, more: ms };
      }
      const mm = equipMesh(e, eqCache); scene.add(mm);
      if (V4) { const loc = new THREE.Matrix4().fromArray(e.m); if (!e.track) { mm.matrix.copy(loc); mm.matrixWorldNeedsUpdate = true; } return { mm, dec: null, track: e.track, loc }; }
      // a part that rides on a path (the bar's, in tracks) is given once, where it is at the first pose
      const tr = e.track && ex.tracks && ex.tracks[e.track];
      const frames = tr ? tr.map(q => { const f = e.m.slice(); f[12] += q[0] - tr[0][0]; f[13] += q[1] - tr[0][1]; f[14] += q[2] - tr[0][2]; return f; }) : (Array.isArray(e.m[0]) ? e.m : null);
      if (!frames) { mm.matrix.fromArray(e.m); mm.matrixWorldNeedsUpdate = true; }
      const dec = frames ? frames.map(f => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); new THREE.Matrix4().fromArray(f).decompose(p, q, s); return [p, q, s]; }) : null;
      return { mm, dec };
    })(e)); }
    // soft floor shadow under the body
    const SHD = ex.shadow || [0, 0, 1.9, 1.3], sh = new THREE.Mesh(new THREE.PlaneGeometry(SHD[2], SHD[3]), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.75 }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(SHD[0], (ex.floor || 0) + 0.001, SHD[1]); if (!opt.noShadow) scene.add(sh);
    // samples -> flat arrays [sample][bone][qx qy qz qw px py pz]; quaternion signs aligned along time
    const nb = bones.length, NS = (ex.samples || []).length, SA = new Float32Array(NS * nb * 7);          // no samples: the body stays in its rest pose
    (ex.samples || []).forEach((row, i) => row.forEach((v, b) => {
      const o = (i * nb + b) * 7, pr = ((i - 1) * nb + b) * 7;
      let sg = 1; if (i > 0 && v[0] * SA[pr] + v[1] * SA[pr + 1] + v[2] * SA[pr + 2] + v[3] * SA[pr + 3] < 0) sg = -1;
      for (let k = 0; k < 4; k++) SA[o + k] = v[k] * sg; for (let k = 4; k < 7; k++) SA[o + k] = v[k];
    }));
    const EQ = eq.filter(e => e.dec).map(e => {
      const a = new Float32Array(NS * 7), sc = new Float32Array(NS * 3);
      e.dec.forEach(([p, q, s], i) => { let sg = 1; if (i > 0 && q.x * a[i * 7 - 7] + q.y * a[i * 7 - 6] + q.z * a[i * 7 - 5] + q.w * a[i * 7 - 4] < 0) sg = -1;
        a.set([q.x * sg, q.y * sg, q.z * sg, q.w * sg, p.x, p.y, p.z], i * 7); sc.set([s.x, s.y, s.z], i * 3); });
      return { mm: e.mm, a, sc };
    });
    const TR = {}; if (V4) for (const k in ex.tracks || {}) { const a = new Float32Array(NS * 7); ex.tracks[k].forEach((v, i) => { let q = v.length > 3 ? v.slice(3, 7) : [0, 0, 0, 1]; if (i > 0 && q[0] * a[i * 7 - 7] + q[1] * a[i * 7 - 6] + q[2] * a[i * 7 - 5] + q[3] * a[i * 7 - 4] < 0) q = q.map(x => -x); a.set([q[0], q[1], q[2], q[3], v[0], v[1], v[2]], i * 7); }); TR[k] = { a, M: new THREE.Matrix4() }; }
    const TM = new THREE.Matrix4(), lA = new THREE.Vector3(), lB = new THREE.Vector3(), lD = new THREE.Vector3(), lQ = new THREE.Quaternion(), lUp = new THREE.Vector3(0, 1, 0);
    function between(mm, a, b) { lD.subVectors(b, a); const n = Math.max(1e-5, lD.length()); lQ.setFromUnitVectors(lUp, lD.multiplyScalar(1 / n)); sv.set(1, n, 1); lD.addVectors(a, b).multiplyScalar(0.5); mm.matrix.compose(lD, lQ, sv); mm.matrixWorldNeedsUpdate = true; }
    function gear(i0, i1, i2, i3, a) {
      sv.set(1, 1, 1); for (const k in TR) { cr(TR[k].a, 7, 0, i0, i1, i2, i3, a); TR[k].M.compose(pv, qv, sv); }
      for (const e of eq) if (e.track && TR[e.track]) { e.mm.matrix.multiplyMatrices(TR[e.track].M, e.loc); e.mm.matrixWorldNeedsUpdate = true; }
      for (const l of lines) { lA.copy(l.pa); if (l.a && TR[l.a]) lA.applyMatrix4(TR[l.a].M); lB.copy(l.pb); if (l.b && TR[l.b]) lB.applyMatrix4(TR[l.b].M); between(l.mm, lA, lB); }
      for (const p of polys) { const s = p.m * 3, A = p.a, get = (v, k) => { const c = o => { const p0 = A[i0 * s + k * 3 + o], p1 = A[i1 * s + k * 3 + o], p2 = A[i2 * s + k * 3 + o], p3 = A[i3 * s + k * 3 + o]; return 0.5 * (2 * p1 + (p2 - p0) * a + (2 * p0 - 5 * p1 + 4 * p2 - p3) * a * a + (3 * p1 - p0 - 3 * p2 + p3) * a * a * a); }; return v.set(c(0), c(1), c(2)); }; get(lA, 0); for (let k = 0; k < p.m - 1; k++) { get(lB, k + 1); const keep = lB.clone(); between(p.ms[k], lA, lB); lA.copy(keep); } }
      sv.set(1, 1, 1);
    }
    const EF = Array.isArray(ex.effort) && ex.effort.length === NS && NS > 1 ? Float32Array.from(ex.effort) : null;          // 1.66: how hard the working muscles glow, pose by pose
    const tmp = new Float32Array(7), qv = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3(1, 1, 1);
    const dqM = new THREE.Matrix4(), dqQ = new THREE.Quaternion(), dqT = new THREE.Vector3(), dqS = new THREE.Vector3(), DQ = mat.userData.u.uDQ.value;
    function turns() {
      holder.updateMatrixWorld(true);
      for (let b = 0; b < bones.length; b++) {
        dqM.multiplyMatrices(bones[b].matrixWorld, inv[b]).decompose(dqT, dqQ, dqS);
        DQ[2 * b].set(dqQ.x, dqQ.y, dqQ.z, dqQ.w);
        DQ[2 * b + 1].set(0.5 * (dqT.x * dqQ.w + dqT.y * dqQ.z - dqT.z * dqQ.y), 0.5 * (dqT.y * dqQ.w + dqT.z * dqQ.x - dqT.x * dqQ.z), 0.5 * (dqT.z * dqQ.w + dqT.x * dqQ.y - dqT.y * dqQ.x), -0.5 * (dqT.x * dqQ.x + dqT.y * dqQ.y + dqT.z * dqQ.z));
      }
    }
    turns();
    function cr(A, stride, off, i0, i1, i2, i3, a) {
      const a2 = a * a, a3 = a2 * a;
      for (let k = 0; k < 7; k++) {
        const p0 = A[i0 * stride + off + k], p1 = A[i1 * stride + off + k], p2 = A[i2 * stride + off + k], p3 = A[i3 * stride + off + k];
        tmp[k] = 0.5 * (2 * p1 + (p2 - p0) * a + (2 * p0 - 5 * p1 + 4 * p2 - p3) * a2 + (3 * p1 - p0 - 3 * p2 + p3) * a3);
      }
      qv.set(tmp[0], tmp[1], tmp[2], tmp[3]).normalize(); pv.set(tmp[4], tmp[5], tmp[6]);
    }
    function poseAt(t) {
      if (NS < 2) return;
      const f = Math.min(NS - 1, Math.max(0, t * (NS - 1))), i = Math.min(NS - 2, Math.floor(f)), a = f - i;
      const i0 = i > 0 ? i - 1 : (ex.loop ? NS - 2 : 0), i3 = i + 2 < NS ? i + 2 : (ex.loop ? i + 3 - NS : NS - 1);   // a loop's last sample is its first
      for (let b = 0; b < nb; b++) { cr(SA, nb * 7, b * 7, i0, i, i + 1, i3, a); bones[b].quaternion.copy(qv); bones[b].position.copy(pv); }
      for (const e of EQ) {
        cr(e.a, 7, 0, i0, i, i + 1, i3, a);
        const s0 = i * 3, s1 = (i + 1) * 3; sv.set(e.sc[s0] + (e.sc[s1] - e.sc[s0]) * a, e.sc[s0 + 1] + (e.sc[s1 + 1] - e.sc[s0 + 1]) * a, e.sc[s0 + 2] + (e.sc[s1 + 2] - e.sc[s0 + 2]) * a);
        e.mm.matrix.compose(pv, qv, sv); e.mm.matrixWorldNeedsUpdate = true;
      }
      if (V4) gear(i0, i, i + 1, i3, a);
      if (EF) mat.userData.u.uEffort.value = EF[i] + (EF[i + 1] - EF[i]) * a;
      turns();
    }
    const cc = opt.cam || (ex.ex==='db-curl'?{pos:[1.35,1.01,3.42],target:[0,.795,.13],fov:30.8}:ex.cam); if (opt.cam && opt.cam.fov) cam.fov = opt.cam.fov, cam.updateProjectionMatrix();
    const target = new THREE.Vector3().fromArray(cc.target), camPos = new THREE.Vector3().fromArray(cc.pos);
    const off0 = camPos.clone().sub(target), sph = new THREE.Spherical().setFromVector3(off0);
    let yaw = 0, pitch = 0, zoom = 1, dirty = true;
    const pan = new THREE.Vector3(), tgt = new THREE.Vector3();
    // 1.66: an exercise file can list the points that must stay in the picture (fit). Then the view turns all the way round and
    // from the floor to straight above, and the camera steps back or closer by the rule that set the first view, so nothing is cut off
    const FIT = !opt.cam && Array.isArray(ex.fit) && ex.fit.length > 3 ? ex.fit : null, fitM = 0.05, PHI0 = 0.07, PHI1 = Math.PI / 2 + 0.10;
    const fitT = target.clone(), UP = new THREE.Vector3(0, 1, 0), vF = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vD = new THREE.Vector3(), lastD = new THREE.Vector3(); let fitD = off0.length(), fitted = false;
    function fitView(dir, rounds) {
      const th = Math.tan(cam.fov * Math.PI / 360), tw = th * cam.aspect;
      for (let k = 0; k < rounds; k++) {
        vF.copy(dir).negate(); vR.crossVectors(vF, UP).normalize(); vU.crossVectors(vR, vF);
        const cx = fitT.x + dir.x * fitD, cy = fitT.y + dir.y * fitD, cz = fitT.z + dir.z * fitD; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let i = 0; i < FIT.length; i++) {
          const q = FIT[i], rx = q[0] - cx, ry = q[1] - cy, rz = q[2] - cz, z = Math.max(0.2, rx * vF.x + ry * vF.y + rz * vF.z), x = (rx * vR.x + ry * vR.y + rz * vR.z) / z, y = (rx * vU.x + ry * vU.y + rz * vU.z) / z;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        const ext = Math.max((x1 - x0) / (2 * tw), (y1 - y0) / (2 * th));
        fitT.addScaledVector(vR, (x0 + x1) / 2 * fitD * 0.8).addScaledVector(vU, (y0 + y1) / 2 * fitD * 0.8); fitD = Math.min(12, Math.max(0.6, fitD * Math.pow(ext / (1 - fitM), 0.8)));
      }
    }
    // the point the camera looks at sits at the depth of the middle of things (the camera stays where it is): zooming goes toward the middle
    const fitC = new THREE.Vector3(); if (FIT) { for (const q of FIT) fitC.add(vU.fromArray(q)); fitC.multiplyScalar(1 / FIT.length); }
    function middle(dir) { const s = (fitC.x - fitT.x) * dir.x + (fitC.y - fitT.y) * dir.y + (fitC.z - fitT.z) * dir.z; fitT.addScaledVector(dir, s); fitD -= s; }
    function placeCam() {
      if (FIT) {
        const phi = Math.min(PHI1, Math.max(PHI0, sph.phi + pitch)); pitch = phi - sph.phi; vD.setFromSphericalCoords(1, phi, sph.theta + yaw);
        if (yaw === 0 && pitch === 0 && Math.abs(cam.aspect - 1) < 0.02) { fitT.copy(target); fitD = sph.radius; }          // the first view is exactly the one the exercise was made with
        else fitView(vD, fitted && lastD.dot(vD) > 0.985 ? 4 : 40);
        middle(vD); fitted = true; lastD.copy(vD); tgt.copy(fitT).add(pan); cam.position.copy(tgt).addScaledVector(vD, fitD * zoom); cam.lookAt(tgt);
      } else {
        const fit=opt.noShadow ? 1 : Math.min(1.8,Math.max(1, (ex.ex==="db-curl"?0.53:0.96)/cam.aspect)); const s = new THREE.Spherical(sph.radius * zoom * fit, Math.min(Math.PI - 0.15, Math.max(0.15, sph.phi + pitch)), sph.theta + yaw);
        tgt.copy(target).add(pan);
        cam.position.copy(tgt).add(new THREE.Vector3().setFromSpherical(s)); cam.lookAt(tgt);
      }
      const back = new THREE.Vector3().subVectors(tgt, cam.position).setY(0).normalize(), side = new THREE.Vector3(-back.z, 0, back.x);
      rim1.position.copy(tgt).addScaledVector(back, 2.4).addScaledVector(side, 1.6).add(new THREE.Vector3(0, 1.4, 0)); rim1.target.position.copy(tgt);
      rim2.position.copy(tgt).addScaledVector(back, 2.4).addScaledVector(side, -1.6).add(new THREE.Vector3(0, 1.0, 0)); rim2.target.position.copy(tgt);
      scene.add(rim1.target, rim2.target); dirty = true;
      const h_ = yaw === 0 && pitch === 0 && zoom === 1 && pan.lengthSq() === 0; if (h_ !== atHome) { atHome = h_; if (opt.onHome) try { opt.onHome(h_); } catch (e) { } }
    }
    let atHome = true; placeCam();
    const period = (opt.period || ex.period || 2.8) * 1000, hold = 0.07;
    const phase = ex.loop ? ms => (ms % period) / period : ms => { const u = (ms % period) / period, v = u < 0.5 ? u * 2 : 2 - u * 2, w = Math.min(1, Math.max(0, (v - hold) / (1 - 2 * hold))); return 0.5 - 0.5 * Math.cos(Math.PI * w); };
    // gestures: one finger spins, two fingers pinch to zoom and move, mouse wheel zooms, double tap resets the view
    const pts = new Map(); let drag = null, pinch = null, lastTap = 0, spin = null, anim = null, turned = false, vyaw = 0, vpitch = 0;
    const clampZ = z => FIT ? Math.min(1.25, Math.max(0.36, z)) : Math.min(1.3, Math.max(0.28, z));
    const startDrag = () => { const p = [...pts.values()][0]; drag = p ? { x: p.x, y: p.y, yaw, pitch, t: 0 } : null; vyaw = vpitch = 0; };
    const said = () => { if (!turned) { turned = true; if (opt.onTurn) try { opt.onTurn(); } catch (e) { } } };
    function goHome(animated) {          // back to the first view; the short way round
      spin = null; const y0 = ((yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      if (!animated || (Math.abs(y0) < 1e-4 && Math.abs(pitch) < 1e-4 && Math.abs(zoom - 1) < 1e-4 && pan.lengthSq() < 1e-8)) { anim = null; yaw = 0; pitch = 0; zoom = 1; pan.set(0, 0, 0); placeCam(); return; }
      anim = { t0: performance.now(), ms: 380, y0, p0: pitch, z0: zoom, pan: pan.clone() };
    }
    const startPinch = () => {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, zoom, pan: pan.clone() };
    };
    function panBy(dx, dy, base) {
      const dist = sph.radius * zoom, k = 2 * dist * Math.tan(cam.fov * Math.PI / 360) / H();
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      pan.copy(base).addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
      if (pan.length() > 1.2) pan.setLength(1.2);
    }
    let moved = false;
    const down = e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (x) { } spin = null; anim = null;
      if (pts.size === 1) { moved = false; startDrag(); } else if (pts.size === 2) { drag = null; moved = true; said(); startPinch(); }
    };
    const move = e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        zoom = clampZ(pinch.zoom * pinch.d / d); placeCam(); cam.updateMatrixWorld(); panBy((a.x + b.x) / 2 - pinch.mx, (a.y + b.y) / 2 - pinch.my, pinch.pan); placeCam();
      } else if (drag) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8 && !moved) { moved = true; said(); }
        const ny = drag.yaw - (e.clientX - drag.x) * 0.01, np = Math.max(-1.42, Math.min(1.42, drag.pitch - (e.clientY - drag.y) * 0.006)), nowT = performance.now();
        if (drag.t) { const dt = Math.max(4, nowT - drag.t); vyaw = 0.55 * vyaw + 0.45 * (ny - yaw) / dt; vpitch = 0.55 * vpitch + 0.45 * (np - pitch) / dt; } drag.t = nowT;
        yaw = ny; pitch = np; placeCam();
      }
    };
    const up = e => {
      if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
      if (pts.size === 1) { pinch = null; startDrag(); return; }
      if (pts.size === 0) {
        if (e.type === 'pointerup' && !moved) {
          const now = e.timeStamp || performance.now();
          if (now - lastTap < 350) { goHome(true); lastTap = 0; } else lastTap = now;
        }
        // a quick flick carries on and slows down (only if the finger was still moving when it lifted)
        if (e.type === 'pointerup' && moved && drag && drag.t && performance.now() - drag.t < 70 && Math.hypot(vyaw, vpitch) > 0.0006 && !opt.noSpin) { const lim = Math.min(1, 0.010 / Math.hypot(vyaw, vpitch)); spin = { vy: vyaw * lim, vp: vpitch * lim }; }
        drag = null; pinch = null;
      }
    };
    const wheel = e => { e.preventDefault(); zoom = clampZ(zoom * Math.exp(e.deltaY * 0.0012)); placeCam(); };
    if (opt.spin !== false) {
      cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', wheel, { passive: false });
    }
    let savedElapsed=null; let raf = 0, alive = true, ready = false, visible = true, t0 = performance.now(), paused = NS < 2 || !!opt.still, pausedT = 0.5; if (opt.from && ex.loop) t0 -= opt.from * period;
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es.some(x => x.isIntersecting); if (visible && !raf) loop(); }) : null;
    if (io) io.observe(el);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { renderer.setSize(W(), H(), false); if (glow) glow.size(); cam.aspect = W() / H(); cam.updateProjectionMatrix(); placeCam(); dirty = true; }) : null;
    const lost = e => { e.preventDefault(); if (opt.onLost) try { opt.onLost(); } catch (x) { } }; cv.addEventListener('webglcontextlost', lost);
    if (ro) ro.observe(el);
    // 1.66: the soft light around working muscles, as in the clips: the glow alone is drawn small, blurred near and wide, and added
    function makeGlow() {
      const mk = (w, h, depth) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: !!depth, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const sz = new THREE.Vector2(), q = () => { renderer.getDrawingBufferSize(sz); return [Math.max(32, Math.round(sz.x / 4)), Math.max(32, Math.round(sz.y / 4))]; };
      let [w4, h4] = q(); const rtM = mk(w4, h4, true), rtA = mk(w4, h4), rtN = mk(w4, h4), rtB = mk(w4 >> 1, h4 >> 1), rtW = mk(w4 >> 1, h4 >> 1);
      const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), pscene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; pscene.add(quad);
      const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
        fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 s = vec3(0.0); float n = 0.0; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 18.0); s += texture2D(t, vUv + d * float(i)).rgb * w; n += w; } gl_FragColor = vec4(s / n, 1.0); }' });
      const add = new THREE.ShaderMaterial({ uniforms: { tn: { value: rtN.texture }, tw: { value: rtW.texture } }, vertexShader: vs, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
        fragmentShader: 'varying vec2 vUv; uniform sampler2D tn; uniform sampler2D tw; void main(){ gl_FragColor = vec4(0.75 * texture2D(tw, vUv).rgb + 0.35 * texture2D(tn, vUv).rgb, 1.0); }' });
      const BLACK = new THREE.Color(0), hidden = [], solid = [];
      scene.traverse(o => { if (o.isMesh && o.material !== mat) { if (o.userData.stage || o === sh) hidden.push(o); else solid.push([o, o.material]); } });
      const pass = (src, dx, dy, dst) => { quad.material = blur; blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(dx, dy); renderer.setRenderTarget(dst); renderer.render(pscene, pcam); };
      return {
        size() { [w4, h4] = q(); rtM.setSize(w4, h4); rtA.setSize(w4, h4); rtN.setSize(w4, h4); rtB.setSize(w4 >> 1, h4 >> 1); rtW.setSize(w4 >> 1, h4 >> 1); },
        render() {
          const bg = scene.background, vis = hidden.map(o => o.visible); scene.background = BLACK; mat.userData.u.uMask.value = 1;          // the glow alone: everything else black (it still hides what is behind it)
          for (const o of hidden) o.visible = false; for (const s of solid) s[0].material = blackMat;
          renderer.setRenderTarget(rtM); renderer.render(scene, cam);
          scene.background = bg; mat.userData.u.uMask.value = 0; hidden.forEach((o, i) => { o.visible = vis[i]; }); for (const s of solid) s[0].material = s[1];
          const k = w4 / 256 / 3;          // the clips' blurs were 2.5 and 9 dots on a picture 256 wide; the wide one is made from the near one
          pass(rtM, 2.5 * k / w4, 0, rtA); pass(rtA, 0, 2.5 * k / h4, rtN); pass(rtN, 8.65 * k / w4, 0, rtB); pass(rtB, 0, 8.65 * k / h4, rtW);
          renderer.setRenderTarget(null); renderer.render(scene, cam);
          const ac = renderer.autoClear; renderer.autoClear = false; quad.material = add; renderer.render(pscene, pcam); renderer.autoClear = ac;
        },
        // the same pictures as render() makes, but only their programs are asked for
        compile() {
          const bg = scene.background; scene.background = BLACK; mat.userData.u.uMask.value = 1; const swap = hidden.map(o => [o, o.material]).concat(solid); for (const s of swap) s[0].material = blackMat;
          try { renderer.setRenderTarget(rtM); renderer.compile(scene, cam); } finally { scene.background = bg; mat.userData.u.uMask.value = 0; for (const s of swap) s[0].material = s[1]; }
          quad.material = blur; renderer.setRenderTarget(rtA); renderer.compile(pscene, pcam); renderer.setRenderTarget(null); renderer.compile(scene, cam); quad.material = add; renderer.compile(pscene, pcam);
        },
        dispose() { for (const r of [rtM, rtA, rtN, rtB, rtW]) r.dispose(); blur.dispose(); add.dispose(); quad.geometry.dispose(); }
      };
    }
    let glow = null; if (opt.glow) { try { glow = makeGlow(); } catch (e) { glow = null; } }
    let lastNow = 0, ema = 0, nfr = 0, warm = 0, slowRuns = 0, slowSaid = false, firstDone = false, curDpr = renderer.getPixelRatio();
    function frame(now) {
      const raw = lastNow ? now - lastNow : 16, dt = Math.min(100, raw); lastNow = now;
      if (spin) { const k = Math.exp(-dt / 240), g = 240 * (1 - k); yaw += spin.vy * g; pitch += spin.vp * g; spin.vy *= k; spin.vp *= k; if (Math.hypot(spin.vy, spin.vp) < 0.00004) spin = null; placeCam(); }          // the same distance whatever the phone's speed
      if (anim) { const u = Math.min(1, (now - anim.t0) / anim.ms), e = u * u * (3 - 2 * u); yaw = anim.y0 * (1 - e); pitch = anim.p0 * (1 - e); zoom = anim.z0 + (1 - anim.z0) * e; pan.copy(anim.pan).multiplyScalar(1 - e); if (u >= 1) { yaw = 0; pitch = 0; zoom = 1; pan.set(0, 0, 0); anim = null; } placeCam(); }
      if (!paused) { const ph = phase(now - t0); poseAt(ph); dirty = true; if (opt.onPhase) try { opt.onPhase(ph); } catch (e) { } }
      if (dirty) {
        if (glow) glow.render(); else renderer.render(scene, cam); dirty = false;
        if (!firstDone) { firstDone = true; if (opt.onFirst) try { opt.onFirst(); } catch (e) { } }
        // a phone that can't keep up draws fewer dots; one that still can't says so (the page can then show the clip instead)
        if (!paused && opt.adapt && raw < 1000 && ++warm > 24) {          // not the first pictures (the phone is still setting up), not a gap (the app was away)
          ema = ema ? ema * 0.9 + raw * 0.1 : raw;
          if (++nfr >= 30) { nfr = 0;
            if (ema > 34 && curDpr > 1) { curDpr = Math.max(1, curDpr * 0.8); renderer.setPixelRatio(curDpr); renderer.setSize(W(), H(), false); if (glow) glow.size(); ema = 0; slowRuns = 0; }
            else if (ema > 70) { if (++slowRuns >= 2 && !slowSaid) { slowSaid = true; if (opt.onSlow) try { opt.onSlow(Math.round(ema)); } catch (e) { } } }
            else slowRuns = 0; }
        }
      }
    }
    function loop() { raf = 0; if (!alive || !ready || !visible || document.hidden) return; frame(performance.now()); raf = requestAnimationFrame(loop); }
    const vis = () => { if (!document.hidden && !raf) loop(); };
    document.addEventListener('visibilitychange', vis);
    if (paused) poseAt(pausedT);
    // 1.72: the phone builds the picture's programs beside the page (before, the page stood still until they were done)
    if (window.__speed172 !== false) {
      try {
        if (scene.background) { const s = new THREE.Scene(); s.background = scene.background; renderer.render(s, cam); await rest(); }          // the card's own colours first: a small program of its own
        if (glow) glow.compile(); else renderer.compile(scene, cam);
        if (renderer.extensions.has('KHR_parallel_shader_compile')) {
          const t = performance.now(), wait = () => (renderer.info.programs || []).some(p => !p.isReady()); while (wait() && performance.now() - t < 8000 && el.isConnected) await new Promise(r => setTimeout(r, 12));
          for (const p of (renderer.info.programs || []).slice()) { p.getUniforms(); await rest(); }          // each is read once before the first picture, not between its drawings
        }
      } catch (e) { renderer.setRenderTarget(null); }
    }
    ready = true; t0 = performance.now() - (opt.from && ex.loop ? opt.from * period : 0); frame(performance.now()); if (!opt.still) loop();
    const api = {
      setHighlight(p, s) { garment.update([...p,...s]);mat.userData.u.uCover.value=garment.visible?1:0;const c = colorsFor(B.head, p, s); mat.userData.u.uCol.value = c.col; mat.userData.u.uGlw.value = c.glw; dirty = true; },
      setT(t) { savedElapsed=null; paused = true; pausedT = t; poseAt(t); renderer.render(scene, cam); dirty = false; },
      pause() { if (paused) return; paused = true; savedElapsed=performance.now()-t0; pausedT = phase(savedElapsed); },
      get paused() { return paused; },
      resetView(animated) { goHome(!!animated); },
      // where the view is now (for the page: is it turned away from the start? and for tests)
      view() { return { yaw, pitch, zoom, home: yaw === 0 && pitch === 0 && zoom === 1 && pan.lengthSq() === 0, pos: cam.position.toArray(), target: tgt.toArray(), dist: cam.position.distanceTo(tgt), dpr: curDpr, glow: !!glow, ms: Math.round(ema), fit: !!FIT, moving: !!(spin || anim) }; },
      setView(v) { spin = null; anim = null; if (v.yaw != null) yaw = v.yaw; if (v.pitch != null) pitch = v.pitch; if (v.zoom != null) zoom = clampZ(v.zoom); placeCam(); },
      // can every point that must stay in the picture be seen? (for tests) the widest any of them sits from the middle: 1 = the edge
      reach() { if (!FIT) return 0; cam.updateMatrixWorld(true); const v = new THREE.Vector3(); let m = 0; for (const q of FIT) { v.fromArray(q).project(cam); m = Math.max(m, Math.abs(v.x), Math.abs(v.y)); } return m; },
      setCam(c) { target.fromArray(c.target); off0.copy(new THREE.Vector3().fromArray(c.pos)).sub(target); sph.setFromVector3(off0); if (c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); } yaw = 0; pitch = 0; zoom = 1; pan.set(0, 0, 0); placeCam(); },
      play() { if (!paused) return; paused = false; const w = Math.acos(1 - 2 * Math.min(1, Math.max(0, pausedT))) / Math.PI; t0 = performance.now() - (ex.loop ? pausedT : (hold + w * (1 - 2 * hold)) / 2) * period; if(savedElapsed!==null)t0=performance.now()-savedElapsed; if (!raf) loop(); },
      snapshot() { renderer.render(scene, cam); return cv.toDataURL('image/png'); },
      picture(type, q) { if (glow) glow.render(); else renderer.render(scene, cam); return cv.toDataURL(type || 'image/webp', q || 0.86); },          // what is on the screen, with the soft light
      setEffort(v) { mat.userData.u.uEffort.value = v; dirty = true; },
      setDQS(v) { mat.userData.u.uDQS.value = v; dirty = true; },
      // the glow alone (everything else black, still hiding what is behind it), for the soft light added around working muscles
      shot(mask, q) {
        const bg = scene.background, tm = renderer.toneMapping, swap = [];
        if (mask) {
          scene.background = new THREE.Color(0); renderer.toneMapping = THREE.NoToneMapping; mat.userData.u.uMask.value = 1; sh.visible = false;
          scene.traverse(o => { if (o.isMesh && o.material !== mat && o.visible) { if (o.userData.stage) { swap.push([o, null]); o.visible = false; } else { swap.push([o, o.material]); o.material = blackMat; } } });
        }
        renderer.render(scene, cam); const url = cv.toDataURL('image/jpeg', q || 0.95);
        if (mask) { scene.background = bg; renderer.toneMapping = tm; mat.userData.u.uMask.value = 0; sh.visible = !opt.noShadow; for (const [o, m] of swap) { if (m) o.material = m; else o.visible = true; } }
        dirty = true; return url;
      },
      _bones: bones,
      destroy() {
        alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (io) io.disconnect(); if (ro) ro.disconnect();
        document.removeEventListener('visibilitychange', vis); cv.removeEventListener('wheel', wheel); cv.removeEventListener('webglcontextlost', lost); if (glow) glow.dispose();
        garment.destroy();skel.dispose();mat.dispose(); for (const x of earBits) x.dispose(); for (const e of eq) { e.mm.geometry.dispose(); if (e.more) for (const m of e.more) m.geometry.dispose(); } for (const k in eqCache) eqCache[k].dispose();
        sh.geometry.dispose(); sh.material.map.dispose(); sh.material.dispose(); if (scene.environment) scene.environment.dispose();
        renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); cv.remove();
      }
    };
    if (shaderBad) { api.destroy(); throw new Error('this phone could not prepare the 3D picture'); }
    return api;
  };
  // 1.49: the target-muscle figure: the body standing, front and back, main muscles red and helpers blue, as two pictures
  // (one hidden viewer draws both and is closed again). The last 40 are kept.
  const figs = new Map();
  L.figure = async function (primary, secondary, size) {
    const key = (primary || []).join('|') + '#' + (secondary || []).join('|');
    if (figs.has(key)) return figs.get(key);
    const w = (size && size.w) || 240, h = (size && size.h) || 430, el = document.createElement('div');
    el.style.cssText = `position:fixed;left:-12000px;top:0;width:${w}px;height:${h}px;pointer-events:none;opacity:0`;
    document.body.appendChild(el);
    try {
      const cam = b => ({ pos: [0, 0.78, b ? -3.65 : 3.65], target: [0, 0.78, 0], fov: 30 });
      const v = await L.mount(el, { data: { samples: [], cam: cam(false), equip: [], floor: 0 }, primary, secondary, spin: false, still: true, noShadow: true, dpr: 2 });
      const front = v.snapshot(); v.setCam(cam(true)); const back = v.snapshot(); v.destroy();
      const r = { front, back }; figs.set(key, r); if (figs.size > 40) figs.delete(figs.keys().next().value);
      return r;
    } finally { el.remove(); }
  };
  // the exercises that have their own 3D animation (3d/<file>.json, made by bake_live.py)
  L.ANIMS = window.LIVE3D_ANIMS || { 'bench-press': 'bench', 'back-squat': 'squat', 'pull-up': 'pullup' };
  // 1.49: every library exercise has its own movement in 3d/mv/<id>.json (the list is in moves149.js)
  L.animOf = id => {
    const M = window.LIVE3D_MOVES;
    if (M && M.has && M.has(id)) return base() + 'mv/' + id + '.json';
    return L.ANIMS[id] ? base() + L.ANIMS[id] + '.json' : '';
  };
  window.Live3D = L;
})();
