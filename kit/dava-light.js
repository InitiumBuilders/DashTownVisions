/* ═══════════════════════════════════════════════════════════════════════════
   DAVA-LIGHT: one camera for every engine.

   Light that is drawn looks drawn. Light that is exposed looks real. An engine
   renders its scene into a high-dynamic-range buffer, where a spike may be
   thirty times brighter than white; this module then does what a lens and a
   sensor do: the light spills (bloom, a chain of blurs at falling sizes), the
   brightest cores roll softly to white instead of clipping (a filmic shoulder),
   the frame keeps a breath of chromatic fringe at its edges and a fine grain.
   The darks and mids pass through untouched, so the kit's colours stay true.

   var L = DavaLight.attach(gl, { transparent, depth, bloom, exposure, grain, vignette, fringe })
   L.begin()      bind the scene buffer (cleared); draw with additive light
   L.end(timeMs)  expose it to the screen
   L.hdr          true when the buffer holds light brighter than white
   Works on WebGL1 and WebGL2. Without float buffers it still runs, clipped.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var DL = window.DavaLight = {};

  var VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  /* dual-filter blur (Bjørge): cheap, wide and stable, the shape of a real lens's spill */
  var FS_DOWN = 'precision highp float;varying vec2 uv;uniform sampler2D t;uniform vec2 h;' +
    'void main(){vec3 c=texture2D(t,uv).rgb*4.+texture2D(t,uv-h).rgb+texture2D(t,uv+h).rgb' +
    '+texture2D(t,uv+vec2(h.x,-h.y)).rgb+texture2D(t,uv-vec2(h.x,-h.y)).rgb;gl_FragColor=vec4(c*.125,1.);}';
  var FS_UP = 'precision highp float;varying vec2 uv;uniform sampler2D t;uniform vec2 h;' +
    'void main(){vec3 c=texture2D(t,uv+vec2(-h.x*2.,0.)).rgb+texture2D(t,uv+vec2(h.x*2.,0.)).rgb' +
    '+texture2D(t,uv+vec2(0.,-h.y*2.)).rgb+texture2D(t,uv+vec2(0.,h.y*2.)).rgb' +
    '+(texture2D(t,uv+vec2(-h.x,h.y)).rgb+texture2D(t,uv+h).rgb+texture2D(t,uv+vec2(h.x,-h.y)).rgb+texture2D(t,uv-h).rgb)*2.;' +
    'gl_FragColor=vec4(c/12.,1.);}';
  /* exposure: bloom in, a shoulder above .62 (below it the colour is the kit's own),
     a fringe that grows toward the edges, grain weighted to the mids, a dither */
  var FS_OUT = 'precision highp float;varying vec2 uv;uniform sampler2D s,b;uniform vec2 res;' +
    'uniform float bk,ex,gr,vg,fr,tm,tr;' +
    'float hs(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}' +
    'vec3 sh(vec3 x){const float k=.62;vec3 y=k+(1.-k)*(1.-exp(-(x-k)/(1.-k)));return mix(x,y,step(k,x));}' +
    'void main(){vec2 d=uv-.5;float r2=dot(d,d);vec3 c;' +
    'if(fr>0.){vec2 o=d*fr*r2*4.;c=vec3(texture2D(s,uv-o).r,texture2D(s,uv).g,texture2D(s,uv+o).b);}else c=texture2D(s,uv).rgb;' +
    'c+=texture2D(b,uv).rgb*bk;c*=ex;' +
    'c*=1.-vg*smoothstep(.12,.62,r2);' +
    'c=sh(max(c,0.));' +
    'float l=dot(c,vec3(.2126,.7152,.0722));float n=hs(uv*res+fract(tm*.0137)*vec2(97.,41.))-.5;' +
    'float a=tr>.5?clamp(max(max(c.r,max(c.g,c.b))*1.08,texture2D(s,uv).a),0.,1.):1.;' +
    'c+=n*gr*(.35+.65*(1.-l))*(tr>.5?a:1.);c+=(hs(uv*res*1.37)-.5)/255.;' +
    'gl_FragColor=vec4(max(c,0.),a);}';

  function sh(gl, type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function prog(gl, fs) {
    var p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    p.u = {}; return p;
  }
  function U(gl, p, n) { return p.u[n] !== undefined ? p.u[n] : (p.u[n] = gl.getUniformLocation(p, n)); }

  /* find a buffer that can hold light brighter than white */
  function format(gl) {
    var gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (gl2) {
      if (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
        return { gl2: true, internal: gl.RGBA16F, type: gl.HALF_FLOAT, hdr: true };
    } else {
      var hf = gl.getExtension('OES_texture_half_float');
      gl.getExtension('EXT_color_buffer_half_float');
      if (hf && gl.getExtension('OES_texture_half_float_linear')) return { gl2: false, internal: gl.RGBA, type: hf.HALF_FLOAT_OES, hdr: true };
    }
    return { gl2: gl2, internal: gl.RGBA, type: gl.UNSIGNED_BYTE, hdr: false };
  }

  DL.attach = function (gl, o) {
    o = o || {};
    var F = format(gl), quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var pD = prog(gl, FS_DOWN), pU = prog(gl, FS_UP), pO = prog(gl, FS_OUT);
    var W = 0, H = 0, scene = null, ms = null, levels = [], depth = null, layers = [];

    function target(w, h) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, F.internal, w, h, 0, gl.RGBA, F.type, null);
      var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t: t, fb: fb, w: w, h: h };
    }
    function free(x) { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.fb); } }
    /* engines that draw solid surfaces need a depth buffer under the light */
    function withDepth(fb, samples) {
      var rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT16, W, H); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); return rb;
    }
    function size() {
      var w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      if (w === W && h === H && scene) return;
      W = w; H = h; free(scene); levels.forEach(free); levels = [];
      if (ms) { gl.deleteFramebuffer(ms.fb); gl.deleteRenderbuffer(ms.rb); if (ms.d) gl.deleteRenderbuffer(ms.d); ms = null; }
      if (depth) { gl.deleteRenderbuffer(depth); depth = null; }
      scene = target(W, H);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && F.hdr) {
        F = { gl2: F.gl2, internal: gl.RGBA, type: gl.UNSIGNED_BYTE, hdr: false }; free(scene); scene = target(W, H);
      }
      /* WebGL2: a multisampled buffer keeps thin filaments smooth */
      if (F.gl2 && F.hdr && o.msaa !== false) {
        var n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
        if (n > 1) {
          var rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, F.internal, W, H);
          var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
          var dd = o.depth ? withDepth(fb, n) : null;
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) ms = { fb: fb, rb: rb, d: dd };
          else { gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); if (dd) gl.deleteRenderbuffer(dd); }
        }
      }
      if (o.depth && !ms) depth = withDepth(scene.fb, 0);
      layers.forEach(function (x) { if (x.t) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.fb); } var n = target(W, H); x.t = n.t; x.fb = n.fb; x.w = W; x.h = H; });
      var lw = W, lh = H;
      for (var i = 0; i < 6; i++) { lw = Math.max(1, lw >> 1); lh = Math.max(1, lh >> 1); levels.push(target(lw, lh)); if (lw < 8 || lh < 8) break; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function pass(p, src, dst, half) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
      gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H);
      gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t);
      gl.uniform1i(U(gl, p, 't'), 0); if (half) gl.uniform2f(U(gl, p, 'h'), .5 / src.w, .5 / src.h);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(0);
    }
    var L = {
      get hdr() { return F.hdr; },
      begin: function () {
        size();
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms ? ms.fb : scene.fb); gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | (o.depth ? gl.DEPTH_BUFFER_BIT : 0));
      },
      end: function (tm) {
        if (ms) {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb);
          gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        }
        gl.disable(gl.BLEND); if (gl.disable) gl.disable(gl.DEPTH_TEST);
        var src = scene, i;
        for (i = 0; i < levels.length; i++) { pass(pD, src, levels[i], true); src = levels[i]; }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (i = levels.length - 2; i >= 0; i--) pass(pU, levels[i + 1], levels[i], true);
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
        gl.useProgram(pO);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, scene.t); gl.uniform1i(U(gl, pO, 's'), 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, levels[0].t); gl.uniform1i(U(gl, pO, 'b'), 1);
        gl.uniform2f(U(gl, pO, 'res'), W, H);
        gl.uniform1f(U(gl, pO, 'bk'), (o.bloom == null ? .55 : o.bloom) / levels.length);
        gl.uniform1f(U(gl, pO, 'ex'), o.exposure || 1);
        gl.uniform1f(U(gl, pO, 'gr'), o.grain == null ? .035 : o.grain);
        gl.uniform1f(U(gl, pO, 'vg'), o.vignette == null ? (o.transparent ? 0 : .28) : o.vignette);
        gl.uniform1f(U(gl, pO, 'fr'), o.fringe == null ? .006 : o.fringe);
        gl.uniform1f(U(gl, pO, 'tm'), tm || 0);
        gl.uniform1f(U(gl, pO, 'tr'), o.transparent ? 1 : 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(0);
        gl.activeTexture(gl.TEXTURE0);
      },
      set: function (k, v) { o[k] = v; },
      /* an extra light buffer (a backdrop to refract, a pass to reuse), sized with the scene */
      layer: function () { var x = { t: null, fb: null, w: 0, h: 0 }; layers.push(x); W = H = 0; return x; },
      into: function (x) { size(); gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
      /* draw a full-frame pass with a program whose vertex attribute 0 is the quad */
      screen: function (p) { gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
      size: function () { return [W, H]; }
    };
    return L;
  };

  /* the one context request every engine uses */
  DL.context = function (cv, transparent) {
    var opt = { antialias: false, alpha: !!transparent, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    return cv.getContext('webgl2', opt) || cv.getContext('webgl', opt);
  };
})();
