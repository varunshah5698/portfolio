/* ============================================================
   shader.js — animated WebGL background for the hero.

   A single fullscreen quad running an fbm flow-field fragment
   shader: layered value noise domain-warped by itself, with
   contour banding, cursor-driven warp, a scroll offset, and
   per-pixel grain. Colours come from the CSS custom properties
   so the accent switcher restyles the shader for free.

   Falls back silently to the CSS gradient in `.hero__veil` if
   WebGL is unavailable or the shader fails to compile.
   ============================================================ */
(function (PF) {
  'use strict';

  var VERT = [
    'attribute vec2 aPos;',
    'void main() { gl_Position = vec4(aPos, 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',

    'uniform vec2  uRes;',
    'uniform float uTime;',
    'uniform vec2  uMouse;',
    'uniform float uScroll;',
    'uniform vec3  uAccent;',
    'uniform vec3  uAccent2;',
    'uniform vec3  uBase;',

    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);',
    '}',

    'float noise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),',
    '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);',
    '}',

    'float fbm(vec2 p) {',
    '  float v = 0.0;',
    '  float a = 0.5;',
    '  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);',
    '  for (int i = 0; i < 5; i++) {',
    '    v += a * noise(p);',
    '    p = rot * p * 2.02 + 0.031;',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',

    'void main() {',
    '  vec2 frag = gl_FragCoord.xy;',
    '  vec2 p = (frag - 0.5 * uRes) / min(uRes.x, uRes.y);',
    '  float t = uTime * 0.055;',

    // cursor pulls the noise field around
    '  vec2 warp = (uMouse - 0.5) * 0.55;',
    '  vec2 q = p * 1.35 + warp;',

    // two-stage domain warp
    '  float f1 = fbm(q + vec2(t, -t * 0.72));',
    '  float f2 = fbm(q * 1.7 - vec2(t * 0.5, t) + f1 * 0.85);',
    '  float f  = fbm(q + f2 * 0.9 + vec2(0.0, uScroll * 0.45));',

    '  vec3 col = uBase;',
    '  col = mix(col, uAccent  * 0.52, smoothstep(0.34, 0.95, f)  * 0.60);',
    '  col = mix(col, uAccent2 * 0.48, smoothstep(0.52, 1.00, f2) * 0.34);',

    // topographic contour lines
    '  float bands = abs(sin(f * 17.0 - t * 5.5));',
    '  bands = smoothstep(0.88, 1.0, 1.0 - bands);',
    '  col += uAccent * bands * 0.11;',

    // fade to the page background at the edges so it sits in the layout
    '  float d = length(p * vec2(1.0, 1.30));',
    '  col = mix(col, uBase, smoothstep(0.30, 1.12, d));',

    // animated grain to kill banding
    '  float g = hash(frag + fract(uTime) * 137.0);',
    '  col += (g - 0.5) * 0.030;',

    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[shader] compile failed:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function create(canvas) {
    if (!canvas) return null;

    var gl = null;
    try {
      var opts = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' };
      gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    } catch (e) { gl = null; }

    if (!gl) {
      document.body.classList.add('no-webgl');
      canvas.style.display = 'none';
      return null;
    }

    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      document.body.classList.add('no-webgl');
      canvas.style.display = 'none';
      return null;
    }

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('[shader] link failed:', gl.getProgramInfoLog(prog));
      document.body.classList.add('no-webgl');
      canvas.style.display = 'none';
      return null;
    }
    gl.useProgram(prog);

    // Fullscreen quad as a triangle strip
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var U = {
      res:     gl.getUniformLocation(prog, 'uRes'),
      time:    gl.getUniformLocation(prog, 'uTime'),
      mouse:   gl.getUniformLocation(prog, 'uMouse'),
      scroll:  gl.getUniformLocation(prog, 'uScroll'),
      accent:  gl.getUniformLocation(prog, 'uAccent'),
      accent2: gl.getUniformLocation(prog, 'uAccent2'),
      base:    gl.getUniformLocation(prog, 'uBase')
    };

    var dpr = 1;
    var target = { x: 0.5, y: 0.5 };
    var mouse  = { x: 0.5, y: 0.5 };
    var scroll = 0;
    var visible = true;
    var start = performance.now();

    function resize() {
      // Cap DPR — the shader is fill-rate bound, not geometry bound.
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.res, w, h);
      // Resizing clears the drawing buffer. The animated path redraws
      // next frame anyway; the static path has to redraw here.
      if (PF.reduced()) draw(12.0);
    }

    function syncColours() {
      var a  = PF.hexToRgbNorm(PF.cssVar('--accent'));
      var a2 = PF.hexToRgbNorm(PF.cssVar('--accent-2'));
      var bg = PF.hexToRgbNorm(PF.cssVar('--bg'));
      gl.uniform3f(U.accent, a[0], a[1], a[2]);
      gl.uniform3f(U.accent2, a2[0], a2[1], a2[2]);
      gl.uniform3f(U.base, bg[0], bg[1], bg[2]);
    }

    function draw(elapsed) {
      gl.uniform1f(U.time, elapsed);
      gl.uniform2f(U.mouse, mouse.x, mouse.y);
      gl.uniform1f(U.scroll, scroll);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    resize();
    syncColours();
    PF.onResize(resize);

    // Only render while the hero is actually on screen.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }, { threshold: 0 }).observe(canvas);
    }

    if (PF.reduced()) {
      // One static frame — no animation, no listeners.
      draw(12.0);
    } else {
      window.addEventListener('pointermove', function (e) {
        target.x = e.clientX / window.innerWidth;
        target.y = 1 - e.clientY / window.innerHeight;
      }, { passive: true });

      window.addEventListener('scroll', function () {
        scroll = PF.clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 2);
      }, { passive: true });

      PF.tick(function (now) {
        if (!visible) return;
        mouse.x = PF.lerp(mouse.x, target.x, 0.045);
        mouse.y = PF.lerp(mouse.y, target.y, 0.045);
        draw((now - start) / 1000);
      });
    }

    return {
      syncColours: function () {
        syncColours();
        if (PF.reduced()) draw(12.0);
      }
    };
  }

  PF.shader = { create: create };
})(window.PF);
