/* ═══════════════════════════════════════════════════════════════════════════
   DASH-TOWN: the Dash network drawn as a town of glass at night.

   The plan is the network's own structure, and the counts come from the chain:
     · the Townhall, in the middle, is the vote;
     · the lots around it are the proposals on the ballot, one each. A lot's building is as tall as
       the proposal's lead, and a line of light in the air marks the lead it needs to pass;
     · every house is a masternode. A house has one vote;
     · every tower is an evonode. It is four houses tall because it has four votes. The rail of light
       along the roofs of the outermost towers is Dash Platform, which only evonodes carry;
     · a visitor who enters the nodes they vote with sees that many houses and towers fully lit, each with
       a lamp on its roof and a thin beam above it. They are spread evenly through the town;
     · the mine at the edge is where blocks are found, and the road from it to the hall is the chain;
     · each light on the streets is a transaction in the newest block.
   It renders through DavaLight, the kit's camera, so bright things bloom the way a lens shows them.

   DashTown.mount(canvas, { scene: 'town' | 'hall' | 'lot', reduce, frame: { cx, half }, onFrame })
     → { round, block, focus, at, pick, frame, ripple, tick, shot, stop, counts }
   DashTown.hold(true) holds every town still while the film plays over them; hold(false) lets them move again.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var DT = window.DashTown = { instances: [], held: document.documentElement.classList.contains('film-on'), hold: function (on) { DT.held = !!on; } }, TAU = Math.PI * 2, HALF = Math.PI / 2;

  /* ── small maths ─────────────────────────────────────────────────────── */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function persp(f, a, n, fa) { var t = 1 / Math.tan(f / 2), nf = 1 / (n - fa);
    return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) * nf, -1, 0, 0, 2 * fa * n * nf, 0]; }
  function look(e, c, u) { var z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; }
  function mul(a, b) { var o = new Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; }
    return o; }
  /* a seeded generator, so the same counts always draw the same town */
  function rng(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  DT.hash = function (s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  var C = { dash: [0, .55, .9], ice: [.62, .82, 1], amber: [1, .76, .43], rose: [.96, .43, .58], pearl: [.86, .8, 1], lilac: [.85, .71, 1],
    glow: [1, .84, .62], rail: [.5, .78, 1], street: [.05, .42, .9] };
  /* how big things are. A tower is four houses tall. */
  var HOUSE = .2, TOWER = HOUSE * 4, LINE_Y = .9, LOT_R = 3.02, GAP = .36, LOT_CW = .107, LOT_FH = .11;
  var SPOKES = 8, SEG = TAU / SPOKES, A0 = HALF, SQUARE = 2.1, T_PITCH = .3, T_STEP = .4, H_PITCH = .235;
  DT.SCENES = {
    town: { cam: { el: .25, fov: .8, horizon: .24, tall: { el: .36, horizon: .15 } }, beam: [13, .36, [.1, .5, 1]] },
    hall: { fit: 3.9, spot: 3.7, cam: { dist: 11.4, el: .72, fov: .62, aim: .5 }, beam: [9, .28, [.1, .5, 1]] },
    lot:  { fit: 7.6, home: true, cam: { dist: 23, el: .56, fov: .62, aim: .8 }, beam: [6, .2, [1, .7, .4]] }
  };

  /* ── shaders ─────────────────────────────────────────────────────────── */
  var FOG = [.066, .056, .16];
  /* first light: a low dome of warm air with a bright heart on the horizon; under the horizon it fades faster */
  var DAWN = 'vec3 dawnc(float dn,float e){return vec3(.95,.42,.34)*(.11*g2(dn/.62)*g2(e/.034)+.2*g2(dn/.17)*g2(e/.06))+vec3(1.,.74,.42)*.30*g2(dn/.052)*g2(e/.032)+vec3(1.,.90,.74)*.26*g2(dn/.02)*g2(e/.012);}';
  var HS = 'float hs(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}';
  var G2 = 'float g2(float x){return exp(-x*x);}';
  /* the sky: navy above, haze at the horizon, and first light low behind the town */
  var SKY_VS = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
  var SKY_FS = 'varying vec2 v;uniform vec3 cr,cu,cf,fogc;uniform float asp,tf,T,dawn;' + HS + G2 + DAWN +
    'float ad(float a,float b){return abs(mod(a-b+3.14159265,6.2831853)-3.14159265);}' +
    'void main(){vec3 d=normalize(cf+cr*v.x*tf*asp+cu*v.y*tf);float el=d.y,az=atan(d.z,d.x),dn=ad(az,dawn);' +
    'vec3 c=mix(vec3(.066,.054,.156),vec3(.020,.040,.118),smoothstep(-.02,.42,el));' +
    'c+=vec3(.30,.15,.52)*.26*g2((el-.42)/.3)*(.6+.4*cos(az-dawn));' +
    'c+=dawnc(dn,max(el,0.));' +
    'c+=vec3(.08,.26,.56)*.10*g2((el-.12)/.1);' +
    'c=mix(fogc+dawnc(dn,-el*2.2),c,smoothstep(-.008,.008,el));' +
    'vec2 g=vec2(az*46.,el*64.),id=floor(g);float h=hs(id);' +
    'float st=step(.984,h)*(1.-smoothstep(0.,.16,length(fract(g)-.5-(vec2(hs(id+3.1),hs(id+7.7))-.5)*.6)))*smoothstep(.05,.3,el);' +
    'c+=vec3(.82,.88,1.)*st*(.55+.45*sin(T*.0021+h*40.))*1.3;' +
    'gl_FragColor=vec4(c,1.);}';
  /* the ground: ring streets and avenues as lines of light, the road from the mine brighter than the rest,
     and a little light pooled under the houses and the towers. Past the edge the avenues carry on toward the horizon. */
  var GND_VS = 'attribute vec2 p;uniform mat4 VP;varying vec3 w;void main(){w=vec3(p.x*320.,0.,p.y*320.);gl_Position=VP*vec4(w,1.);}';
  var GND_FS = 'varying vec3 w;uniform vec3 eye,ca,cb,fogc;' +
    'uniform float nw,a0,plaza,rout,road,rip,ripA,fogk,hallA,kp,dawn,life,rh0,rh1,rt0,rt1;uniform float rings[8];' +
    G2 + DAWN + 'float ln(float d,float s){return exp(-d*d/(s*s));}float ad(float a,float b){return abs(mod(a-b+3.14159265,6.2831853)-3.14159265);}' +
    'void main(){float r=length(w.xz),a=atan(w.z,w.x),seg=6.2831853/nw,fr=fract(mod(a-a0,6.2831853)/seg);' +
    /* a line never gets thinner than a pixel; past that it dims instead, so far streets do not shimmer */
    'float dd=length(eye-w),aa=1.3*dd/kp,s1=max(.04,aa),k1=.04/s1,s2=max(.2,aa);' +
    'float da=min(fr,1.-fr)*seg*r,inT=step(plaza,r)*(1.-smoothstep(rout,rout+.6,r)),ext=step(rout,r)*exp(-(r-rout)*.045);' +
    'float av=ln(da,s1)*k1+.2*ln(da,s2),rg=0.;' +
    'for(int k=0;k<8;k++){float d=r-rings[k];rg+=(ln(d,s1)*k1+.2*ln(d,s2))*step(.01,rings[k]);}' +
    'vec3 c=vec3(.017,.027,.078);' +
    'c+=ca*(av*(inT*(.2+.46*life)+ext*.3*life)+rg*(.1+.3*life));' +
    'c+=cb*(ln(r,plaza)*(.5+hallA*.5)+.16*exp(-r*.55));' +
    'c+=cb*.05*life*smoothstep(rh0-.5,rh0+.2,r)*(1.-smoothstep(rh1-.2,rh1+.5,r));' +
    'c+=vec3(.34,.56,1.)*.045*life*smoothstep(rt0-.4,rt0,r)*(1.-smoothstep(rt1,rt1+.5,r));' +
    'float dl=abs(sin(a-a0))*r,onr=step(0.,cos(a-a0))*step(plaza,r)*(1.-smoothstep(road-.2,road+.1,r));' +
    'c+=vec3(1.,.8,.52)*onr*(ln(dl,s1)*k1*1.5+.5*ln(dl,max(.1,aa)))*(.45+.55*life);' +
    'c+=(ca+vec3(.3))*ripA*ln(r-rip,.28);' +
    'vec3 dr=w-eye;float fg=1.-exp(-dd*dd*fogk),dn=ad(atan(dr.z,dr.x),dawn),dp=-dr.y/dd;' +
    'c=mix(c,fogc+dawnc(dn,dp*2.2)*fg,fg);gl_FragColor=vec4(c,1.);}';
  /* the glass: each building rises with its kind, and its windows are counted from the ground up */
  var TWN_VS = 'precision highp float;attribute vec3 p;attribute vec3 n;attribute vec2 uv;attribute vec2 q;attribute vec4 b;' +
    'uniform mat4 VP;uniform float flip;uniform float grow[12];uniform float act[12];uniform float lum[12];uniform vec4 sty[12];uniform vec4 col[12];' +
    'varying vec3 vN,vW,vC;varying vec4 vA,vU,vB,vS;' +
    'void main(){int gi=int(b.y+.5);float s=clamp(grow[gi]*1.7-b.w*.7,0.,1.);s=s*s*(3.-2.*s);float sy=s+sin(s*3.14159265)*.045;' +
    'vec3 w=vec3(p.x,p.y*sy,p.z);vN=n;vW=w;vU=vec4(uv.x,uv.y*sy,q);vB=b;vS=sty[gi];vC=col[gi].rgb;' +
    'vec4 c=VP*vec4(w.x,w.y*flip,w.z,1.);vA=vec4(act[gi],c.w,col[gi].w,lum[gi]);gl_Position=s<.002?vec4(2.,2.,2.,1.):c;}';
  var TWN_FS = 'varying vec3 vN,vW,vC;varying vec4 vA,vU,vB,vS;' +
    'uniform vec3 eye,fogc;uniform float T,rip,ripA,fogk,kp,hallA,mir,spot;' + HS +
    'void main(){vec3 n=normalize(vN),v=normalize(eye-vW);float nv=abs(dot(n,v)),F=.04+.96*pow(1.-nv,5.),vD=vA.y,ac=vA.x,tn=vA.z,gn=vA.w;' +
    'vec3 rf=reflect(-v,n),env=mix(vec3(.035,.04,.11),vec3(.38,.28,.66),clamp(rf.y*.6+.45,0.,1.));' +
    'float rr=length(vW.xz)-rip,wave=exp(-rr*rr*1.6)*ripA,k=vB.z;vec3 c,edge=mix(vec3(.5,.58,.95),vC,.45);' +
    'if(k<.5){vec2 cell=vec2(vS.w,vS.z),gq=vU.xy/cell,id=floor(gq),f=abs(fract(gq)-.5);' +
    'float sd=floor(vB.x),h1=hs(id+sd*.0093+.31),h2=hs(id*1.7+sd*.0171+5.),tk=floor(T*.00012+h2*8.),on=min(1.,vS.x+wave*.6+ac*.4);' +
    'float lit=step(1.-on,hs(id+sd*.0113+tk*.618));' +
    'float px=min(cell.x,cell.y)*kp/vD,so=clamp(1.2/px,.03,.3);' +
    'float win=(1.-smoothstep(.31-so,.31+so,f.x))*(1.-smoothstep(.27-so,.27+so,f.y));' +
    'vec3 cool=vec3(.66,.84,1.),warm=vec3(1.,.70,.36),wc=mix(cool,warm,step(h2,vS.y));wc=mix(wc,vC,max(tn,.3+.5*step(.86,h1)));' +
    /* far away a window is smaller than a pixel, so a whole wall is lit or dark, the way a far house shows one light */
    'float hb=hs(vec2(sd*.0131,sd*.0077+3.)),bl=step(1.-on,hb),gain=(1.+wave*2.5+ac*1.6)*gn,lod=1.-smoothstep(2.5,6.,px),mean=.34*bl,cov=mix(win*lit,mean,lod);' +
    'vec3 glow=mix(wc*(.95+2.9*h2*h2)*win*lit,mix(mix(cool,warm,step(hb,vS.y)),vC,max(tn,.38))*(1.5+2.4*hb*hb)*mean,lod)*gain;' +
    'vec3 body=vec3(.020,.028,.072)+env*F*.5;body*=.6+.4*smoothstep(0.,2.2,vW.y);body+=vC*.08*exp(-vW.y*2.6);' +
    'float ed=min(vU.z,1.-vU.z)*vU.w;body+=edge*(1.-smoothstep(0.,.04,ed))*(.2+F*.5+wave*.8);' +
    'c=body*(1.-cov*.85)+glow;}' +
    'else if(k<1.5){float e=max(abs(vU.z-.5),abs(vU.w-.5))*2.;c=vec3(.014,.02,.052)+env*F*.25+edge*smoothstep(.84,1.,e)*(.15+wave*.6);}' +
    'else if(k<2.5){float fx=abs(fract(vU.x)-.5),y=vU.y,top=.6+sqrt(max(0.,.09-fx*fx));' +
    'float win=(1.-smoothstep(.27,.31,fx))*smoothstep(.08,.12,y)*(1.-smoothstep(top-.03,top+.01,y));' +
    'vec3 body=vec3(.03,.035,.085)+env*F*.6+edge*smoothstep(.42,.5,fx)*.25;' +
    'c=body*(1.-win)+vec3(1.,.88,.7)*(4.2+hallA*5.)*(1.15-y*.5)*win;}' +
    'else if(k<3.5){vec2 pg=vec2(vU.x,vU.y*4.);float rib=smoothstep(.455,.5,abs(fract(pg.x)-.5)),lat=smoothstep(.465,.5,abs(fract(pg.y)-.5))*.55,inner=pow(nv,1.6),pane=.7+.6*hs(floor(pg)+vec2(3.7,9.1));' +
    'c=vec3(.03,.034,.09)+env*F*1.05+vec3(1.,.76,.48)*(inner*.14+exp(-vU.y*2.4)*(.3+.5*inner))*pane*(1.+hallA*1.5)+vec3(.74,.84,1.)*max(rib,lat)*(.2+hallA*.6+wave*.5);}' +
    'else if(k<4.5){c=vec3(1.,.93,.8)*(6.+hallA*7.);}' +
    'else if(k<5.5){float r5=length(vW.xz);c=vec3(.016,.022,.06)+env*F*.2+vC*.08+edge*.06+vC*(.42+hallA)*exp(-max(0.,r5-1.3)*2.8)*step(r5,2.3);}' +
    'else if(k<6.5){c=vC*(1.9+ac*2.6+wave*1.6)*gn;}' +
    'else if(k<7.5){c=vec3(1.,.92,.95)*1.15;}' +
    /* a thin beam above a building, brightest at the roof */
    'else{float up=1.-clamp(vU.y,0.,1.);c=vC*gn*(.12+1.25*up*up);}' +
    /* in the hall's own picture the town beyond the lots stands back in the dark */
    'float fo=1.-exp(-vD*vD*fogk),sp=spot>0.?mix(1.,.13,smoothstep(spot,spot+1.3,length(vW.xz))):1.;' +
    /* the ground is dark glass: it shows the town upside down, more at a low angle and less the higher a light is */
    'if(mir>.5){vec3 ve=normalize(eye-vec3(vW.x,-vW.y,vW.z));gl_FragColor=vec4(c*sp*(.07+.93*pow(1.-abs(ve.y),3.))*exp(-vW.y*1.2)*(1.-fo),1.);}' +
    'else gl_FragColor=vec4(mix(c*sp,fogc,fo),1.);}';
  /* the light that rises from the centre */
  var BM_VS = 'precision highp float;attribute vec2 p;uniform mat4 VP;uniform vec3 base,rt;uniform float hgt,wid;varying vec2 v;' +
    'void main(){float t=p.y*.5+.5;v=vec2(p.x,t);vec3 w=base+rt*(p.x*wid*(1.+t*2.2))+vec3(0.,t*hgt,0.);gl_Position=VP*vec4(w,1.);}';
  var BM_FS = 'varying vec2 v;uniform vec3 cb;uniform float amp;' +
    'void main(){float x=v.x*v.x,fall=(exp(-v.y*3.4)+.14*exp(-v.y*1.1))*(1.-smoothstep(.72,1.,v.y));' +
    'gl_FragColor=vec4((cb*exp(-x*6.)*.55+vec3(1.,.95,.88)*exp(-x*80.)*1.5)*fall*amp,1.);}';
  /* points of light: a transaction going round a ring street (0) or along an avenue (1), and a light sent by hand (2) */
  var PTS_VS = 'precision highp float;attribute vec4 a;attribute vec4 c;uniform mat4 VP;uniform float T,kp,rin,rout;varying vec4 vc;' +
    'void main(){vec3 w;float I=1.;' +
    'if(a.x>1.5){w=a.yzw;}' +
    'else if(a.x<.5){float g=a.w*6.2831853+T*a.z/a.y;w=vec3(cos(g)*a.y,.06,sin(g)*a.y);}' +
    'else{float t=fract(a.w+T*abs(a.z));if(a.z<0.)t=1.-t;float r=mix(rout,rin,t);w=vec3(cos(a.y)*r,.06,sin(a.y)*r);' +
    'I=smoothstep(0.,.08,t)*(1.-smoothstep(.92,1.,t));}' +
    'vec4 cp=VP*vec4(w,1.);gl_Position=cp;gl_PointSize=clamp(c.w*kp/max(cp.w,.1),1.5,72.);vc=vec4(c.rgb,I);}';
  var PTS_FS = 'varying vec4 vc;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;' +
    'float g=exp(-r*5.);gl_FragColor=vec4((vc.rgb*g*3.+vec3(1.-smoothstep(0.,.1,r))*2.2)*vc.a,1.);}';

  function prog(gl, vs, fs, attrs) {
    var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), head = 'precision ' + (hp && hp.precision > 0 ? 'highp' : 'mediump') + ' float;';
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, head + fs));
    attrs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}; p.U = function (n) { return n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n)); }; return p;
  }

  /* ── geometry: fourteen numbers a corner (place, normal, window grid, face, building) ── */
  function quad(o, P, N, UV, Q, B) {
    var I = [0, 1, 2, 0, 2, 3], one = typeof N[0] === 'number';
    for (var k = 0; k < 6; k++) { var i = I[k], p = P[i], nn = one ? N : N[i];
      o.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], UV[i][0], UV[i][1], Q[i][0], Q[i][1], B[0], B[1], B[2], B[3]); }
  }
  /* a glass box; its windows are whole numbers of storeys and columns. b.y lifts it off the ground, b.k makes every face one kind */
  function box(o, b, cw, fh) {
    var c = Math.cos(b.rot), s = Math.sin(b.rot), hw = b.w / 2, hd = b.d / 2, y0 = b.y || 0, y1 = y0 + b.h, kw = b.k || 0, kr = b.k || 1;
    function P(x, y, z) { return [b.x + x * c - z * s, y, b.z + x * s + z * c]; }
    function N(x, z) { return [x * c - z * s, 0, x * s + z * c]; }
    function wall(p0, p1, wd, nn, sd) {
      var U = Math.max(1, Math.round(wd / cw)) * cw, V = Math.max(1, Math.round(b.h / fh)) * fh;
      quad(o, [P(p0[0], y0, p0[1]), P(p1[0], y0, p1[1]), P(p1[0], y1, p1[1]), P(p0[0], y1, p0[1])], nn,
        [[0, 0], [U, 0], [U, V], [0, V]], [[0, wd], [1, wd], [1, wd], [0, wd]], [b.seed + sd + .5, b.g, kw, b.stag]);
    }
    wall([-hw, hd], [hw, hd], b.w, N(0, 1), 0); wall([hw, -hd], [-hw, -hd], b.w, N(0, -1), 1);
    wall([hw, hd], [hw, -hd], b.d, N(1, 0), 2); wall([-hw, -hd], [-hw, hd], b.d, N(-1, 0), 3);
    quad(o, [P(-hw, y1, hd), P(hw, y1, hd), P(hw, y1, -hd), P(-hw, y1, -hd)], [0, 1, 0],
      [[0, 0], [b.w, 0], [b.w, b.d], [0, b.d]], [[0, 0], [1, 0], [1, 1], [0, 1]], [b.seed + .5, b.g, kr, b.stag]);
  }
  /* a surface of revolution about (ox, oz): prof is [radius, height, kind, v], read from the outside in and up */
  function lathe(o, prof, segs, g, ncol, ox, oz, stag) {
    ox = ox || 0; oz = oz || 0; stag = stag || 0;
    for (var k = 0; k < prof.length - 1; k++) {
      var A = prof[k], B = prof[k + 1], dr = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dr, dy) || 1, nr = dy / L, ny = -dr / L;
      for (var i = 0; i < segs; i++) {
        var f0 = i / segs, f1 = (i + 1) / segs, c0 = Math.cos(f0 * TAU), s0 = Math.sin(f0 * TAU), c1 = Math.cos(f1 * TAU), s1 = Math.sin(f1 * TAU);
        var n0 = [nr * c0, ny, nr * s0], n1 = [nr * c1, ny, nr * s1];
        quad(o, [[ox + A[0] * c0, A[1], oz + A[0] * s0], [ox + A[0] * c1, A[1], oz + A[0] * s1], [ox + B[0] * c1, B[1], oz + B[0] * s1], [ox + B[0] * c0, B[1], oz + B[0] * s0]], [n0, n1, n1, n0],
          [[f0 * ncol, A[3]], [f1 * ncol, A[3]], [f1 * ncol, B[3]], [f0 * ncol, B[3]]], [[f0, A[3]], [f1, A[3]], [f1, B[3]], [f0, B[3]]], [.5, g, A[2], stag]);
      }
    }
  }
  /* a thin rail of light around the centre, at one height */
  function rail(o, r, y, t, kind, g, stag) {
    lathe(o, [[r + t, y, kind, 0], [r + t, y + t * 2, kind, 0], [r - t, y + t * 2, kind, 0], [r - t, y, kind, 0], [r + t, y, kind, 0]], 120, g, 1, 0, 0, stag);
  }

  /* ── the plan, worked out from the two counts alone, so the picture and the plan drawn on the page are the same town ──
     From the middle outward: the hall on its square, the lots, the towers, the houses, and the mine past the edge.
     A ring is cut into eight blocks by the avenues; each block of a ring holds a whole number of buildings. */
  function cap(r, pitch) { return Math.max(0, Math.floor((SEG * r - GAP) / pitch)); }
  function spread(count, radii, pitch) {
    var total = 0, acc = 0, placed = 0, out = [], last = radii.length * SPOKES - 1, at = 0;
    radii.forEach(function (r) { total += cap(r, pitch) * SPOKES; });
    var f = total ? Math.min(1, count / total) : 0;
    radii.forEach(function (r) {
      var each = cap(r, pitch), row = [];
      for (var j = 0; j < SPOKES; j++, at++) {
        acc += each * f;
        var nn = Math.max(0, Math.min(each, (at === last ? count : Math.round(acc)) - placed));
        placed += nn; row.push(nn);
      }
      out.push({ r: r, n: row });
    });
    return out;
  }
  DT.layout = function (N, M) {
    /* until the counts are known the streets are laid out for a town of about the usual size, with nothing built on them */
    var n = N == null ? 1750 : N, m = M == null ? 350 : M, tr = [], hr = [], have = 0, t = 4.12, k = 0;
    do { tr.push(t); have += cap(t, T_PITCH) * SPOKES; t += T_STEP; } while (have < m && tr.length < 16);
    var tEdge = tr[tr.length - 1], h0 = tEdge + .66;
    function hR(i) { return h0 + i * .29 + Math.floor(i / 3) * .3; }
    have = 0;
    do { hr.push(hR(k)); have += cap(hR(k), H_PITCH) * SPOKES; k++; } while (have < n && k < 60);
    var hEdge = hr[hr.length - 1], rOut = hEdge + .5, streets = [SQUARE, 3.72, (tEdge + h0) / 2];
    for (k = 2; k < hr.length - 1; k += 3) streets.push((hr[k] + hr[k + 1]) / 2);
    if (streets.length > 7) streets.length = 7;
    streets.push(rOut);
    return { towers: spread(M || 0, tr, T_PITCH), houses: spread(N || 0, hr, H_PITCH), streets: streets, square: SQUARE, lots: LOT_R, rail: tEdge,
      rT0: tr[0] - .2, rT1: tEdge + .2, rH0: h0 - .2, rH1: hEdge + .2, rOut: rOut, rMine: rOut + 1, spokes: SPOKES, a0: A0, gap: GAP };
  };

  DT.mount = function (cv, o) {
    o = o || {};
    if (!window.DavaLight) return null;
    var gl = DavaLight.context(cv, false); if (!gl) return null;
    var name = o.scene || 'town', S = DT.SCENES[name], reduce = !!o.reduce, seg = SEG;
    var Lt, pSky, pGnd, pTwn, pBeam, pPts, quadB, vbo, lotB, ptsB, sprB;
    try {
      Lt = DavaLight.attach(gl, { depth: true, bloom: .62, grain: .028, vignette: .26, fringe: .0012 });
      pSky = prog(gl, SKY_VS, SKY_FS, ['p']); pGnd = prog(gl, GND_VS, GND_FS, ['p']);
      pTwn = prog(gl, TWN_VS, TWN_FS, ['p', 'n', 'uv', 'q', 'b']);
      pBeam = prog(gl, BM_VS, BM_FS, ['p']); pPts = prog(gl, PTS_VS, PTS_FS, ['a', 'c']);
    } catch (e) { if (window.console) console.warn('DashTown: this device cannot draw the town', e); return null; }
    quadB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    vbo = gl.createBuffer(); lotB = gl.createBuffer(); ptsB = gl.createBuffer(); sprB = gl.createBuffer();

    /* ── what each kind of building looks like: share of windows lit, share of those warm, storey height, window width;
       then its colour and how strongly that tints the windows ── */
    var sty = new Float32Array(48), cols = new Float32Array(48), lum = new Float32Array(12);
    function style(g, s, c, tint, l) { sty.set(s, g * 4); cols.set([c[0], c[1], c[2], tint], g * 4); lum[g] = l == null ? 1 : l; }
    var LOT = [[[.5, .12, LOT_FH, LOT_CW], C.pearl, .5, 1], [[.97, 1, LOT_FH, LOT_CW], C.amber, .8, 1.15], [[.08, 0, LOT_FH, LOT_CW], C.rose, .95, 1.1], [[.5, 0, LOT_FH, LOT_CW], C.lilac, .85, 1]];
    LOT.forEach(function (l, i) { style(i, l[0], l[1], l[2], l[3]); });                       /* 0 a lot with no choice on it · 1 yes · 2 no · 3 abstain */
    style(4, [.62, .86, HOUSE / 2, .13], C.glow, .3, .9);                                   /* the houses */
    style(5, [.46, .2, HOUSE / 2, .15], C.ice, .45, .82);                                   /* the towers */
    style(6, [.8, 1, .2, .2], C.amber, .6);                                             /* the mine */
    style(7, [1, 0, .5, .5], C.rail, 1, .62);                                                /* the rail along the outermost towers' roofs */
    style(8, LOT[0][0], LOT[0][1], LOT[0][2], 1.3);                                          /* the lot being pointed at */
    style(9, [1, 1, .62, .55], C.glow, .3);                                             /* the hall */
    style(10, [1, .3, HOUSE / 2, .13], C.pearl, .7, 2.6);                                /* the visitor's own houses: every window lit */
    style(11, [1, .1, HOUSE / 2, .15], C.pearl, .7, 2.1);                                /* and their own towers */

    /* ── the plan ── */
    var D = { regular: null, evo: null, mn: 0, tw: 0 }, lots = [], lotIx = {}, focus = null;
    function own(i, total, mine) { return mine > 0 && total > 0 && Math.floor(i * Math.min(mine, total) / total) !== Math.floor((i + 1) * Math.min(mine, total) / total); }
    var PLAZA = S.home ? 1.4 : SQUARE, rOut = 10.4, rMine = 11.4, rH0 = 6.2, rH1 = 10.1, rT0 = 3.9, rT1 = 5.9, hallTop = 1;
    var ringsU = new Float32Array(8), streets = [], nVerts = 0, nLot = 0, nPts = 0, SPR = new Float32Array(8 * 96);
    /* each block's buildings stand evenly along its ring, and the avenues stay open */
    function place(rings, mk) {
      rings.forEach(function (g) {
        var L = seg * g.r - GAP;
        g.n.forEach(function (nn, j) { var mid = A0 + (j + .5) * seg; for (var i = 0; i < nn; i++) mk(mid + (-L / 2 + (i + .5) * L / nn) / g.r, g.r); });
      });
    }
    function build() {
      var R = rng(20261209), v = [], i, k;
      if (S.home) {
        /* the lot with nothing built on it: one small lit house, and the lines of streets that are not there yet */
        var e = .86, rg = 1.5, hx = .86, hz = .7, Q = [[0, 0], [1, 0], [1, 1], [0, 1]];
        style(9, [1, 1, .86, .5], C.glow, .3); box(v, { x: 0, z: 0, rot: 0, w: 1.5, d: 1.16, h: e, g: 9, seed: 148, stag: 0 }, .5, .86);
        quad(v, [[-hx, e, hz], [hx, e, hz], [hx, rg, 0], [-hx, rg, 0]], norm([0, hz, rg - e]), Q, Q, [.2, 9, 1, 0]);
        quad(v, [[hx, e, -hz], [-hx, e, -hz], [-hx, rg, 0], [hx, rg, 0]], norm([0, hz, e - rg]), Q, Q, [.4, 9, 1, 0]);
        quad(v, [[.75, e, .58], [.75, e, -.58], [.75, rg - .1, 0], [.75, rg - .1, 0]], [1, 0, 0], Q, Q, [.6, 9, 5, 0]);
        quad(v, [[-.75, e, -.58], [-.75, e, .58], [-.75, rg - .1, 0], [-.75, rg - .1, 0]], [-1, 0, 0], Q, Q, [.8, 9, 5, 0]);
        hallTop = rg; rOut = 7.6; rMine = 0; streets = [1.6, 3.2, 4.8, 6.4, 7.6];
      } else {
        var Lo = DT.layout(D.regular, D.evo), ti = 0, hi = 0;
        rH0 = Lo.rH0; rH1 = Lo.rH1; rT0 = Lo.rT0; rT1 = Lo.rT1; rOut = Lo.rOut; rMine = Lo.rMine; streets = Lo.streets;
        /* the towers stand round the lots: four houses tall, every one of them */
        place(Lo.towers, function (ang, r) {
          var x = Math.cos(ang) * r, z = Math.sin(ang) * r, sd = Math.floor(R() * 1000) * 4, st = R() * .34, me = own(ti++, D.evo, D.tw);
          box(v, { x: x, z: z, rot: ang - HALF, w: .15, d: .15, h: TOWER, g: me ? 11 : 5, seed: sd, stag: st }, .15, HOUSE / 2);
          if (me) { box(v, { x: x, z: z, rot: ang - HALF, w: .075, d: .075, h: .036, y: TOWER, g: 11, seed: 0, stag: st, k: 6 }, 1, 1);
            box(v, { x: x, z: z, rot: ang - HALF, w: .016, d: .016, h: .5, y: TOWER + .036, g: 11, seed: 0, stag: st, k: 8 }, 1, 1); }
        });
        /* the houses spread out from the towers to the edge of town, and rise ring by ring */
        place(Lo.houses, function (ang, r) {
          var x = Math.cos(ang) * r, z = Math.sin(ang) * r, sd = Math.floor(R() * 1000) * 4, st = Math.min(1, .2 + (r - rH0) / (rOut - rH0) * .66 + R() * .14), me = own(hi++, D.regular, D.mn);
          box(v, { x: x, z: z, rot: ang - HALF, w: .13, d: .14, h: HOUSE, g: me ? 10 : 4, seed: sd, stag: st }, .13, HOUSE / 2);
          /* a light on the roof and a thin beam above it mark a house as the visitor's own, the way the hall's beam marks the vote */
          if (me) { box(v, { x: x, z: z, rot: ang - HALF, w: .065, d: .07, h: .032, y: HOUSE, g: 10, seed: 0, stag: st, k: 6 }, 1, 1);
            box(v, { x: x, z: z, rot: ang - HALF, w: .016, d: .016, h: .62, y: HOUSE + .032, g: 10, seed: 0, stag: st, k: 8 }, 1, 1); }
        });
        /* the high rail runs along the roofs of the outermost towers */
        if (D.evo) rail(v, Lo.rail, TOWER + .03, .009, 6, 7, 1);
        /* the Townhall */
        var p = [[2, 0, 5, 0], [2, .1, 5, 0], [1.3, .1, 2, 0], [1.3, 1.15, 5, 1], [1.42, 1.15, 5, 0], [1.42, 1.27, 5, 0], [1.22, 1.27, 3, 0]];
        for (i = 1; i <= 10; i++) { var ph = i / 10 * 1.43; p.push([1.22 * Math.cos(ph), 1.27 + 1.3 * Math.sin(ph), 3, i / 10]); }
        var top = p[p.length - 1]; top[2] = 4; p.push([top[0], top[1] + .3, 4, 1], [0, top[1] + .3, 4, 1]);
        lathe(v, p, 48, 9, 24); hallTop = top[1] + .3;
        /* the mine: a low drum with a lit heart, and pylons round it */
        lathe(v, [[.62, 0, 5, 0], [.62, .14, 5, 0], [.5, .14, 5, 0], [.5, .28, 5, 0], [.2, .28, 6, 0], [.2, .6, 6, 0], [0, .6, 6, 0]], 24, 6, 12, 0, rMine);
        for (i = 0; i < 5; i++) { var pa = i / 5 * TAU + .31;
          box(v, { x: Math.cos(pa) * .84, z: rMine + Math.sin(pa) * .84, rot: pa, w: .13, d: .13, h: .42 + (i % 2) * .2, g: 6, seed: 40 + i * 4, stag: 0, k: 5 }, .2, .2); }
      }
      ringsU.fill(0); streets.slice(0, 8).forEach(function (r, i) { ringsU[i] = r; });
      nVerts = v.length / 14; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    }
    /* the lots are rebuilt whenever one of them changes height, which is rarely and cheap */
    function lotH(lead) { return lead > 0 ? Math.max(.1, Math.min(2.15, lead) * LINE_Y) : .1; }
    function lotsBuild() {
      var v = [], N = lots.length;
      if (N) {
        var w = Math.max(.14, Math.min(.44, TAU * LOT_R / N * .68));
        lots.forEach(function (L, i) {
          var th = A0 + (i + .5) / N * TAU, g = L.hash === focus ? 8 : L.state; L.x = Math.cos(th) * LOT_R; L.z = Math.sin(th) * LOT_R;
          box(v, { x: L.x, z: L.z, rot: th - HALF, w: w, d: .5, h: L.cur, g: g, seed: L.seed, stag: 0 }, LOT_CW, LOT_FH);
          /* a lamp on the roof: this one would be paid if the vote closed now */
          if (L.lamp > .02) box(v, { x: L.x, z: L.z, rot: th - HALF, w: w * .56, d: .28, h: .055 * L.lamp, y: L.cur, g: g === 8 ? 8 : (L.state || 1), seed: 0, stag: 0, k: 6 }, 1, 1);
        });
        rail(v, LOT_R + .36, LINE_Y, .009, 7, 0, 0);                                   /* the lead a proposal needs to pass */
      }
      nLot = v.length / 14; gl.bindBuffer(gl.ARRAY_BUFFER, lotB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
    }
    /* one light on the streets for each transaction in the newest block */
    function traffic(n) {
      var R = rng(n * 7919 + 13), pt = [], P2 = [C.ice, C.dash, C.ice, C.amber, C.pearl], sum = 0, i;
      n = Math.max(0, Math.min(260, n | 0)); streets.forEach(function (r) { sum += r; });
      for (i = 0; i < n; i++) {
        var cc = P2[Math.floor(R() * P2.length)], u = R();
        if (u < .72) { var pick = R() * sum, k = 0; while (k < streets.length - 1 && (pick -= streets[k]) > 0) k++;
          pt.push(0, streets[k], (R() < .5 ? -1 : 1) * (.0005 + R() * .0006), R(), cc[0], cc[1], cc[2], .1 + R() * .06); }
        else pt.push(1, A0 + Math.floor(R() * SPOKES) * seg, (R() < .65 ? 1 : -1) * (.00005 + R() * .00005), R(), cc[0], cc[1], cc[2], .1 + R() * .06);
      }
      nPts = pt.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, ptsB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pt), gl.STATIC_DRAW);
    }

    /* ── state ── */
    var T = 0, growT = new Float32Array(12), growC = new Float32Array(12), act = new Float32Array(12);
    /* where the plan stands in the picture: its centre as a share of the width, and the share of the width its radius covers */
    var life = 0, lifeT = 0, hallA = 0, rip = 0, ripA = 0, ripA0 = 0, sparks = [], F = o.frame || { cx: .5, half: .46 }, offX = 0, txs = 0, landT = 0;
    var W = 1, H = 1, kp = 1, VP, eye, cr, cu, cf, camD = 0, mx = 0, my = 0, tx = 0, ty = 0, dawn = -1.35;
    var camT = S.cam.tall ? Object.assign({}, S.cam, S.cam.tall) : S.cam;
    [0, 1, 2, 3, 6, 8, 9].forEach(function (g) { growT[g] = growC[g] = 1; });
    build(); lotsBuild(); traffic(0);

    function size() { var d = Math.min(1.5, window.devicePixelRatio || 1); W = cv.clientWidth || 1; H = cv.clientHeight || 1;
      var w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      kp = h / (2 * Math.tan(S.cam.fov / 2)); }                       /* device pixels a unit covers, one unit away */
    function camera(dt) {
      var asp = W / H, c = asp < 1 ? camT : S.cam, th = Math.tan(c.fov / 2);
      var el = c.el + (reduce ? 0 : .02 * Math.sin(T * .00008)) - my * .03;
      var yaw = (reduce ? 0 : .16 * Math.sin(T * .00006)) + mx * .1;
      var want = Math.max(c.dist || 0, ((S.fit || rOut) + .6) / (asp * th * 2 * F.half));   /* far enough back for the plan to cover its share of the width */
      camD = (camD && dt && !reduce) ? camD + (want - camD) * Math.min(1, dt / 700) : want;
      offX = (2 * F.cx - 1) * camD * th * asp;                                              /* and far enough to one side to stand where the page wants it */
      var hz = camD * Math.cos(el), ey = camD * Math.sin(el);
      /* where the camera looks: at a set height, or wherever puts the horizon at a set place in the frame */
      var aim = c.horizon == null ? c.aim : ey - hz * (1 - 2 * c.horizon) * th;
      var cx = -offX * Math.cos(yaw), cz = offX * Math.sin(yaw);
      eye = [cx + hz * Math.sin(yaw), ey, cz + hz * Math.cos(yaw)];
      dawn = Math.atan2(-camD * Math.cos(c.el), offX);              /* first light stands behind the centre */
      var V = look(eye, [cx, aim, cz], [0, 1, 0]); VP = mul(persp(c.fov, asp, 2, 220), V);
      cr = [V[0], V[4], V[8]]; cu = [V[1], V[5], V[9]]; cf = [-V[2], -V[6], -V[10]];
    }
    function project(p) {
      var x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13],
        w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
      return { x: (x / w * .5 + .5) * W, y: (1 - (y / w * .5 + .5)) * H, w: w };
    }

    /* ── what happens ── */
    function ripple(a) { rip = 0; ripA0 = ripA = a == null ? 1 : a; if (reduce) { rip = rOut * .5; draw(); } }
    function spark(a, b, col, dur, lift, then) {
      if (reduce) { then(); return; }
      sparks.push({ a: a, b: b, t: 0, dur: dur, lift: lift, col: col, then: then });
    }
    function step(dt) {
      T += dt;
      for (var i = 0; i < 12; i++) {
        var d = growT[i] - growC[i]; if (d) growC[i] += Math.sign(d) * Math.min(Math.abs(d), dt / 2600);
        if (!(i === 8 && focus)) act[i] *= Math.exp(-dt / 900);
      }
      if (focus) act[8] = 1;
      life += (lifeT - life) * Math.min(1, dt / 900);
      hallA *= Math.exp(-dt / 1100);
      if (ripA0 > 0) { rip += dt * .0052; var u = rip / (rOut + 2.5); if (u >= 1) ripA0 = ripA = 0; else ripA = ripA0 * (1 - u * u); }
      sparks = sparks.filter(function (s) { s.t += dt / s.dur; if (s.t >= 1) { s.then(); return false; } return true; });
      var moved = false, k = Math.min(1, dt / 320);
      lots.forEach(function (L) {
        var dh = L.h - L.cur, dl = (L.paid ? 1 : 0) - L.lamp;
        if (Math.abs(dh) > .003) { L.cur += dh * k; moved = true; } else if (dh) { L.cur = L.h; moved = true; }
        if (Math.abs(dl) > .01) { L.lamp += dl * k; moved = true; } else if (dl) { L.lamp = L.paid ? 1 : 0; moved = true; }
      });
      if (moved) lotsBuild();
    }

    /* everything at rest in its final place, in one frame */
    function land() {
      for (var i = 0; i < 12; i++) growC[i] = growT[i];
      life = lifeT; lots.forEach(function (L) { L.cur = L.h; L.lamp = L.paid ? 1 : 0; });
      sparks.forEach(function (s) { s.then(); }); sparks = [];
      lotsBuild(); draw();
    }

    /* ── one frame ── */
    function va(loc, sz, stride, off) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, stride, off); }
    function glass(buf, count) { if (!count) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      va(0, 3, 56, 0); va(1, 3, 56, 12); va(2, 2, 56, 24); va(3, 2, 56, 32); va(4, 4, 56, 40); gl.drawArrays(gl.TRIANGLES, 0, count); }
    function draw(dt) {
      camera(dt);
      var i, fogk = .16 / (camD * camD);
      Lt.begin();
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadB); va(0, 2, 0, 0);
      gl.useProgram(pSky);
      gl.uniform3fv(pSky.U('cr'), cr); gl.uniform3fv(pSky.U('cu'), cu); gl.uniform3fv(pSky.U('cf'), cf);
      gl.uniform1f(pSky.U('asp'), W / H); gl.uniform1f(pSky.U('tf'), Math.tan(S.cam.fov / 2)); gl.uniform1f(pSky.U('T'), T);
      gl.uniform3fv(pSky.U('fogc'), FOG); gl.uniform1f(pSky.U('dawn'), dawn);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.useProgram(pGnd);
      gl.uniformMatrix4fv(pGnd.U('VP'), false, VP); gl.uniform3fv(pGnd.U('eye'), eye); gl.uniform3fv(pGnd.U('ca'), C.street); gl.uniform3fv(pGnd.U('cb'), C.glow);
      gl.uniform3fv(pGnd.U('fogc'), FOG); gl.uniform1f(pGnd.U('nw'), SPOKES); gl.uniform1f(pGnd.U('a0'), A0);
      gl.uniform1f(pGnd.U('plaza'), PLAZA); gl.uniform1f(pGnd.U('rout'), rOut); gl.uniform1f(pGnd.U('road'), rMine);
      gl.uniform1f(pGnd.U('rip'), rip); gl.uniform1f(pGnd.U('ripA'), ripA); gl.uniform1f(pGnd.U('kp'), kp); gl.uniform1f(pGnd.U('dawn'), dawn); gl.uniform1f(pGnd.U('fogk'), fogk);
      gl.uniform1f(pGnd.U('hallA'), hallA); gl.uniform1f(pGnd.U('life'), life);
      gl.uniform1f(pGnd.U('rh0'), rH0); gl.uniform1f(pGnd.U('rh1'), rH1); gl.uniform1f(pGnd.U('rt0'), rT0); gl.uniform1f(pGnd.U('rt1'), rT1);
      gl.uniform1fv(pGnd.U('rings'), ringsU);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(pTwn);
      gl.uniformMatrix4fv(pTwn.U('VP'), false, VP); gl.uniform3fv(pTwn.U('eye'), eye); gl.uniform3fv(pTwn.U('fogc'), FOG);
      gl.uniform1f(pTwn.U('T'), T); gl.uniform1f(pTwn.U('rip'), rip); gl.uniform1f(pTwn.U('ripA'), ripA); gl.uniform1f(pTwn.U('fogk'), fogk);
      gl.uniform1f(pTwn.U('kp'), kp); gl.uniform1f(pTwn.U('hallA'), hallA);
      gl.uniform1fv(pTwn.U('grow'), growC); gl.uniform1fv(pTwn.U('act'), act); gl.uniform1fv(pTwn.U('lum'), lum); gl.uniform4fv(pTwn.U('sty'), sty); gl.uniform4fv(pTwn.U('col'), cols);
      gl.uniform1f(pTwn.U('spot'), S.spot || 0);
      /* first the town as the ground shows it, added to the ground as light; then the town itself, which covers what stands in front */
      gl.uniform1f(pTwn.U('flip'), -1); gl.uniform1f(pTwn.U('mir'), 1);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      glass(vbo, nVerts); glass(lotB, nLot);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      gl.uniform1f(pTwn.U('flip'), 1); gl.uniform1f(pTwn.U('mir'), 0);
      glass(vbo, nVerts); glass(lotB, nLot);
      for (i = 1; i < 5; i++) gl.disableVertexAttribArray(i);
      /* light is added on top: glass in front of it hides it, and it never hides anything itself */
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(pBeam); gl.bindBuffer(gl.ARRAY_BUFFER, quadB); va(0, 2, 0, 0);
      gl.uniformMatrix4fv(pBeam.U('VP'), false, VP); gl.uniform3fv(pBeam.U('base'), [0, hallTop, 0]); gl.uniform3fv(pBeam.U('rt'), cr);
      gl.uniform1f(pBeam.U('hgt'), S.beam[0]); gl.uniform1f(pBeam.U('wid'), S.beam[1]); gl.uniform3fv(pBeam.U('cb'), S.beam[2]);
      gl.uniform1f(pBeam.U('amp'), (.62 + (reduce ? 0 : .1 * Math.sin(T * .0009)) + hallA * 1.2) * (S.home ? .3 : 1));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(pPts);
      gl.uniformMatrix4fv(pPts.U('VP'), false, VP); gl.uniform1f(pPts.U('T'), T); gl.uniform1f(pPts.U('kp'), kp);
      gl.uniform1f(pPts.U('rin'), PLAZA); gl.uniform1f(pPts.U('rout'), rOut);
      if (nPts) { gl.bindBuffer(gl.ARRAY_BUFFER, ptsB); va(0, 4, 32, 0); va(1, 4, 32, 16); gl.drawArrays(gl.POINTS, 0, nPts); }
      var ns = 0;
      sparks.forEach(function (s) {
        for (var j = 0; j < 7 && ns < 96; j++) {
          var t = s.t - j * .035; if (t < 0) break;
          var e = t * t * (3 - 2 * t), b = ns * 8, fade = 1 - j * .13;
          SPR[b] = 2; SPR[b + 1] = s.a[0] + (s.b[0] - s.a[0]) * e; SPR[b + 2] = s.a[1] + (s.b[1] - s.a[1]) * e + Math.sin(Math.PI * e) * s.lift;
          SPR[b + 3] = s.a[2] + (s.b[2] - s.a[2]) * e;
          SPR[b + 4] = s.col[0] * fade; SPR[b + 5] = s.col[1] * fade; SPR[b + 6] = s.col[2] * fade; SPR[b + 7] = (j ? .15 : .24) * fade; ns++;
        }
      });
      if (ns) { gl.bindBuffer(gl.ARRAY_BUFFER, sprB); gl.bufferData(gl.ARRAY_BUFFER, SPR.subarray(0, ns * 8), gl.DYNAMIC_DRAW); va(0, 4, 32, 0); va(1, 4, 32, 16); gl.drawArrays(gl.POINTS, 0, ns); }
      gl.disableVertexAttribArray(1);
      gl.depthMask(true);
      Lt.end(T);
      if (o.onFrame) o.onFrame();
    }

    size(); addEventListener('resize', function () { size(); draw(); });
    cv.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width * 2 - 1; ty = (e.clientY - r.top) / r.height * 2 - 1; });
    cv.addEventListener('pointerleave', function () { tx = ty = 0; });
    if (reduce) { hallA = .5; rip = rOut * .5; ripA = .7; }
    draw();   /* the first frame is painted here, so the town is on the page before any animation frame arrives */
    var loop = null;
    function frame(t, dt) { if (DT.held) return; mx += (tx - mx) * .04; my += (ty - my) * .04; dt = Math.min(dt, 48); step(dt); draw(dt); }
    if (!reduce) loop = (window.DavaDark && DavaDark.loop) ? DavaDark.loop(cv, frame) : null;

    var api = {
      /* the round as the chain has it: { regular, evo, mine: { mn, evo }, lots: [{ hash, lead, pick, paid }] }.
         lead is a proposal's lead as a share of the lead it needs; pick is 0 none, 1 yes, 2 no, 3 abstain;
         mine is how many houses and towers are the visitor's own. */
      round: function (d) {
        var mn = d.mine ? d.mine.mn | 0 : 0, tw = d.mine ? d.mine.evo | 0 : 0;
        var count = d.regular !== D.regular || d.evo !== D.evo || mn !== D.mn || tw !== D.tw, old = lotIx;
        D.regular = d.regular; D.evo = d.evo; D.mn = mn; D.tw = tw; lotIx = {};
        lots = (d.lots || []).slice().sort(function (a, b) { return a.hash < b.hash ? -1 : 1; }).map(function (x) {
          var was = old[x.hash], h = lotH(x.lead), L = { hash: x.hash, seed: DT.hash(x.hash) % 1000 * 4, h: h, state: x.pick | 0, paid: !!x.paid,
            cur: reduce ? h : (was ? was.cur : .05), lamp: reduce ? (x.paid ? 1 : 0) : (was ? was.lamp : 0), x: 0, z: 0 };
          lotIx[x.hash] = L; return L;
        });
        if (focus && !lotIx[focus]) focus = null;
        if (count) { build(); traffic(txs); var on = D.regular ? 1 : 0; growT[4] = growT[10] = on; growT[5] = growT[7] = growT[11] = D.evo ? 1 : 0; lifeT = on;
          growC[10] = growC[4]; growC[11] = growC[5];
          if (reduce) { growC[4] = growC[10] = growT[4]; growC[5] = growC[7] = growC[11] = growT[5]; life = lifeT; } }
        lotsBuild(); if (reduce) draw();
        /* the town never waits on a frame: where none has been drawn for three seconds (a tab in the background, a page being printed),
           everything stands where it belongs. While the film holds the town it waits, so the town builds itself once the film ends. */
        clearTimeout(landT);
        (function wait() { var seen = T; landT = setTimeout(function () { if (DT.held) wait(); else if (T === seen) land(); }, 3000); })();
      },
      /* a block was found. Its transactions take to the streets; with play, the mine lights and the block runs the road to the hall,
         where the whole town answers. */
      block: function (n, play) {
        txs = n | 0; traffic(txs);
        if (play && rMine) { act[6] = 1;
          spark([0, .16, rMine - .7], [0, .16, PLAZA - .1], C.amber, 2400, 0, function () { hallA = 1; ripple(1); }); }
        if (reduce) draw();
      },
      focus: function (hash) {
        hash = hash && lotIx[hash] ? hash : null; if (hash === focus) return; focus = hash;
        if (hash) { var l = LOT[lotIx[hash].state]; style(8, l[0], l[1], l[2], 1.3); act[8] = 1; }
        lotsBuild(); if (reduce) draw();
      },
      /* where a lot's roof is on the canvas, in CSS pixels */
      at: function (hash) { var L = lotIx[hash]; return L && VP ? project([L.x, L.cur + .2, L.z]) : null; },
      pick: function (x, y) { var best = null, bd = 46; lots.forEach(function (L) { var q = project([L.x, L.cur * .6, L.z]), d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = L.hash; } }); return best; },
      frame: function (f) { F = f; camD = 0; draw(); },
      ripple: ripple,
      /* advance by hand: tests, still pictures, panes that hold their frames */
      tick: function (ms, k) { for (var w = 0; w < (k || 1); w++) step(ms); draw(); },
      shot: function () { draw(); return cv; },
      stop: function () { if (loop) loop.stop(); },
      get counts() { return { regular: D.regular, evo: D.evo, lots: lots.length, boxes: Math.round(nVerts / 30), lights: nPts }; }
    };
    DT.instances.push(api);
    return api;
  };
})();
