/* =========================================================
   BRXDGE HERO SMOKE
   Drifting silver smoke for the landing hero (reference-driven look: a dark,
   full-bleed stage, smoke that is thin on the left and lit on the right, the
   subject rim-lit in the middle). Plain WebGL1, one fragment shader, no
   dependencies. Two canvases use it:
     data-smoke="back"  opaque dark stage + smoke, sits BEHIND the bridge
     data-smoke="front" transparent wisps along the bottom, sits IN FRONT of
                        the bridge so its base disappears into the smoke
   Cheap by design: renders at about half resolution (the smoke is soft
   anyway), at most ~30fps, only while the hero is on screen and the tab is
   visible, one still frame under prefers-reduced-motion. If WebGL is
   missing the canvas is hidden and the CSS gradient underneath shows.
========================================================= */
(function () {
  'use strict';
  var canvases = document.querySelectorAll('canvas[data-smoke]');
  if (!canvases.length) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH','precision highp float;','#else','precision mediump float;','#endif',
    'uniform vec2 uRes;uniform float uT;uniform vec2 uM;uniform float uMode;uniform float uSeed;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;',
    ' vec2 p=(uv-.5)*vec2(uRes.x/uRes.y,1.)+uSeed;',
    ' float t=uT*.055;',
    ' vec2 q=vec2(fbm(p*.9+vec2(0.,t)),fbm(p*.9+vec2(5.2,-t*.8)));',
    ' vec2 r=vec2(fbm(p*1.2+1.6*q+vec2(1.7,9.2)+t*.7),fbm(p*1.2+1.6*q+vec2(8.3,2.8)-t*.6));',
    ' float md=exp(-pow(length((uv-uM)*vec2(uRes.x/uRes.y,1.))*2.4,2.));',
    ' float f=fbm(p*1.0+1.7*r+md*.35*vec2(q.y-.5,q.x-.5));',
    ' float s=smoothstep(.30,.74,f);',
    ' if(uMode<.5){',
    // back: dark stage, smoke thin on the left, lit from the right
    '  float lit=smoothstep(-.55,.75,p.x-uSeed)*.85+.15;',
    '  float halo=exp(-pow(length((uv-vec2(.5,.52))*vec2(1.25,1.))*1.7,2.));',
    '  float k=s*(.12+.88*lit)*1.4+halo*.16+md*.05;',
    '  vec3 base=vec3(.012,.013,.017);',
    '  vec3 cool=vec3(.60,.65,.76);',
    '  vec3 col=base+cool*k*k*.75+vec3(.20,.22,.27)*k*.42;',
    '  float vig=smoothstep(1.15,.35,length((uv-.5)*vec2(1.1,1.)));',
    '  gl_FragColor=vec4(col*mix(.55,1.,vig),1.);',
    ' }else{',
    // front: transparent wisps, strongest along the bottom edge
    '  float m=smoothstep(.62,.0,uv.y);',
    '  float a=s*s*m*(.3+.7*smoothstep(-.6,.8,p.x-uSeed))*.75;',
    '  vec3 col=vec3(.66,.70,.80);',
    '  gl_FragColor=vec4(col*a,a);',
    ' }',
    '}'
  ].join('\n');

  function boot(canvas) {
    var mode = canvas.getAttribute('data-smoke') === 'front' ? 1 : 0;
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    } catch (e) { gl = null; }
    if (!gl) { canvas.style.display = 'none'; return; }

    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { canvas.style.display = 'none'; return; }
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.style.display = 'none'; return; }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uRes = gl.getUniformLocation(prog, 'uRes'), uT = gl.getUniformLocation(prog, 'uT'),
        uM = gl.getUniformLocation(prog, 'uM'), uMode = gl.getUniformLocation(prog, 'uMode'),
        uSeed = gl.getUniformLocation(prog, 'uSeed');
    gl.uniform1f(uMode, mode);
    gl.uniform1f(uSeed, mode ? 3.7 : 0.0);
    gl.clearColor(0, 0, 0, 0);

    var scale = mode ? 0.4 : 0.5;
    function fit() {
      var r = canvas.getBoundingClientRect();
      var w = Math.max(160, Math.min(1100, Math.round(r.width * scale)));
      var h = Math.max(90, Math.round(w * (r.height / Math.max(r.width, 1))));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    }

    var mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5;
    var host = canvas.closest('.bh') || canvas.parentElement;
    host.addEventListener('pointermove', function (e) {
      var r = host.getBoundingClientRect();
      tx = (e.clientX - r.left) / Math.max(r.width, 1);
      ty = 1 - (e.clientY - r.top) / Math.max(r.height, 1);
    }, { passive: true });

    var t0 = performance.now() + (mode ? 40000 : 0), visible = true, last = 0, raf = 0;
    function draw(now) {
      mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
      gl.uniform1f(uT, (now - t0) / 1000);
      gl.uniform2f(uM, mx, my);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      if (now - last < 32) return; // ~30fps is plenty for slow smoke
      last = now;
      draw(now);
    }
    function start() { if (!raf && !reduce) raf = requestAnimationFrame(loop); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    fit();
    draw(performance.now() + 9000); // first frame immediately, nothing blank
    canvas.classList.add('is-ready');

    if ('ResizeObserver' in window) {
      var tm; new ResizeObserver(function () { clearTimeout(tm); tm = setTimeout(function () { fit(); draw(performance.now()); }, 120); }).observe(canvas);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.02 }).observe(canvas);
    } else { start(); }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop(); canvas.style.display = 'none'; });
    start();
  }

  for (var i = 0; i < canvases.length; i++) boot(canvases[i]);
})();
