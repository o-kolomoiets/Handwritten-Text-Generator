/* ═════════════ видеокарта ═════════════
   Та же физика, что в renderPhoto, но каждый пиксель считает шейдер.
   На процессоре остаются только сетка рельефа и случайные параметры снимка. */
const GL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
#define T2(s, p) textureLod(s, p, 0.)
uniform sampler2D uN; uniform vec2 uRes; uniform float uFlip;
vec2 pix(){ return vec2(gl_FragCoord.x, uFlip > .5 ? uRes.y - gl_FragCoord.y : gl_FragCoord.y); }
vec4 N4(float x, float y){ return (T2(uN, (vec2(x, y) + .5) / 512.) - .5) * 8.; }
float grainN(float x, float y){ return N4(x, y).g; } float midN(float x, float y){ return N4(x, y).b; } float wideN(float x, float y){ return N4(x, y).a; }
float c01(float v){ return clamp(v, 0., 1.); }
float ss(float a, float b, float x){ float t = c01((x - a) / (b - a)); return t * t * (3. - 2. * t); }
/* слой чернил: R, G, B — поглощение, A — количество чернил; хранится корнем */
vec4 ink4(sampler2D s, vec2 p, vec2 k, float h){ vec4 v = .25 * (T2(s, (p + vec2(-h)) * k) + T2(s, (p + vec2(h, -h)) * k) + T2(s, (p + vec2(-h, h)) * k) + T2(s, (p + vec2(h)) * k)); return v * v * 6.; }
float inkA(sampler2D s, vec2 p, vec2 k){ float v = T2(s, p * k).a; return v * v * 6.; }
`;
const GL_VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const GL_GRID = `
uniform sampler2D uA; uniform vec3 uG; uniform vec2 uGS; /* начало, шаг, размер сетки */
vec4 A(vec2 p){ return T2(uA, ((p - uG.xy) / uG.z + .5) / uGS); }
`;
// карта теней: лист, телефон, руки и голова между точкой и источником
const GL_SHADOW = GL_HEAD + GL_GRID + `
uniform vec3 uL[2]; uniform float uRho[2], uRef[2]; uniform int uNL; uniform float uCell, uMaxH, uShade, uLefty, uT; uniform bool uOne, uPerson, uLand; uniform vec3 uC;
float rb(vec2 p, vec2 h, float q){ vec2 a = abs(p) - h + q; return length(max(a, 0.)) + min(0., max(a.x, a.y)) - q; }
float cap(vec2 p, vec2 a, vec2 b, float q){ vec2 u = b - a; return length(p - a - u * c01(dot(p - a, u) / dot(u, u))) - q; }
float body(vec2 p){ p.x *= uLefty; vec2 e = uLand ? vec2(40., -14.) : vec2(0.); float d = rb(p, uLand ? vec2(78., 37.) : vec2(37., 78.), 9.);
  d = min(d, min(cap(p, vec2(36., 34.) + e, vec2(62., 92.) + e, 23.), min(cap(p, vec2(62., 92.) + e, vec2(105., 330.) + e, 33.), cap(p, vec2(36., -8.) + e, vec2(44., 22.) + e, 11.))));
  e.x = -e.x; if (!uOne || uLand) d = min(d, min(cap(p, vec2(-36., 40.) + e, vec2(-62., 98.) + e, 22.), cap(p, vec2(-62., 98.) + e, vec2(-110., 330.) + e, 33.))); return d; }
float person(vec3 L, float rho, float ref, vec2 p){
  float z = uT, k = (uC.z - z) / (L.z - z); if (k <= 0. || k >= .98) return 1.;
  vec2 q = p + (L.xy - p) * k - uC.xy; float w = max(2.5, (uC.z - z) / max(.25, ref) * rho * 1.15), v = ss(-w, w, body(q));
  float kh = (uC.z + 210. - z) / (L.z - z); if (kh < .98 && kh > 0.) { vec2 h = p + (L.xy - p) * kh - uC.xy - vec2(0., 235.); float w2 = w * 1.7; v *= ss(-w2, w2, length(h * vec2(1., .85)) - 98.) * ss(-w2, w2, max(abs(h.x) - 215., 95. - h.y)); }
  return v; }
float vis(vec3 L, float rho, vec2 p, float z, float soft){
  vec3 d = L - vec3(p, z); float dh = length(d.xy) + 1e-3, sl = d.z / dh; if (sl >= 5.) return 1.; vec2 u = d.xy / dh;
  float sp = 2. * rho * (1. + sl * sl), sf = uCell * sl * soft + .08, oc = 0., t = .8, q = rho < .03 ? 1.025 : rho < .15 ? 1.13 : 1.4;
  for (int i = 0; i < 110; i++) { if (t > 62. || t > dh || oc >= 1. || t * sl > uMaxH - z + .5 * (sp * t + sf)) break; oc = max(oc, (A(p + u * t).a - z - .03 - t * sl) / (sp * t + sf) + .5); t = t * q + .25; }
  return 1. - c01(oc); }
void main(){ vec2 p = uG.xy + (gl_FragCoord.xy - .5) * uCell; float z = A(p).r; vec4 r = vec4(1.);
  for (int k = 0; k < uNL; k++) { float m = uPerson ? 1. - (1. - person(uL[k], uRho[k], uRef[k], p)) * min(1., uShade * 1.25) : 1.; vec2 v = vec2(vis(uL[k], uRho[k], p, z, .55), vis(uL[k], uRho[k], p, 0., 1.1)) * m; if (k == 0) r.rg = v; else r.ba = v; }
  o = r; }`;
const GL_PHOTO = GL_HEAD + GL_GRID + `
uniform sampler2D uS, uB, uArc, uD, uDB, uDP; uniform vec2 uSS, uBS, uDs, uDBs, uDPs; uniform float uCell, uBC; /* тени, размытая высота, чернила: страница, оборот, соседняя */
uniform vec3 uC, uFw, uRt, uDn, uL[2], uLc[2], uAmb, uWb, uAlb, uAb, uCov, uRul; uniform vec4 uLp[2]; /* ref, d2, сила, пучок */ uniform int uNL, uDesk, uRule, uNF, uNO;
uniform float uF, uK1, uT, uPw, uPh, uEnd, uEndL, uStack, uCover, uNX, uPx, uTooth, uEmb, uGloss, uHaze, uExpo, uVig, uShade, uMar, uWear, uTurn, uRho[2]; uniform bool uBook, uMir, uTorn, uGobo, uBack, uLeft, uLin; uniform vec4 uDS, uFold[2], uW1, uW2, uW3, uRing, uBlot[3];
uniform vec3 uOa[2], uOb[2], uOc[2], uOd[2]; uniform vec2 uOk[2]; /* предметы: концы оси, два цвета, вид и поворот */
float ruleAt(float v, float p){ float aa = max(.5 * uPx, .04), d = v / p; d = abs(d - round(d)) * p; return c01((.075 + aa - d) / (2. * aa)) * min(1., .15 / (2. * aa) + .35); }
float ruling(float x, float y){ if (uRule == 1) return max(ruleAt(x - uRul.x, uRul.z), ruleAt(y - uRul.y, uRul.z)); if (uRule == 2) return y > uRul.y - 1. ? ruleAt(y - uRul.y, uRul.z) : 0.;
  if (uRule == 3) { vec2 q = (vec2(x, y) - uRul.xy) / uRul.z; float aa = max(.5 * uPx, .05), d = length(q - round(q)) * uRul.z; return 1.5 * c01((.24 + aa - d) / (2. * aa)) * min(1., .24 / aa + .2); } return 0.; }
float edgeL(float y){ return uTorn ? .45 * wideN(3.1, y * 1.3 + uNX) + .16 * midN(9.4, y * 2.3 + uNX) + .07 * grainN(5., y * 4. + uNX) + 1.1 * max(0., wideN(60., y * 2.1 + uNX) - 1.1) + .5 : .06 * midN(5., y + uNX); }
float arcAt(int k, float a){ float i = min(2398., a * 10.), f = floor(i); return mix(texelFetch(uArc, ivec2(int(f), k), 0).r, texelFetch(uArc, ivec2(int(f) + 1, k), 0).r, i - f); }
float gobo(vec2 p){ vec2 q = p - uW1.xy; float d = (q.x * uW1.z + q.y * uW1.w) * uW3.y + uW3.x * (q.y * uW1.z - q.x * uW1.w); return ss(uW2.x - uW2.y, uW2.x + uW2.y, d) * (1. - ss(-uW2.y, uW2.y, uW2.w / 2. - abs(d - uW2.z))); }
vec3 desk(vec2 p, out float sp){
  float a = p.x * uDS.x + p.y * uDS.y + uDS.z, b = -p.x * uDS.y + p.y * uDS.x + uDS.w;
  if (uDesk == 2) { sp = .5; return vec3(.69, .685, .665) + wideN(a * .5, b * .5) * .012 + grainN(a * 3., b * 3.) * .008; }
  if (uDesk == 3) { sp = .55; return vec3(.034, .032, .031) + wideN(a * .6, b * .6) * .0025 + grainN(a * 3.4, b * 3.4) * .0028 + (grainN(a * 1.7 + 90., b * 1.7) > 3. ? .035 : 0.); }
  float br = wideN(a * .22, b * .9), fl = sin(6.283 * (b / 17. + 1.5 * wideN(a * .16 + 40., b * .33) + .25 * midN(a * .10, b * .8)));
  float st = midN(a * .085, b * 2.6 + 17.), fs = grainN(a * .11, b * 5.3), po = grainN(a * .55 + 31., b * 8.3 + 5.), v;
  if (uDesk == 0) { float f2 = midN(a * .12 + 9., b * 4.4), f3 = grainN(a * .16, b * 7.7 + 3.), p2 = grainN(a * .8, b * 6.1 + 40.);
    v = clamp(.56 + .07 * br + .055 * fl + .06 * st + .07 * f2 + .075 * f3 - max(0., p2 - 1.15) * .22 - max(0., po - 1.5) * .25, 0., 1.1); sp = .26; return vec3(.245, .145, .073) + vec3(.275, .215, .145) * v; }
  v = clamp(.5 + .10 * br + .15 * fl + .14 * st + .10 * fs - max(0., po - 1.25) * .34, 0., 1.15); sp = .38; return vec3(.040, .018, .009) + vec3(.125, .067, .036) * v; }
/* ручка и карандаш */
float objR(float k, float s){ if (k < .5) return s < 2.5 ? .45 + .10 * max(s, 0.) : s < 15. ? .7 + 3.2 * pow((s - 2.5) / 12.5, .62) : s < 137. ? 3.9 : 3.35; return s < 3. ? .35 + .22 * max(s, 0.) : s < 21. ? 1. + 2.6 * (s - 3.) / 18. : s < 156. ? 3.6 : s < 166. ? 3.72 : 3.3; }
float sdO(int k, vec3 q, out float s){
  vec3 ax = uOb[k] - uOa[k]; float L = length(ax); ax /= L; vec3 w = q - uOa[k]; s = dot(w, ax); vec3 rd = w - ax * s; float r = length(rd), R = objR(uOk[k].x, clamp(s, 0., L)); vec3 e1 = normalize(cross(ax, vec3(0., 0., 1.))), e2 = cross(e1, ax);
  if (uOk[k].x > .5) { if (s > 19. && s < 156.) R *= .905 / cos(mod(atan(dot(rd, e2), dot(rd, e1)) + 6.2832, 1.0472) - .5236); }
  float so = s - clamp(s, 0., L), d = so == 0. ? r - R : length(vec2(max(r - R, 0.), so));
  if (uOk[k].x < .5) { float c = cos(uOk[k].y), n = sin(uOk[k].y); vec3 up = e2 * c + e1 * n, sd = e1 * c - e2 * n; vec2 b = vec2(dot(rd, up), dot(rd, sd)); vec3 g = abs(vec3(s - L + 28., b.x - 5.1, b.y)) - vec3(22., .4, 1.2), m = abs(vec3(s - L + 7.5, b.x - 3.4, b.y)) - vec3(1.5, 1.9, 1.2); d = min(d, min(length(max(g, 0.)) + min(0., max(g.x, max(g.y, g.z))), length(max(m, 0.)) + min(0., max(m.x, max(m.y, m.z)))) - .18); }
  return d; }
vec3 objCol(int k, float s, vec3 q, out float sp, out float se){
  sp = .32; se = 90.; if (uOk[k].x < .5) { if (s < 2.5) { sp = .9; return vec3(.42); } if (s < 15.) return uOc[k] * .75; if (s < 42. && uOc[k].r < .5) { sp = .06; se = 18.; return vec3(.022); } return s > 137. ? uOd[k] : uOc[k]; }
  if (s < 3.) { sp = .2; se = 20.; return vec3(.03); } if (s < 21.) { sp = .02; return vec3(.55, .36, .20) * (1. + .07 * grainN(s * 1.2, q.x * 5. + q.y * 5.)); } if (s < 156.) return uOc[k]; if (s < 166.) { sp = .8; return vec3(.46, .42, .30) * (.8 + .2 * sin(s * 2.4)); } sp = .03; return uOd[k]; }
/* тень предмета: насколько близко луч к источнику проходит от его оси */
float objSh(vec3 P, vec3 l, float rho){ float v = 1.; for (int k = 0; k < uNO; k++) { vec3 B = uOb[k] - uOa[k], w = P - uOa[k]; float c = dot(B, B), b = dot(l, B), d = dot(l, w), e = dot(B, w), D = max(c - b * b, 1e-3), tc = c01((e - b * d) / D), s = max(0., dot(uOa[k] + B * tc - P, l)); float q = length(P + l * s - uOa[k] - B * c01(dot(P + l * s - uOa[k], B) / c)), W = s * rho * 1.15 + .22; v *= ss(-W, W, q - objR(uOk[k].x, tc * sqrt(c))); } return v; }
float gEdge; /* расстояние до ближайшей границы материалов, мм */
vec3 trace(vec2 px){
  if (uMir) px.x = uRes.x - px.x;                                      /* левая страница: весь мир зеркален */
  vec2 n = (px - uRes * .5) / uF; n *= 1. + uK1 * dot(n, n) * 4.;
  vec3 d = uFw + n.x * uRt + n.y * uDn; float z = uT; vec2 p; for (int i = 0; i < 4; i++) { p = uC.xy + (z - uC.z) / d.z * d.xy; z = A(p).r; } p = uC.xy + (z - uC.z) / d.z * d.xy;
  bool lf = uBook && p.x < 0.; float x = p.x, y = p.y, ax = uBook ? abs(x) : x, E1 = lf ? uEndL : uEnd, sd = max(max(-y, y - uPh), ax - E1 - (uBook || x < uEnd - 1. ? 0. : .05 * midN(7., y + 60.))); if (!uBook && x < 6.) sd = max(sd, edgeL(y) - x);
  bool inside = sd <= 0., paper = inside; gEdge = sd; vec3 alb, nr = vec3(0., 0., 1.); float sp = .035, se = 9., ik = 0., ao;
  if (inside) {
    nr = vec3(-A(p).gb, 1.); float u = uBook ? arcAt(lf ? 1 : 0, ax) : x, v = y, X = lf == uMir ? u : uPw - u, sX = (x < 0.) == uMir ? 1. : -1.; if (!uBook) { X = uMir ? uPw - u : u; sX = uMir ? -1. : 1.; } float nX = X + (lf ? 310. : 0.); bool ver = lf != uMir;
    float gr = grainN(nX * 5.2, v * 5.2), md = midN(nX * 3.1 + 70., v * 3.1), a = 1. + gr * .008 + md * .006 + wideN(nX * 2.2, v * 2.2) * .008, aa = max(.5 * uPx, .04);
    float line = ruling(X, v) * (.85 + .12 * gr), red = uMar > 0. ? c01((.12 + aa - abs(X - (ver ? uPw - uMar : uMar))) / (2. * aa)) * .8 : 0.; vec4 I = vec4(0.);
    vec2 l = normalize(uL[0] - vec3(p, 0.)).xy * .14; l.x *= sX;
    if (!lf) { I = ink4(uD, vec2(X, v), uDs, .27 * uPx); a *= 1. + clamp((inkA(uD, vec2(X, v) - l, uDs) - inkA(uD, vec2(X, v) + l, uDs)) * uEmb, -.05, .05); if (uBack) a *= 1. - .055 * min(1.4, inkA(uDB, vec2(uPw - X, v), uDBs)); }
    else if (uLeft) { I = ink4(uDP, vec2(X, v), uDPs, .27 * uPx); a *= 1. + clamp((inkA(uDP, vec2(X, v) - l, uDPs) - inkA(uDP, vec2(X, v) + l, uDPs)) * uEmb, -.05, .05); }
    if (I.a > .002) { float t1 = .5 + .5 * clamp(gr * .55 + md * .25 + .55, -1., 1.); I *= max(0., 1. - uTooth * (1. - t1) * (1.9 - min(1.4, I.a))); }
    for (int i = 0; i < uNF; i++) { float q = u * uFold[i].x + v * uFold[i].y - uFold[i].z + .10 * midN(11., (u + v) * 1.3), e = exp(-q * q / .035) * uFold[i].w; a *= 1. - .10 * e * (1. + .5 * gr); I *= 1. - .55 * e; }
    if (uTorn && x < 6. && x < edgeL(y) + .7) { a *= 1.05; line *= .3; }
    alb = uAlb * a * exp(-I.rgb * uAb - line * vec3(.42, .235, .10) - red * vec3(.16, .95, .8)); ik = I.a;
    if (uWear > 0.) { /* следы использования */
      float ed = min(E1 - ax, min(y, uPh - y)); if (!uBook) ed = min(ed, x); alb *= 1. - uWear * exp(-max(ed, 0.) / 6.) * (.10 + .05 * md) * vec3(.8, .95, 1.2);
      if (!lf) { vec2 q = vec2(u, v) - uRing.xy; float e = length(q) - uRing.z, th = atan(q.y, q.x), gp = ss(-.55, .25, sin(th + uTurn) + .35 * wideN(th * 30. + 9., 5.)), k = (exp(-e * e / .42) * (.75 + .25 * md) + .5 * exp(-(e + 2.2) * (e + 2.2) / 1.6) * ss(.2, 1.4, wideN(th * 44., 90.)) + .045 * ss(0., -9., e)) * gp * uRing.w; alb *= exp(-k * vec3(.30, .62, 1.25));
        for (int i = 0; i < 3; i++) { float b = ss(1., .25, length(vec2(u, v) - uBlot[i].xy) / uBlot[i].z); alb *= 1. - b * uBlot[i].w * (.045 + .02 * md) * vec3(.8, .95, 1.25); } }
    }
    vec2 b = T2(uB, ((p - uG.xy) / uBC + .5) / uBS).rg; ao = 1. - .34 * c01((b.r - z) / 3.) - .20 * c01((b.g - z) / 5.);
  } else {
    float e = 1e9; if (uBook) { vec2 q = uC.xy + (uT * .55 - uC.z) / d.z * d.xy; e = max(abs(q.x) - (q.x < 0. ? uEndL : uEnd), max(q.y - uPh, -q.y)); if (e < uStack + uCover) { p = q; z = uT * .55; } gEdge = min(gEdge, min(abs(e - uStack), abs(e - uStack - uCover))); }
    ao = .75;
    if (e < uStack) { float l = .5 + .5 * sin(e / uStack * 31.415 + midN(p.x * .3, p.y * .3)); alb = uAlb * (.52 + .30 * l) * (1. - .45 * max(0., e) / uStack); paper = true; }
    else { if (e < uStack + uCover) alb = uCov; else { p = uC.xy - uC.z / d.z * d.xy; z = 0.; alb = desk(p, sp); se = 46.; }
      vec2 b = T2(uB, ((p - uG.xy) / uBC + .5) / uBS).rg; ao = 1. - .50 * c01(b.r / 2.6) - .22 * c01(b.g / 4.); }
  }
  vec3 vw = normalize(d), P = vec3(p, z); bool obj = false;
  for (int k = 0; k < uNO; k++) { /* луч задел предмет раньше бумаги? */
    vec3 a = uOa[k], b = uOb[k], w = P - a, B = b - a; float q = length(w - B * c01(dot(w, B) / dot(B, B))), s = 0.; ao *= 1. - .42 * exp(-max(q - objR(uOk[k].x, c01(dot(w, B) / dot(B, B)) * length(B)), 0.) / 2.);
    if (q < 20.) { float tm = (z - uC.z) / vw.z, t = max(0., (max(a.z, b.z) + 6.5 - uC.z) / vw.z), md = 9., hit = 0.; for (int i = 0; i < 34; i++) { if (hit < .5 && t < tm) { float h = sdO(k, uC + vw * t, s); md = min(md, h); if (h < .025) hit = 1.; else t += h * .82; } }
      if (hit > .5) { P = uC + vw * t; vec2 e = vec2(.06, -.06); float s2; vec3 g = e.xyy * sdO(k, P + e.xyy, s2) + e.yyx * sdO(k, P + e.yyx, s2) + e.yxy * sdO(k, P + e.yxy, s2) + e.xxx * sdO(k, P + e.xxx, s2); nr = normalize(g); alb = objCol(k, s, P, sp, se); ik = 0.; obj = true; ao = .62 + .38 * nr.z; gEdge = -dot(nr, vw) < .34 ? 0. : 9.; } else gEdge = min(abs(gEdge), md); } }
  nr = normalize(nr); vec3 E = uAmb * ao, G = vec3(0.); vec4 S = T2(uS, ((P.xy - uG.xy) / uCell + .5) / uSS);
  for (int k = 0; k < uNL; k++) {
    vec3 l = uL[k] - P; float d2 = dot(l, l); l /= sqrt(d2); float c = max(0., dot(nr, l));
    float V = k == 0 ? (inside ? S.r : S.g) : (inside ? S.b : S.a); if (uGobo) V *= 1. - (1. - gobo(P.xy)) * min(1., .25 + uShade); if (uLp[k].w > .5) V *= l.z * l.z * l.z; if (uNO > 0 && !obj) V *= objSh(P, l, uRho[k]);
    float f = V * uLp[k].z * uLp[k].y / d2; E += f * c / uLp[k].x * uLc[k]; vec3 h = normalize(l - vw); float nh = dot(nr, h);
    if (nh > .7) { float vh = c01(1. + dot(h, vw)), fr = 1. + 9. * vh * vh * vh * vh * vh; G += f * sp * fr * pow(nh, se) * uLc[k]; if (ik > .15 && inside) G += f * .20 * uGloss * fr * min(1., ik) * pow(nh, 70.) * vec3(1.05, .82, .95); } }
  return alb * E + G + uHaze; }
float tone(float v){ v = min(v, 1.5); v = v < .62 ? v : .62 + (1. - exp(-(v - .62) / .36)) * .36; float q = v <= .0031308 ? 12.92 * v : 1.055 * pow(v, 1. / 2.4) - .055; return q + .055 * sin((q - .5) * 6.283) * .75 * (q < .5 ? 1. : .55); }
vec4 dev(vec3 c, vec2 px, float a){ vec2 q = px - uRes * .5; float r = dot(q, q) / dot(uRes, uRes) * 4.; c *= uWb * uExpo * (1. - uVig * r * (.55 + .45 * r)); return vec4(tone(c.r), tone(c.g), tone(c.b), a); }
`;
// первый проход: одна проба на пиксель, в альфе отмечены границы материалов
const GL_PH1 = GL_PHOTO + `void main(){ vec2 px = pix(); vec3 c = trace(px); bool e = abs(gEdge) < 1.6 * uPx || (uBook && gEdge > 0. && gEdge < uStack + uCover + 2. * uPx); if (uLin) o = vec4(sqrt(min(c.ggg, 2.) / 2.), 1.); else o = dev(c, px, e ? 0. : 1.); }`;
// второй проход: на границах ещё девять проб, остальное копируется
const GL_PH2 = GL_PHOTO + `uniform sampler2D uI; uniform int uAA; void main(){ vec2 px = pix(); vec4 q = texelFetch(uI, ivec2(px), 0); vec3 c = vec3(0.); int n = q.a > .5 ? 0 : uAA; for (int i = 0; i < n; i++) c += min(vec3(1.2), trace(px - .5 + (vec2(i % 3, i / 3) + .5) / 3.)); o = q.a > .5 ? q : dev(c / 9., px, 1.); }`;
const GL_BLUR = GL_HEAD + `uniform sampler2D uI; uniform vec2 uDir; void main(){ vec2 uv = gl_FragCoord.xy / uRes; vec3 c = texture(uI, uv).rgb * .2; for (int i = 1; i < 4; i++) { float w = i == 1 ? .175 : i == 2 ? .135 : .09; c += (texture(uI, uv + uDir * float(i)).rgb + texture(uI, uv - uDir * float(i)).rgb) * w; } o = vec4(c, 1.); }`;
// объектив и матрица: потеря резкости к краям, шум, доводка резкости
const GL_POST = GL_HEAD + `uniform sampler2D uI, uJ; uniform float uCam, uAmp, uFy; uniform vec2 uTilt; uniform ivec2 uO;
vec4 nx(ivec2 p){ return (texelFetch(uN, p & 511, 0) - .5) * 8.; }
void main(){ vec2 px = pix(), uv = px / uRes, X = uv - .5; vec3 p = texture(uI, uv).rgb, b = texture(uJ, uv).rgb; ivec2 q = ivec2(px) + uO;
  float df = abs((X.y - uFy) * uTilt.y + X.x * uTilt.x), m = min(.92, (df * 1.1 + dot(X, X) * .55) * (.45 + .9 * uCam) + .10 * uCam), na = uAmp / 255. * (1.35 - .95 * p.g); vec4 n = nx(q); ivec2 h = q / 2;
  o = vec4(p + (b - p) * m + (p - b) * (1. - m) * (.30 + .25 * uCam) * .55 + (n.r * .55 + n.g * .75) * na + vec3(nx(h).g * .55, 0., nx(h + ivec2(211, 0)).g * .75) * na, 1.); }`;
const GL_SCAN = GL_HEAD + `uniform sampler2D uD; uniform vec2 uDs, uO; uniform float uS, uTooth, uRot, uMar, uPre; uniform vec3 uRul; uniform int uRule; uniform bool uClear, uWhite;
float ln(float v, float p, float lw){ float d = abs(v / p - round(v / p)) * p; return c01(lw * .5 + .6 - d); }
void main(){ vec2 px = pix(), c = px / uRes - .5, p = (px + vec2(-uRes.y * uRot * c.y, uRes.x * uRot * c.x)) / uS, q = floor(px) * max(1., 7.87 / uS) + uO; vec4 n = (texelFetch(uN, ivec2(q) & 511, 0) - .5) * 8.; float w = (texelFetch(uN, ivec2(q / 4.) & 511, 0).a - .5) * 8.;
  vec4 I = ink4(uD, p, uDs, .25 / uS); if (I.a > 0.) { float t = .5 + .5 * clamp(n.g * .55 + n.b * .25 + .55, -1., 1.); I *= max(0., 1. - uTooth * (1. - t) * (1.9 - min(1.4, I.a))); }
  if (uClear) { float m = max(I.r, max(I.g, I.b)), a = 1. - exp(-m * (I.a > 0. ? 1. : .75)); o = vec4(exp(-I.rgb * ((I.a > 0. ? 1.85 : 1.1) / max(m, 1e-4))) * mix(1., a, uPre), a); return; }
  float g = 0., r = 0., lw = .13 * uS; vec2 v = p * uS, k = uRul.xy * uS; float rp = uRul.z * uS; if (uRule == 1) g = max(ln(v.x - k.x, rp, lw), ln(v.y - k.y, rp, lw)); else if (uRule == 2) { if (v.y > k.y - 3.) g = ln(v.y - k.y, rp, lw); } else if (uRule == 3) { vec2 e = (v - k) / rp; g = 1.5 * c01(.26 * uS + .5 - length(e - round(e)) * rp); } if (uMar > 0.) r = c01(lw * .6 + .6 - abs(v.x - uMar * uS)); g *= .86 + .10 * n.g;
  float L = (1. + n.g * .004 + n.b * .0016 + w * .0022) * (1. - .035 * exp(-px.x / (uS * 2.2)) + n.r * .0035); vec3 P = uWhite ? vec3(250., 250., 248.) : vec3(250., 249., 244.);
  o = vec4((P * L * exp(-I.rgb - g * vec3(.20, .115, .045) - r * vec3(.08, .42, .34)) + 3.) / 255., 1.); }`;

class GpuPhoto {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw Error('нет WebGL2'); this.cv = canvas; this.max = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (this.max < 4096) throw Error('слабая видеокарта');
    gl.bindVertexArray(gl.createVertexArray()); this.P = {}; this.T = {}; this.F = {};
    // все программы отправляем на сборку сразу, проверяем потом: драйвер собирает их параллельно
    for (const [k, f] of [['scan', GL_SCAN], ['shadow', GL_SHADOW], ['photo', GL_PH1], ['edge', GL_PH2], ['blur', GL_BLUR], ['post', GL_POST]]) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, GL_VERT], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); this.P[k] = { p, u: null }; }
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    const N = noiseTiles(), b = new Uint8Array(NT * NT * 4), e = v => Math.max(0, Math.min(255, Math.round((v / 8 + .5) * 255))); for (let i = 0; i < NT * NT; i++) { b[i * 4] = e(N.fine[i]); b[i * 4 + 1] = e(N.grain[i]); b[i * 4 + 2] = e(N.mid[i]); b[i * 4 + 3] = e(N.wide[i]); }
    this.tex('N', gl.RGBA8, NT, NT, gl.RGBA, gl.UNSIGNED_BYTE, b, gl.LINEAR, gl.REPEAT); this.tex('0', gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); this.keyA = '';
  }
  async ready() { const gl = this.gl; if (this.par) for (const k in this.P) while (!gl.getProgramParameter(this.P[k].p, this.par.COMPLETION_STATUS_KHR)) await new Promise(f => setTimeout(f, 8)); for (const k in this.P) this.prog(k); return this; }
  prog(k) { const gl = this.gl, q = this.P[k]; if (!q.u) { if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw Error(k + ': ' + gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(q.p)); q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(q.p, a.name), a.type, a.size]; } } gl.useProgram(q.p); this.cur = q; this.unit = 0; return q; }
  set(o) { const gl = this.gl; for (const k in o) { const u = this.cur.u[k]; if (!u) continue; const v = o[k], a = typeof v === 'object' ? v : [v];
    switch (u[1]) { case gl.FLOAT: gl.uniform1fv(u[0], a); break; case gl.FLOAT_VEC2: gl.uniform2fv(u[0], a); break; case gl.FLOAT_VEC3: gl.uniform3fv(u[0], a); break; case gl.FLOAT_VEC4: gl.uniform4fv(u[0], a); break; case gl.INT_VEC2: gl.uniform2iv(u[0], a); break;
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + this.unit); gl.bindTexture(gl.TEXTURE_2D, (this.T[v] || this.T['0']).t); gl.uniform1i(u[0], this.unit++); break; default: gl.uniform1iv(u[0], a.map(Number)); } } }
  tex(k, f, w, h, fmt, type, data, flt, wrap) { const gl = this.gl, o = this.T[k] || (this.T[k] = { t: gl.createTexture() }); gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, o.t);
    if (o.w === w && o.h === h && o.f === f) { if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, fmt, type, data); return o; }
    gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, fmt, type, data); const l = flt || gl.LINEAR, c = wrap || gl.CLAMP_TO_EDGE; for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, l], [gl.TEXTURE_MAG_FILTER, l], [gl.TEXTURE_WRAP_S, c], [gl.TEXTURE_WRAP_T, c]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return Object.assign(o, { w, h, f }); }
  to(k, w, h) { const gl = this.gl; if (!k) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } } else { const t = this.tex(k, gl.RGBA8, w, h, gl.RGBA, gl.UNSIGNED_BYTE, null), f = this.F[k] || (this.F[k] = gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); } gl.viewport(0, 0, w, h); }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  // слой чернил: q = { D, w, h, s } или null
  ink(k, q) { const gl = this.gl; if (!q || !q.D) { if (this.T[k]) { gl.deleteTexture(this.T[k].t); delete this.T[k]; } return; } this.tex(k, gl.RGBA8, q.w, q.h, gl.RGBA, gl.UNSIGNED_BYTE, q.D).s = q.s; }
  read(w, h) { const b = new Uint8ClampedArray(w * h * 4); this.gl.readPixels(0, 0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(b.buffer)); return b; }
  // рельеф и тени пересчитываем, только когда изменилось то, от чего они зависят
  relief(Q, quick, low) {
    const gl = this.gl, st = Q.st, kA = JSON.stringify([st.shot, st.leaf, st.sides, st.paper, Q.scene, st.bend, st.crump]), kS = kA + JSON.stringify([st.light, st.tilt, st.shade]);
    if (kA !== this.keyA) {
      const G = paperGrid(Q, .55), { Z, gw, gh, g, gx0, gy0 } = G, n = gw * gh, a = new Float32Array(n * 4), HT = new Float32Array(n); let mx = 0; this.G = G;
      for (let j = 0, i = 0; j < gh; j++) { const y = gy0 + j * g, ey = Math.max(y - Q.ph, -y); for (let k = 0; k < gw; k++, i++) { const x = gx0 + k * g, z = Z[i], ex = Math.max(Q.book ? Math.abs(x) - (x < 0 ? Q.xEndL : Q.xEnd) : Math.max(x - Q.xEnd, -x), ey), c = ex <= -g / 2 ? 1 : ex >= g / 2 ? 0 : .5 - ex / g, lo = ex < Q.stackW + Q.cover ? Q.T * .6 : 0, H = z * c + lo * (1 - c), o = i * 4; HT[i] = H; if (H > mx) mx = H;
        const l = k ? i - 1 : i, r = k < gw - 1 ? i + 1 : i, u = j ? i - gw : i, d = j < gh - 1 ? i + gw : i; a[o] = z; a[o + 1] = (Z[r] - Z[l]) / (2 * g); a[o + 2] = (Z[d] - Z[u]) / (2 * g); a[o + 3] = H; } }
      this.tex('A', gl.RGBA16F, gw, gh, gl.RGBA, gl.FLOAT, a); this.gs = [gw, gh]; this.mx = mx;
      // затенение от соседних выступов: высота, размытая в двух масштабах
      const q = 4, bw = Math.ceil(gw / q), bh = Math.ceil(gh / q), c = new Float32Array(bw * bh), at = (i, j) => HT[Math.max(0, Math.min(gh - 1, j)) * gw + Math.max(0, Math.min(gw - 1, i))]; for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) c[j * bw + i] = (at(i * q - 1, j * q - 1) + at(i * q + 1, j * q - 1) + at(i * q - 1, j * q + 1) + at(i * q + 1, j * q + 1)) / 4;
      const b1 = boxBlur(c, bw, bh, 2), b2 = boxBlur(c, bw, bh, 6), ab = new Float32Array(bw * bh * 2); for (let i = 0; i < bw * bh; i++) { ab[i * 2] = b1[i]; ab[i * 2 + 1] = b2[i]; } this.tex('B', gl.RG16F, bw, bh, gl.RG, gl.FLOAT, ab); this.bs = [bw, bh]; this.bc = g * q;
      this.tex('arc', gl.R32F, 2400, 2, gl.RED, gl.FLOAT, Q.arcs, gl.NEAREST); this.keyA = kA; this.keyO = '';
    }
    const kO = [st.objects, low, st.ink].join(); if (kO !== this.keyO) { this.obj = placeObjects(Q, this.G, low); this.keyO = kO; }
    if (kS !== this.keyS || (!quick && this.cell > 1)) { // черновику хватает карты теней погрубее
      const G = this.G, cell = quick ? 1.4 : .65, w = Math.ceil(G.gw * G.g / cell), h = Math.ceil(G.gh * G.g / cell), L = Q.light.L, z2 = f => [...L, ...L].slice(0, 2).flatMap(f);
      this.prog('shadow'); this.to('S', w, h); this.set({ uA: 'A', uG: [G.gx0, G.gy0, G.g], uGS: this.gs, uL: z2(l => l.p), uRho: z2(l => l.rho), uRef: z2(l => l.ref), uNL: L.length, uCell: cell, uMaxH: this.mx, uShade: st.shade, uLefty: Q.lefty, uOne: Q.one, uLand: Q.spread, uPerson: st.light !== 'flash', uC: Q.C, uT: Q.T }); this.draw(); this.ss = [w, h]; this.cell = cell; this.keyS = kS;
    }
  }
  // size — короткая сторона кадра; o: { flip, low, out, quick }
  photo(st0, size, o = {}) {
    const Q = shotSetup(st0, o.flip), st = Q.st, L = Q.light.L, z2 = f => [...L, ...L].slice(0, 2).flatMap(f), pen = PENS[st.pen], T = this.T, gb = L[0].gobo, G0 = [0, 0, 0, 0], W = Q.spread ? Math.round(size * 4 / 3) : size, H = Q.spread ? size : Math.round(size * 4 / 3), out = o.out; this.relief(Q, o.quick, o.low || Q.ph);
    const O = this.obj, o2 = f => [...O, ...O, ...O].length ? [...O, ...O].slice(0, 2).flatMap(f) : null, sc = k => T[k] ? [T[k].s / T[k].w, T[k].s / T[k].h] : [0, 0], G = this.G;
    const uni = (w, h, lin, expo) => { const F = Q.F1 * Math.min(w, h); return { uN: 'N', uA: 'A', uS: 'S', uB: 'B', uArc: 'arc', uD: 'D', uDB: 'DB', uDP: 'DP', uRes: [w, h], uFlip: 0, uG: [G.gx0, G.gy0, G.g], uGS: this.gs, uSS: this.ss, uBS: this.bs, uCell: this.cell, uBC: this.bc,
      uDs: sc('D'), uDBs: sc('DB'), uDPs: sc('DP'), uBack: !!T.DB, uLeft: !!T.DP, uC: Q.C, uFw: Q.fw, uRt: Q.rt, uDn: Q.dn, uL: z2(l => l.p), uLc: z2(l => l.c), uRho: z2(l => l.rho), uLp: z2(l => [l.ref, l.d2, l.s, l.beam ? 1 : 0]), uNL: L.length, uAmb: Q.light.amb, uWb: Q.light.wb, uHaze: Q.light.haze,
      uAlb: Q.alb, uAb: Q.ab, uCov: Q.coverC, uDesk: ['oak', 'walnut', 'white', 'dark'].indexOf(st.desk), uRule: ['none', 'grid', 'line', 'dot'].indexOf(Q.pg.rule), uRul: [Q.pg.ox, Q.pg.oy, Q.pg.rp || 5], uNF: Q.shape.fold.length, uFold: [...Q.shape.fold.map(f => f.slice(0, 4)), G0, G0].slice(0, 2).flat(), uF: F, uK1: Q.k1, uT: Q.T, uPw: Q.pw, uPh: Q.ph, uEnd: Q.xEnd, uEndL: Q.xEndL, uStack: Q.stackW, uCover: Q.cover, uNX: Q.nX, uPx: Q.dist / F,
      uTooth: pen.tooth, uEmb: st.pen === 'ball' ? .03 : .009, uGloss: st.pen === 'fountain' ? .25 : 1, uShade: st.shade, uMar: Q.pg.margin, uBook: Q.book, uMir: Q.flip, uTorn: Q.torn, uGobo: !!gb, uDS: [Q.DS.c, Q.DS.s, Q.DS.ox, Q.DS.oy], uW1: gb ? [gb.cx, gb.cy, gb.c, gb.s] : [0, 0, 1, 0], uW2: gb ? [gb.off, gb.w, gb.bar, gb.bw] : [0, 1, 0, 0], uW3: gb ? [gb.sk, gb.f, 0, 0] : [0, 1, 0, 0],
      uWear: Q.wear, uTurn: Q.turn, uRing: Q.ring, uBlot: Q.blots.flat(), uNO: O.length, uOa: o2(q => q.a), uOb: o2(q => q.b), uOc: o2(q => q.c0), uOd: o2(q => q.c1), uOk: o2(q => [q.kind, q.up]), uLin: lin, uExpo: expo, uVig: Q.vig }; };
    const put = (w, h, lin, expo, x) => { const u = { ...uni(w, h, lin, expo), ...x }; if (!O.length) for (const k of ['uOa', 'uOb', 'uOc', 'uOd', 'uOk']) delete u[k]; this.set(u); };
    // автоэкспозиция по крошечному кадру
    const kE = this.keyS + this.keyO + st.desk + st.pen; if (kE !== this.keyE || !this.expo) { const [w, h] = Q.spread ? [64, 48] : [48, 64]; this.prog('photo'); this.to('E', w, h); put(w, h, true, 1); this.draw(); const b = this.read(w, h), a = []; for (let y = 5; y < h - 5; y++) for (let x = 5; x < w - 5; x++) a.push((b[(y * w + x) * 4] / 255) ** 2 * 2); a.sort((p, q) => p - q); this.expo = Q.exK / Math.max(.05, a[Math.floor(a.length * .86)]); this.keyE = kE; }
    this.prog('photo'); this.to('I0', W, H); put(W, H, false, this.expo); this.draw(); this.prog('edge'); this.to('I', W, H); put(W, H, false, this.expo, { uI: 'I0', uAA: 9 }); this.draw();
    const hw = W >> 1, hh = H >> 1, k = Math.max(1, size / 1500 * (.8 + st.cam)) * .8; this.prog('blur'); this.to('J1', hw, hh); this.set({ uI: 'I', uRes: [hw, hh], uDir: [k / hw, 0] }); this.draw(); this.prog('blur'); this.to('J2', hw, hh); this.set({ uI: 'J1', uRes: [hw, hh], uDir: [0, k / hh] }); this.draw();
    this.prog('post'); this.to(out ? 'X' : null, W, H); this.set({ uN: 'N', uI: 'I', uJ: 'J2', uRes: [W, H], uFlip: out ? 0 : 1, uCam: st.cam, uAmp: (1.1 + 2.6 * st.cam) * Q.light.noise, uFy: Q.fy, uTilt: [Math.sin(Q.yaw) * Math.sin(Q.tilt) * 1.6 * (Q.flip ? -1 : 1), Math.sin(Q.tilt) * 2.1], uO: [Q.ox, Q.oy] }); this.draw();
    return out ? { w: W, h: H, buf: this.done(W, H), mm: Q.spread ? [240, 180] : [180, 240] } : { w: W, h: H };
  }
  // s — пикселей на миллиметр; o: { verso, out }
  scan(st, s, o = {}) {
    const gl = this.gl, pg = PAPERS[st.paper], w = Math.round(pg.w * s), h = Math.round(pg.h * s), r = rng(hash('paper' + st.take)), T = this.T, clear = st.look === 'clear', rot = r.n(.003), out = o.out; gl.disable(gl.BLEND);
    this.prog('scan'); this.to(out ? 'X' : null, w, h); this.set({ uN: 'N', uD: 'D', uRes: [w, h], uFlip: out ? 0 : 1, uDs: T.D ? [T.D.s / T.D.w, T.D.s / T.D.h] : [0, 0], uO: [(r() * 512) | 0, (r() * 512) | 0], uS: s, uTooth: PENS[st.pen].tooth, uRot: clear ? 0 : rot, uMar: pg.margin ? (o.verso ? pg.w - pg.margin : pg.margin) : 0, uRule: ['none', 'grid', 'line', 'dot'].indexOf(pg.rule), uRul: [pg.ox, pg.oy, pg.rp || 5], uClear: clear, uWhite: !!pg.white, uPre: out ? 0 : 1 }); this.draw();
    return out ? { w, h, buf: this.done(w, h), mm: [pg.w, pg.h] } : { w, h };
  }
  done(w, h) { const b = this.read(w, h), gl = this.gl; for (const k of ['X', 'I0', 'I', 'J1', 'J2']) if (this.T[k]) { gl.deleteTexture(this.T[k].t); delete this.T[k]; } return b.buffer; } // большие буферы после выгрузки не держим
  // сообщает, когда видеокарта действительно закончила кадр
  done1() { const gl = this.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush(); return new Promise(res => { const c = () => { const q = gl.isContextLost() ? gl.WAIT_FAILED : gl.clientWaitSync(f, 0, 0); if (q === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 8000) setTimeout(c, 3); else { gl.deleteSync(f); res(performance.now() - t0); } }; setTimeout(c, 0); }); }
}
