// Adapted from the supplied TapeMind-3D.html. Only the geometric scene is
// used here. The replay, metrics and controls live in the accessible DOM.
import {Vector3, Scene, WebGLRenderer, OrthographicCamera, PMREMGenerator, RoomEnvironment, DirectionalLight, HemisphereLight, MeshStandardMaterial, MeshBasicMaterial, Group, Mesh, RoundedBoxGeometry, BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, CatmullRomCurve3, TubeGeometry, CanvasTexture, PlaneGeometry, Sprite, SpriteMaterial, PointLight, Shape, ExtrudeGeometry, ToneMapping, AdditiveBlending, SRGBColorSpace,license} from './parallel-three.js';
export async function makeScene(canvas,width){
  canvas.dataset.engine=license.split('\n')[2];
  const PI = Math.PI, { cos: cos, sin: sin } = Math, Vec = Vector3, scene = new Scene(), renderer = new WebGLRenderer({ alpha: true, antialias: true, canvas });
  renderer.setSize(width, Math.round(width * 648 / 1120), false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = ToneMapping;
  renderer.toneMappingExposure = 0.84;
  const camera = new OrthographicCamera(-6.4, 6.4, 3.703, -3.703, 0.1, 70), lighting = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = lighting.fromScene(room, 0.035).texture;
  room.dispose();
  lighting.dispose();
  scene.environmentIntensity = 0.93;
  function keyLight(i, t, e, n, s) {
    let r = new DirectionalLight(i, t);
    r.position.set(e, n, s), scene.add(r);
  }
  keyLight(16775405, 1.24, -6, 10, 6);
  keyLight(12648444, 1.25, 4, 4, -5);
  scene.add(new HemisphereLight(16449535, 7448481, 0.28));
  const paint = (i, t = 0.1, e = 0.28, n = {}) => new MeshStandardMaterial({ color: i, metalness: t, roughness: e, ...n }), solid = (i) => new MeshBasicMaterial({ color: i, toneMapped: false }), porcelain = paint(14149095, 0.19, 0.24), base = paint(12637141, 0.18, 0.34), jade = paint(28773, 0.45, 0.21), forest = paint(540740, 0.51, 0.3), joint = paint(469035, 0.37, 0.23), visor = paint(201499, 0.64, 0.14), silver = paint(12901336, 0.89, 0.23), gold = paint(14525016, 0.85, 0.22), teal = paint(48532, 0.46, 0.19), mint = solid(4718543), white = solid(15794172);
  function add(i, t, e = 0, n = 0, s = 0) {
    return i.add(t), t.position.set(e, n, s), t;
  }
  const group = (i, ...t) => add(i, new Group(), ...t), boxes = /* @__PURE__ */ new Map();
  function mesh(i, t, e, n, s, r) {
    return add(i, new Mesh(t, e), n, s, r);
  }
  function box(i, t, e, n, s, r, a, o, c = 0.04, l = 2) {
    let u = [r, a, o, c, l].join();
    return boxes.has(u) || boxes.set(u, c ? new RoundedBoxGeometry(r, a, o, l, c) : new BoxGeometry(r, a, o)), mesh(i, boxes.get(u), t, e, n, s);
  }
  const ball = new SphereGeometry(1, 28, 18);
  function sphere(i, t, e, n, s, r, a = r, o = r) {
    let c = mesh(i, ball, t, e, n, s);
    return c.scale.set(r, a, o), c;
  }
  function cylinder(i, t, e, n, s, r, a, o = r) {
    return mesh(i, new CylinderGeometry(o, r, a, 36), t, e, n, s);
  }
  function torus(i, t, e, n, s, r, a) {
    return mesh(i, new TorusGeometry(r, a, 10, 44), t, e, n, s);
  }
  function tube(i, t, e, n = 0.025) {
    let s = new CatmullRomCurve3(e.map((r) => new Vec(...r)));
    return mesh(i, new TubeGeometry(s, e.length * 5, n, 7, false), t, 0, 0, 0);
  }
  function gradient(i) {
    let t = document.createElement("canvas");
    t.width = t.height = 128;
    let e = t.getContext("2d"), n = e.createRadialGradient(64, 64, 0, 64, 64, 64);
    [1, 0.76, 0.34, 0.067, 0].forEach((r, a) => n.addColorStop(a / 4, "rgba(" + i + "," + r + ")")), e.fillStyle = n, e.fillRect(0, 0, 128, 128);
    let s = new CanvasTexture(t);
    return s.colorSpace = SRGBColorSpace, s;
  }
  const shadowMap = gradient("0,44,42"), glowMap = gradient("12,255,182");
  function shadow(i, t, e, n, s, r, a = 0.5) {
    let o = mesh(i, new PlaneGeometry(s, r), new MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: a, depthWrite: false }), t, e, n);
    return o.rotation.x = -PI / 2, o.renderOrder = -4, o;
  }
  function glow(i, t, e, n, s, r = 0.7) {
    let a = add(i, new Sprite(new SpriteMaterial({ map: glowMap, transparent: true, opacity: r, depthWrite: false, blending: AdditiveBlending })), t, e, n);
    return a.scale.set(s, s, 1), a;
  }
  const updates = [], turn = (i, t) => (i.rotation.y = t, i), chip = turn(group(scene, 0, 0, 0), PI / 4);
  shadow(scene, 0.08, -0.05, 0.3, 7.3, 6.3, 0.37);
  shadow(scene, 0, -0.04, 0, 5.5, 5.5, 0.46);
  for (let [i, t, e, n, s] of [[3.75, 0.13, 0.25, base, 0.12], [3.62, 0.295, 0.13, porcelain, 0.06], [3.17, 0.4, 0.08, silver, 0.04], [3.06, 0.49, 0.15, forest, 0.07], [2.9, 0.6, 0.08, mint, 0.04], [2.9, 0.82, 0.39, teal, 0.14], [2.79, 1.014, 0.06, mint, 0.028], [2.76, 1.067, 0.1, jade, 0.05]]) box(chip, n, 0, t, 0, i, e, i, s);
  for (let i = 0; i < 4; i++) {
    let t = turn(group(chip), i * PI / 2);
    for (let e = -5; e <= 5; e++) box(t, gold, e * 0.218, 0.57, 1.526, 0.101, 0.24, 0.21, 0.027), box(t, silver, e * 0.218, 0.42, 1.663, 0.101, 0.056, 0.18, 0.012);
    cylinder(t, silver, 1.18, 1.123, 1.18, 0.065, 0.017);
  }
  const logo = new Image();
  logo.src = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzNTAgMzA0Ij4KICA8ZyBmaWxsPSJub25lIiBzdHJva2U9IiMwOTY5NjMiIHN0cm9rZS13aWR0aD0iMjAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+CiAgICA8ZyBpZD0ibG9iZSI+CiAgICAgIDxwYXRoIGQ9Ik0xMTEgNDZoMzlWMzdDMTUwIDQgOTUgMCA5MCAzN0M2MCAzNCAzOCA2MSA0MyA5MUMxIDExMCAwIDE4MSA0NSAxOTlDNDAgMjM3IDY3IDI2OSAxMDUgMjY1UTEwOCAyNzkgMTQyIDI3NCIvPgogICAgICA8cGF0aCBkPSJNNDMgOTFoMjZxMTYgMCAxOS0xMk00NSAxOTloMjZxNDQgMCA0NCA1NE02MSAxNTFoMzFxNDcgMCA0NyA0NnYzMCIvPgogICAgPC9nPgogICAgPHVzZSBocmVmPSIjbG9iZSIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMzUwKSBzY2FsZSgtMSAxKSIvPgogIDwvZz4KICA8ZyBmaWxsPSIjMDk2OTYzIj4KICAgIDxjaXJjbGUgY3g9IjExMSIgY3k9IjQ2IiByPSIxOCIvPjxjaXJjbGUgY3g9IjIzOSIgY3k9IjQ2IiByPSIxOCIvPgogICAgPGNpcmNsZSBjeD0iNjEiIGN5PSIxNTEiIHI9IjE4Ii8+PGNpcmNsZSBjeD0iMjg5IiBjeT0iMTUxIiByPSIxOCIvPgogICAgPHBhdGggZD0iTTExOSA3MmgxMTJhMzIgMzIgMCAxIDEtMjQgNTNoLTE0djEwMHEwIDggOSAxNGEzNyAzNyAwIDEgMS01NCAwcTktNiA5LTE0VjEyNWgtMTRhMzIgMzIgMCAxIDEtMjQtNTNaIi8+CiAgPC9nPgogIDxjaXJjbGUgY3g9IjE3NSIgY3k9IjI2NCIgcj0iMTkiIGZpbGw9IiNGOEZBRkEiLz4KPC9zdmc+Cg==";
  async function placeLogo() {
    await logo.decode();
    let i = document.createElement("canvas");
    i.width = 768, i.height = 680;
    let t = i.getContext("2d");
    t.drawImage(logo, 0, 0, 768, 680), t.globalCompositeOperation = "source-in", t.fillStyle = "white", t.fillRect(0, 0, 768, 680);
    let e = mesh(scene, new PlaneGeometry(2.09, 1.85), new MeshBasicMaterial({ map: new CanvasTexture(i), transparent: true, depthWrite: false }), 0, 1.129, 0);
    e.rotation.x = -PI / 2;
  }
  const pulse = add(scene, new PointLight(65452, 2.5, 5), 0, 1.6, 0.2);
  updates.push((i) => pulse.intensity = 2.5 + sin(i * PI) * 1.45);
  for (let i of [-1, 1]) for (let t of [true, false]) {
    let e = t ? -2.15 : 3.4, n = i * (t ? 3.92 : 4.57), s = [[i * 1.48, 0.19, t ? -0.49 : 0.54], [i * 2.14, 0.15, t ? -0.88 : 1.05], [i * 2.33, 0.15, t ? -1.19 : 1.69], [n * 0.73, 0.15, e * 0.77], [n, 0.14, e]], r = new CatmullRomCurve3(s.map((a) => new Vec(...a)));
    for (let a of [-0.215, 0, 0.215]) {
      let o = s.map(([c, l, u]) => [c, l - 0.032, u + a]);
      tube(scene, a ? base : jade, o, a ? 0.021 : 0.081), a || tube(scene, mint, s, 0.049);
    }
    for (let a = 0; a < 2; a++) {
      let o = group(scene);
      sphere(o, white, 0, 0, 0, 0.085), glow(o, 0, 0, 0, 0.72), updates.push((c) => {
        let l = (c * 0.75 + a * 0.5 + (t ? 0.22 : 0) + (i > 0 ? 0.15 : 0)) % 1;
        o.position.copy(r.getPoint(t ? 1 - l : l)), o.position.y += 0.066;
      });
    }
  }
  const platforms=[];
  function buildAgent(i) {
    let t = i % 2 === 0 ? 1 : -1, e = i < 2, n = group(scene, -t * (e ? 3.92 : 4.57), 0, e ? -2.15 : 3.4);
    shadow(n, 0.1, 0, 0.26, 4.55, 3.83, 0.48), shadow(n, 0, 0.01, 0, 3.47, 3.47, 0.58);
    platforms.push(n);
    let s = turn(group(n), t * 0.65);
    box(s, base, 0, 0.17, 0, 2.38, 0.32, 2.38, 0.155), box(s, porcelain, 0, 0.33, 0, 2.32, 0.12, 2.32, 0.058), box(s, teal, 0, 0.399, 0, 2.125, 0.03, 2.125, 0.014), box(s, mint, 0, 0.424, 0, 2.05, 0.022, 2.05, 0.01), box(s, porcelain, 0, 0.45, 0, 1.962, 0.045, 1.962, 0.02), shadow(n, 0, 0.478, 0.06, 2.15, 1.94, 0.67), shadow(n, 0.02, 0.48, 0.11, 1.48, 1.4, 0.78);
    let r = turn(group(n, 0, 0.48, 0), t * (e ? 0.61 : 0.52));
    for (let h of [-1, 1]) box(r, forest, h * 0.255, 0.12, 0.12, 0.44, 0.225, 0.66, 0.1), box(r, porcelain, h * 0.255, 0.235, 0.163, 0.45, 0.264, 0.644, 0.125);
    let a = group(r, 0, 0.32);
    sphere(a, porcelain, 0, 0.36, 0, 0.5, 0.528, 0.418), box(a, jade, 0, 0.45, 0.344, 0.5, 0.3, 0.122, 0.06);
    for (let h = -1; h < 2; h++) box(a, mint, h * 0.089, 0.46, 0.41, 0.045, 0.084, 0.018, 8e-3);
    cylinder(a, joint, 0, 0.83, 0, 0.31, 0.23);
    let o = group(a, 0, 1.43, 0);
    o.scale.setScalar(1.064), box(o, porcelain, 0, 0, 0, 1.64, 1.35, 1.368, 0.587, 5), box(o, forest, 0, 5e-3, 0.326, 1.551, 1.079, 0.865, 0.416, 4), box(o, visor, 0, 8e-3, 0.41, 1.506, 1.013, 0.779, 0.376, 5);
    for (let h of [-1, 1]) {
      let d = group(o, h * 0.76, 0, 0);
      d.rotation.z = -h * PI / 2, cylinder(d, forest, 0, 0.02, 0, 0.334, 0.121), cylinder(d, jade, 0, 0.124, 0, 0.307, 0.113), cylinder(d, silver, 0, 0.188, 0, 0.241, 0.045), cylinder(d, teal, 0, 0.22, 0, 0.178, 0.032);
      let f = group(o, h * 0.217, 0.025, 0.846);
      for (let g = -3; g <= 3; g++) {
        let x = i === 3 ? h * g * 0.013 : i === 1 ? 0 : 0.052 - 0.01 * g * g;
        box(f, mint, g * 0.032, x, 0, 0.029, i === 1 ? 0.139 + 0.075 * cos(g * 1.39) : 0.071, 0.016, 7e-3);
      }
      glow(f, 0, 0.01, 0.013, 0.51, 0.29), updates.push((g) => {
        f.scale.y = 0.98 - 0.86 * Math.pow(Math.max(0, cos(PI * g / 2 + 1.52 * i + 0.87)), 100), f.position.x = h * 0.247 + t * 0.044 * sin(PI * g + i);
      });
    }
    if (i === 0) {
      cylinder(o, jade, 0, 0.631, 0, 0.512, 0.215, 0.6);
      let h = turn(group(o, 0, 0.727, 0), 0.31);
      box(h, forest, 0, 0, 0, 1.4, 0.088, 1.4, 0.042), box(h, jade, 0, 0.046, 0, 1.384, 0.025, 1.384, 0.012), sphere(h, silver, 0, 0.088, 0, 0.066), tube(h, gold, [[0, 0.096, 0], [-0.68, 0.082, 0.3], [-0.788, 0, 0.3], [-0.821, -0.48, 0.33]], 0.019), cylinder(h, gold, -0.82, -0.517, 0.33, 0.065, 0.19, 0.034);
    }
    if (i === 1) {
      let h = Array.from({ length: 17 }, (d, f) => [0.917 * cos(f * PI / 16), 0.816 * sin(f * PI / 16), -0.062]);
      tube(o, forest, h, 0.092), tube(o, silver, h.map(([d, f, g]) => [d, f + 0.05, g - 0.03]), 0.06);
      for (let d of [-1, 1]) {
        let f = group(o, d * 0.895, 0, 0);
        f.rotation.z = PI / 2, cylinder(f, jade, 0, 0, 0, 0.402, 0.273), cylinder(f, porcelain, 0, -d * 0.15, 0, 0.318, 0.079);
      }
      tube(o, forest, [[0.96, -0.1, 0.14], [0.8, -0.29, 0.695], [0.28, -0.32, 0.904]], 0.031), sphere(o, forest, 0.28, -0.32, 0.904, 0.105, 0.068, 0.062);
    }
    if (i === 2) {
      for (let h of [-1, 1]) {
        let d = add(o, new Group(), h * 0.34, 0.516, 0.48);
        d.rotation.x = -0.53, torus(d, forest, 0, 0, 0, 0.217, 0.067), torus(d, silver, 0, 0, 0.041, 0.2, 0.021), sphere(d, jade, 0, 0, 0.01, 0.189, 0.189, 0.066);
      }
      tube(o, forest, [[-0.83, 0.28, -0.14], [-0.67, 0.475, 0.293], [0, 0.57, 0.481], [0.67, 0.45, 0.293], [0.83, 0.28, -0.14]], 0.054);
    }
    if (i === 3) {
      sphere(o, jade, 0, 0.383, 0, 0.893, 0.542, 0.795), box(o, jade, 0, 0.386, 0.108, 1.822, 0.102, 1.628, 0.05);
      for (let h = -1; h <= 1; h++) tube(o, h === 0 ? teal : forest, Array.from({ length: 11 }, (d, f) => [h * 0.323, 0.396 + 0.52 * sin(PI * f / 10) * (1 - Math.abs(h) * 0.1), 0.77 * cos(PI * f / 10)]), 0.039);
    }
    updates.push((h) => {
      let d = PI * h / 2 + i;
      a.rotation.x = 0.08 + 0.075 * sin(d * 2), o.rotation.y = t * (0.03 + 0.224 * sin(d)), o.rotation.z = 0.067 * cos(d * 2), o.rotation.x = -0.389 + 0.086 * sin(d * 3);
    });
    let c = [];
    for (let h of [-1, 1]) {
      let m = function(p, E, b) {
        f.position.set(p, E, b), d.position.set(h * 0.693, 0.325 + E * 0.184, 0.34);
        let v = [x, d.position, f.position];
        g.forEach((A, w) => {
          let I = v[w], D = v[w + 1];
          A.position.lerpVectors(I, D, 0.5), A.scale.y = I.distanceTo(D) / 2 + 0.065, A.quaternion.setFromUnitVectors(new Vec(0, 1, 0), D.clone().sub(I).normalize());
        });
      }, d = sphere(a, joint, 0, 0, 0, 0.143), f = group(a), g = [sphere(a, porcelain, 0, 0, 0, 0.155), sphere(a, jade, 0, 0, 0, 0.14)];
      sphere(f, forest, 0, 0, 0, 0.156), sphere(f, porcelain, 0, 0, 0.04, 0.146, 0.159, 0.136);
      let x = new Vec(h * 0.427, 0.605, 5e-3);
      sphere(a, forest, ...x.toArray(), 0.177), c.push({ hand: f, move: m }), m(0.55 * h, 0.37, 0.56);
    }
    let l = c[t === 1 ? 1 : 0], u = c[t === 1 ? 0 : 1];
    if (updates.push((h) => u.move(-t * 0.565, 0.385 + 0.075 * sin(PI * h + i), 0.534 + 0.053 * cos(h * PI))), e) {
      let h = group(n, t * 1.665, 1.57, 0.48);
      h.rotation.y = -t * 0.49, box(h, paint(47252, 0.12, 0.21, { opacity: 0.72, transparent: true }), 0, 0, 0, 1.37, 1.055, 0.05, 0.024);
      for (let d of [-1, 1]) box(h, mint, 0, d * 0.521, 0, 1.36, 0.017, 0.044, 8e-3), box(h, mint, 0.68 * d, 0, 0, 0.016, 1.04, 0.044, 7e-3);
      if (i) {
        for (let d = 0; d < 6; d++) {
          let f = box(h, white, d * 0.19 - 0.48, 0, 0.05, 0.11, 1, 0.03, 0.013);
          updates.push((g) => {
            f.scale.y = 0.19 + 0.087 * d + 0.117 * sin(PI * g + d * 1.3), f.position.y = f.scale.y * 0.5 - 0.374;
          });
        }
        updates.push((d) => l.move(-0.74 - 0.169 * sin(PI * d), 0.639 + 0.137 * sin(PI * d * 2), 0.748));
      } else {
        let d = [[0, 0.304], [-0.408, -0.25], [0.408, -0.25]];
        for (let [g, x] of d) box(h, white, g, x, 0.05, 0.394, 0.201, 0.037, 0.018), box(h, jade, g, x, 0.072, 0.335, 0.136, 0.018, 8e-3);
        box(h, white, 0, 0.105, 0.05, 0.03, 0.21, 0.023, 0.01), box(h, white, 0, 0, 0.05, 0.85, 0.031, 0.023, 0.01);
        for (let g of [-1, 1]) box(h, white, 0.409 * g, -0.075, 0.05, 0.03, 0.15, 0.021, 0.01);
        let f = group(l.hand);
        f.rotation.y = -0.52, tube(f, forest, [[0, 0, 0], [0.66, 0.31, 0.03]], 0.043), sphere(f, mint, 0.66, 0.31, 0.03, 0.065), glow(f, 0.66, 0.31, 0.03, 0.43), updates.push((g) => {
          f.rotation.z = 0.54 * sin(g * PI), l.move(0.789 + 0.073 * cos(g * PI), 0.795 + 0.167 * sin(g * PI), 0.72);
        });
      }
      updates.push((d) => h.position.y = 1.73 + 0.079 * sin(PI * d + i));
    } else if (i === 2) {
      let h = group(l.hand);
      h.rotation.z = -0.42, cylinder(h, forest, 0, 0.19, 0, 0.063, 0.595), torus(h, forest, 0, 0.753, 0, 0.39, 0.078), torus(h, silver, 0, 0.753, 0.052, 0.383, 0.029), sphere(h, paint(3534798, 0.19, 0.13, { transparent: true, opacity: 0.48 }), 0, 0.753, 0, 0.348, 0.348, 0.064), tube(h, white, [[-0.26, 0.779, 0.056], [-0.22, 0.903, 0.06], [-0.13, 0.992, 0.065]], 0.021), updates.push((d) => {
        l.move(0.471 + 0.228 * sin(PI * d / 2), 0.428 + 0.1 * cos(PI * d), 0.944), h.rotation.z = -0.449 + 0.204 * cos(PI * d / 2), h.rotation.y = -0.37 + 0.248 * sin(PI * d);
      });
    } else {
      let h = group(l.hand), d = new Shape();
      d.moveTo(0, 0.63), d.lineTo(0.535, 0.414), d.quadraticCurveTo(0.56, -0.31, 0, -0.663), d.quadraticCurveTo(-0.56, -0.31, -0.535, 0.414), d.closePath();
      for (let [f, g, x] of [[silver, 1, 0], [mint, 0.89, 0.059], [jade, 0.82, 0.119]]) mesh(h, new ExtrudeGeometry(d, { depth: 0.044, bevelThickness: 0.027, bevelSize: 0.029, bevelSegments: 3 }), f, 0, 0, x).scale.set(g, g, 1);
      tube(h, white, [[-0.25, 0, 0.23], [-0.09, -0.16, 0.23], [0.235, 0.184, 0.23]], 0.045), updates.push((f) => {
        l.move(-0.491, 0.62 + 0.096 * sin(f * PI), 0.82), h.rotation.y = 0.247 + 0.183 * sin(PI * f * 0.5), h.rotation.x = -0.33 + 0.133 * cos(f * PI);
      });
    }
  }
  for (let i = 0; i < 4; i++) buildAgent(i);
  for (let i of [-1, 1]) for (let t = 0; t < 4; t++) {
    let e = i * (0.37 + t * 0.22), n = [[e, 0, -1.61], [e, 0, -2.33], [e + i * 0.63, 0, -3.21], [e + i * 0.63, 0, -3.86], [e + i * 1.58, 0, -4.76]];
    tube(scene, base, n, 0.012), sphere(scene, silver, ...n[4], 0.059);
    let s = sphere(scene, teal, 0, 0, 0, 0.044), r = new CatmullRomCurve3(n.map((a) => new Vec(...a)));
    updates.push((a) => s.position.copy(r.getPoint((a * 0.375 + t * 0.25) % 1)));
  }

  await placeLogo();
  return (time, angle, active) => {
    updates.forEach(update => update(time));
    platforms.forEach((platform,index) => {
      platform.position.y = index===active ? 0.10 : 0;
    });
    const yaw = angle + 0.032 * sin(time * PI / 4);
    camera.position.set(20 * sin(yaw),11.84 + 0.24 * cos(time * PI / 4),20 * cos(yaw));
    camera.lookAt(0,1.13,0);
    renderer.render(scene,camera);
  };
}
