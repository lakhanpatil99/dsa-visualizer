import React, { useEffect, useRef, useState } from 'react';
import HeroEditorialGraphic from './HeroEditorialGraphic';
import styles from './HeroLiveAlgorithmCard.module.css';

export default function HeroLiveAlgorithmCard() {
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const statusRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const cv = canvasRef.current;
    const stEl = statusRef.current;
    if (!root || !stage || !cv || typeof window === 'undefined') return undefined;

    let disposed = false;
    let cleanupScene = null;

    async function initHeroScene() {
      // Wait for JetBrains Mono (up to 1500ms) so Canvas 2D textures draw crisp typography
      if (document.fonts && typeof document.fonts.load === 'function') {
        try {
          await Promise.race([
            Promise.all([
              document.fonts.load('700 40px "JetBrains Mono"'),
              document.fonts.load('400 40px "JetBrains Mono"'),
            ]),
            new Promise((resolve) => setTimeout(resolve, 1500)),
          ]);
        } catch {
          // Proceed with system monospace fallback if font API rejects
        }
      }

      if (disposed) return;

      let THREE;
      try {
        THREE = await import('three');
      } catch {
        if (!disposed) setWebglFailed(true);
        return;
      }

      if (disposed) return;

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas: cv,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
      } catch {
        if (!disposed) setWebglFailed(true);
        return;
      }

      let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      renderer.setPixelRatio(dpr);
      renderer.sortObjects = false;
      const ANISO = renderer.capabilities.getMaxAnisotropy();

      const scene = new THREE.Scene();
      const cam = new THREE.OrthographicCamera(-300, 300, 250, -250, -100, 100);
      cam.position.z = 10;

      // Track all GPU resources for deterministic disposal on unmount / route change
      const geometries = [];
      const materials = [];
      const textures = [];

      const trackGeo = (geo) => {
        geometries.push(geo);
        return geo;
      };
      const trackMat = (mat) => {
        materials.push(mat);
        return mat;
      };
      const trackTex = (tex) => {
        textures.push(tex);
        return tex;
      };

      /* ---- palette matching original design tokens ---- */
      const C = {
        dark: 0x232323,
        green: 0x2a5a3e,
        light: 0x3f8a5c,
        cream: 0xfffaf4,
        orange: 0xF15A29,
        white: 0xffffff,
        ink: 0x2b2b2b,
      };
      const cA = new THREE.Color();
      const cGreen = new THREE.Color(C.green);
      const cLight = new THREE.Color(C.light);
      const cDark = new THREE.Color(C.dark);
      const cCream = new THREE.Color(C.cream);

      /* ---- helpers ---- */
      const ease = (x) => {
        const clamped = x < 0 ? 0 : x > 1 ? 1 : x;
        return clamped < 0.5
          ? 4 * clamped * clamped * clamped
          : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
      };
      const bump = (t, c, w) => {
        const d = (t - c) / w;
        return Math.exp(-d * d);
      };
      const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

      const mb = (c, o) =>
        trackMat(
          new THREE.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: o == null ? 1 : o,
            depthTest: false,
            depthWrite: false,
          })
        );

      const circG = trackGeo(new THREE.CircleGeometry(1, 96));
      const quadG = trackGeo(new THREE.PlaneGeometry(1, 1));

      const add = (parent, geo, mat, x, y) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, 0);
        parent.add(m);
        return m;
      };

      const rshape = (w, h, r) => {
        const s = new THREE.Shape();
        const x = -w / 2;
        const y = -h / 2;
        s.moveTo(x + r, y);
        s.lineTo(x + w - r, y);
        s.quadraticCurveTo(x + w, y, x + w, y + r);
        s.lineTo(x + w, y + h - r);
        s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        s.lineTo(x + r, y + h);
        s.quadraticCurveTo(x, y + h, x, y + h - r);
        s.lineTo(x, y + r);
        s.quadraticCurveTo(x, y, x + r, y);
        return s;
      };

      const rfill = (w, h, r) => trackGeo(new THREE.ShapeGeometry(rshape(w, h, r), 24));
      const rstroke = (w, h, r, t) => {
        const s = rshape(w, h, r);
        s.holes.push(rshape(w - 2 * t, h - 2 * t, Math.max(r - t, 0.5)));
        return trackGeo(new THREE.ShapeGeometry(s, 24));
      };

      const mkTex = (cn) => {
        const t = new THREE.CanvasTexture(cn);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = ANISO;
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        return trackTex(t);
      };

      const lab = (txt, color, fw, weight, parent, x, y) => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 256;
        const g = c.getContext('2d');
        g.font = `${weight || 700} 120px "JetBrains Mono", Menlo, Consolas, monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = color;
        g.fillText(txt, 256, 134);
        const wh = (fw * 256) / 120;
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: mkTex(c),
            transparent: true,
            depthTest: false,
            depthWrite: false,
          })
        );
        const m = new THREE.Mesh(quadG, mat);
        m.scale.set(wh * 2, wh, 1);
        m.position.set(x || 0, y || 0, 0);
        parent.add(m);
        return m;
      };

      const dashedCircle = (R, lw, dash, op) => {
        const S = 2 * R + 8;
        const cn = document.createElement('canvas');
        cn.width = cn.height = 1024;
        const k = 1024 / S;
        const g = cn.getContext('2d');
        g.strokeStyle = '#ffffff';
        g.lineWidth = lw * k;
        g.setLineDash([dash * k, dash * k]);
        g.beginPath();
        g.arc(512, 512, R * k, 0, Math.PI * 2);
        g.stroke();
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: mkTex(cn),
            transparent: true,
            opacity: op,
            depthTest: false,
            depthWrite: false,
          })
        );
        const m = new THREE.Mesh(quadG, mat);
        m.scale.set(S, S, 1);
        return m;
      };

      /* ---- layers ---- */
      const Wd = new THREE.Group();
      scene.add(Wd);
      const bg = new THREE.Group();
      const tree = new THREE.Group();
      const arr = new THREE.Group();
      Wd.add(bg, tree, arr);

      /* background rings + crosshair */
      const ringsG = new THREE.Group();
      ringsG.position.set(0, 24, 0);
      bg.add(ringsG);
      const r1 = dashedCircle(134, 1.1, 4.5, 0.5);
      const r2 = dashedCircle(78, 1.1, 4.5, 0.45);
      ringsG.add(r1, r2);
      add(bg, quadG, mb(C.white, 0.3), 0, 26).scale.set(422, 1.1, 1);
      add(bg, quadG, mb(C.white, 0.3), 0, 8).scale.set(1.1, 234, 1);

      /* ---- tree ---- */
      const ND = [
        { v: 50, x: 0, y: 125, t: 'root', par: -1 },
        { v: 25, x: -123, y: 47, t: 'mid', par: 0 },
        { v: 75, x: 122, y: 47, t: 'mid', par: 0 },
        { v: 12, x: -189, y: -29, t: 'leaf', par: 1 },
        { v: 37, x: -56, y: -29, t: 'leaf', par: 1 },
        { v: 62, x: 55, y: -29, t: 'leaf', par: 2 },
        { v: 88, x: 188, y: -29, t: 'leaf', par: 2 },
      ];
      const ORDER = [3, 1, 4, 0, 5, 2, 6];
      const nodes = [];
      const edges = [];

      ND.forEach((d, i) => {
        if (d.par >= 0) {
          const m = add(tree, quadG, mb(C.green));
          edges.push({ m, a: d.par, b: i });
        }
      });

      /* dotted arc between 37 and 62 */
      const dots = [];
      const P0 = [-56, -42];
      const PC = [0, -76];
      const P2 = [55, -42];
      for (let i = 0; i < 18; i++) {
        const tt = i / 17;
        const u = 1 - tt;
        const dx = u * u * P0[0] + 2 * u * tt * PC[0] + tt * tt * P2[0];
        const dy = u * u * P0[1] + 2 * u * tt * PC[1] + tt * tt * P2[1];
        const m = add(tree, circG, mb(0x1a1a1a), dx, dy);
        m.scale.set(1.8, 1.8, 1);
        dots.push(m);
      }

      ND.forEach((d) => {
        const g = new THREE.Group();
        tree.add(g);
        const fills = [];
        const ripR = d.t === 'root' ? 31 : d.t === 'mid' ? 26.5 : 21;
        const ringGeo = trackGeo(new THREE.RingGeometry(ripR, ripR + 2, 96));
        const rip = add(g, ringGeo, mb(C.white, 0));
        let fw;
        if (d.t === 'root') {
          add(g, circG, mb(C.white)).scale.set(31.2, 31.2, 1);
          add(g, circG, mb(C.dark)).scale.set(28.2, 28.2, 1);
          const f = add(g, circG, mb(C.green));
          f.scale.set(19.5, 19.5, 1);
          fills.push({ m: f, c: cGreen });
          fw = 15;
        } else if (d.t === 'mid') {
          add(g, circG, mb(C.white)).scale.set(26.5, 26.5, 1);
          const f2 = add(g, circG, mb(C.green));
          f2.scale.set(23.5, 23.5, 1);
          fills.push({ m: f2, c: cGreen });
          fw = 14;
        } else {
          add(g, circG, mb(C.white)).scale.set(21, 21, 1);
          const f3 = add(g, circG, mb(C.dark));
          f3.scale.set(18.6, 18.6, 1);
          fills.push({ m: f3, c: cDark });
          fw = 13;
        }
        const lw = lab(String(d.v), '#ffffff', fw, 700, g, 0, 0);
        const ld = lab(String(d.v), '#2b1a12', fw, 700, g, 0, 0);
        ld.material.opacity = 0;
        g.position.set(d.x, d.y, 0);
        nodes.push({ g, fills, lw, ld, rip, ripR, bx: d.x, by: d.y, a: 0, sc: 1 });
      });

      const rootLbl = lab('root', '#232323', 10.5, 400, tree, 56, 136);

      /* ---- array ---- */
      const SPX = 96;
      const xAt = (i) => (i - 2) * SPX - 3;
      const CY = -143;

      add(arr, rfill(501, 70, 13), mb(C.white), 0.5, CY).scale.set(1.008, 1.03, 1);
      add(arr, rfill(501, 70, 13), mb(C.dark), 0.5, CY).scale.set(0.992, 0.972, 1);

      const cells = [];
      const VALS = [12, 25, 62, 37, 88];
      const shadow = add(arr, rfill(85, 47, 8), mb(0x000000, 0), xAt(2), CY - 6);

      const dashedBox = (w, h, r) => {
        const k = 6;
        const cn = document.createElement('canvas');
        cn.width = (w + 6) * k;
        cn.height = (h + 6) * k;
        const g = cn.getContext('2d');
        const x = 3 * k;
        const y = 3 * k;
        const ww = w * k;
        const hh = h * k;
        const rr = r * k;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2.3 * k;
        g.setLineDash([5 * k, 3.2 * k]);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x + rr, y);
        g.arcTo(x + ww, y, x + ww, y + hh, rr);
        g.arcTo(x + ww, y + hh, x, y + hh, rr);
        g.arcTo(x, y + hh, x, y, rr);
        g.arcTo(x, y, x + ww, y, rr);
        g.closePath();
        g.stroke();
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: mkTex(cn),
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
          })
        );
        const m = new THREE.Mesh(quadG, mat);
        m.scale.set(w + 6, h + 6, 1);
        return m;
      };

      VALS.forEach((v, i) => {
        const g = new THREE.Group();
        g.position.set(xAt(i), CY, 0);
        const fill = add(g, rfill(85, 47, 8), mb(C.green));
        const stroke = add(g, rstroke(85, 47, 8, 3.4), mb(C.orange, 0));
        const dash = dashedBox(85, 47, 8);
        g.add(dash);
        const lw = lab(String(v), '#ffffff', 17, 700, g, 0, 0);
        const ldk = lab(String(v), '#2b2b2b', 17, 400, g, 0, 0);
        const llt = lab(String(v), '#ffffff', 17, 400, g, 0, 0);
        ldk.material.opacity = 0;
        llt.material.opacity = 0;
        cells.push({ g, fill, stroke, dash, lw, ld: ldk, ll: llt });
      });

      [0, 1, 4, 3, 2].forEach((i) => arr.add(cells[i].g));

      const idx = [];
      for (let i = 0; i < 5; i++) {
        idx.push(lab(`[${i}]`, '#ffffff', 9.5, 700, arr, xAt(i), -189));
      }

      const ptrGeo = trackGeo(new THREE.CircleGeometry(6, 3));
      const ptr = (txt) => {
        const g = new THREE.Group();
        const tri = new THREE.Mesh(ptrGeo, mb(C.white));
        tri.rotation.z = Math.PI / 2;
        tri.position.y = -178;
        g.add(tri);
        lab(txt, '#ffffff', 12.5, 700, g, 0, -195);
        arr.add(g);
        return g;
      };
      const pI = ptr('ptr i');
      const pJ = ptr('ptr j');

      /* swap arrow + pill (local reference — zero global leakage) */
      const arrow = (() => {
        const cn = document.createElement('canvas');
        cn.width = 880;
        cn.height = 208;
        const g = cn.getContext('2d');
        g.strokeStyle = '#ffffff';
        g.fillStyle = '#ffffff';
        g.lineWidth = 17;
        g.lineCap = 'round';
        const sx = 56;
        const sy = 168;
        const cx = 440;
        const cy = -8;
        const ex = 824;
        const ey = 176;
        g.beginPath();
        g.moveTo(sx, sy);
        g.quadraticCurveTo(cx, cy, ex, ey);
        g.stroke();
        const ang = Math.atan2(ey - cy, ex - cx);
        g.save();
        g.translate(ex, ey);
        g.rotate(ang);
        g.beginPath();
        g.moveTo(10, 0);
        g.lineTo(-34, -22);
        g.lineTo(-34, 22);
        g.closePath();
        g.fill();
        g.restore();
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: mkTex(cn),
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
          })
        );
        const m = new THREE.Mesh(quadG, mat);
        m.scale.set(110, 26, 1);
        m.position.set(44, -104, 0);
        arr.add(m);
        return m;
      })();

      const pill = add(arr, rfill(46, 16, 4), mb(C.dark, 0), 44, -91);
      const pillT = lab('SWAP', '#ffffff', 8.5, 700, arr, 44, -91);
      pillT.material.opacity = 0;

      /* ---- sizing: scene always fits stage ---- */
      const resize = () => {
        if (disposed) return;
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (!w || !h) return;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        const asp = w / h;
        const hh = Math.max(383 / (2 * (1 - 44 / h)), 292 / asp);
        const hw = hh * asp;
        const pad = (88 * hh) / h;
        cam.left = -hw;
        cam.right = hw;
        cam.top = hh;
        cam.bottom = -hh;
        cam.position.y = 158 + pad - hh;
        cam.updateProjectionMatrix();
      };

      let ro = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(resize);
        ro.observe(stage);
      } else {
        window.addEventListener('resize', resize);
      }
      resize();

      /* ---- input (soft parallax) ---- */
      let tx = 0;
      let ty = 0;
      let mx = 0;
      let my = 0;

      const onPointerMove = (e) => {
        const r = stage.getBoundingClientRect();
        if (!r.width || !r.height) return;
        tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
        ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      };
      const onPointerLeave = () => {
        tx = 0;
        ty = 0;
      };
      root.addEventListener('pointermove', onPointerMove);
      root.addEventListener('pointerleave', onPointerLeave);

      /* ---- animation ---- */
      const T = 10.4;
      const motionMq =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-reduced-motion: reduce)')
          : null;
      let speed = motionMq?.matches ? 0.5 : 1.5;

      const onMotionChange = (ev) => {
        speed = ev.matches ? 0.5 : 1.5;
      };
      motionMq?.addEventListener?.('change', onMotionChange);

      let time = 0;
      let prev = 0;
      let raf = 0;
      let running = false;
      let inViewport = true;
      let last = '';
      let frames = 0;
      let acc = 0;
      let shown = false;

      const frame = (now) => {
        if (!running || disposed) return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min((now - prev) / 1000, 0.05);
        prev = now;
        time += dt * speed;
        const t = time % T;

        frames++;
        acc += dt;
        if (frames === 90) {
          if (acc / 90 > 0.026 && dpr > 1.25) {
            dpr = Math.max(1.25, dpr - 0.25);
            resize();
          }
          frames = 0;
          acc = 0;
        }

        mx = damp(mx, tx, 5, dt);
        my = damp(my, ty, 5, dt);
        Wd.rotation.y = mx * 0.08 + Math.sin(time * 0.35) * 0.025;
        Wd.rotation.x = -my * 0.06 + Math.cos(time * 0.3) * 0.015;
        bg.position.set(-mx * 9, my * 7, 0);
        tree.position.set(-mx * 4, my * 3 + Math.sin(time * 0.8) * 1.2, 0);
        arr.position.set(mx * 3, -my * 2, 0);
        ringsG.rotation.z = time * 0.07;
        r1.rotation.z = 0;
        r2.rotation.z = -time * 0.2;

        /* tree */
        nodes.forEach((n, i) => {
          const k = ORDER.indexOf(i);
          const c0 = 0.6 + k * 0.52;
          const a = bump(t, c0, 0.26);
          const cmp =
            i === 5 || i === 4
              ? 0.7 * (ease((t - 4.6) / 0.5) * (1 - ease((t - 7.2) / 0.6)))
              : 0;
          const w = bump(t, 7.5 + k * 0.16, 0.3);
          const tgt = Math.max(a, cmp);
          n.a = damp(n.a, tgt, 14, dt);
          n.sc = damp(n.sc, 1 + n.a * 0.13, 12, dt);
          n.g.scale.setScalar(n.sc);
          n.fills.forEach((f) => {
            cA.copy(f.c).lerp(cLight, w * 0.85).lerp(cCream, n.a);
            f.m.material.color.copy(cA);
          });
          n.lw.material.opacity = 1 - n.a;
          n.ld.material.opacity = n.a;
          const p = (t - c0) / 0.9;
          if (p >= 0 && p <= 1) {
            n.rip.scale.setScalar(1 + p * 0.9);
            n.rip.material.opacity = (1 - p) * 0.8;
          } else {
            n.rip.material.opacity = 0;
          }
          n.g.position.set(n.bx, n.by + Math.sin(time * 1.1 + i * 1.3) * 1.3, 0);
        });

        edges.forEach((E) => {
          const A = nodes[E.a].g.position;
          const B = nodes[E.b].g.position;
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          E.m.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, 0);
          E.m.scale.set(Math.sqrt(dx * dx + dy * dy), 3.4, 1);
          E.m.rotation.z = Math.atan2(dy, dx);
          E.m.material.color.copy(cGreen).lerp(cCream, nodes[E.b].a * 0.85);
        });

        rootLbl.position.y = 136 + Math.sin(time * 1.1) * 1.3;

        const swp = ease((t - 5.4) / 1.3) * (1 - ease((t - 9.2) / 0.9));
        const cmp2 = ease((t - 4.9) / 0.5) * (1 - ease((t - 7.3) / 0.5));
        const arc = Math.sin(Math.PI * swp);
        dots.forEach((d, i) => {
          d.material.opacity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * (3 + arc * 5) - i * 0.55));
        });

        /* array */
        const land =
          t > 6.7 && t < 8.4 ? Math.exp(-(t - 6.7) * 7) * Math.sin((t - 6.7) * 20) * 1.6 : 0;
        const A = cells[2];
        const B = cells[3];
        A.g.position.set(xAt(2) + SPX * swp, CY + arc * 24 + land, 0);
        A.g.rotation.z = -arc * 0.07;
        A.g.scale.setScalar(1 + arc * 0.08);
        B.g.position.set(xAt(3) - SPX * swp, CY - arc * 4 + land, 0);
        B.g.scale.setScalar(1 - arc * 0.03);
        shadow.position.set(A.g.position.x, CY - 6 - arc * 6, 0);
        shadow.scale.setScalar(1 + arc * 0.06);
        shadow.material.opacity = arc * 0.28;

        cells.forEach((c, i) => {
          const w = bump(t, 7.5 + i * 0.17, 0.28);
          cA.copy(cGreen).lerp(cLight, w * 0.9);
          if (c === A) cA.lerp(cCream, cmp2);
          c.fill.material.color.copy(cA);
        });
        A.stroke.material.opacity = cmp2;
        A.lw.material.opacity = 1 - cmp2;
        A.ld.material.opacity = cmp2;
        B.dash.material.opacity = cmp2;
        B.lw.material.opacity = 1 - cmp2;
        B.ll.material.opacity = cmp2;

        /* pointers */
        const p = 2 * ease((t - 3.9) / 1.0) * (1 - ease((t - 9.1) / 1.0));
        pI.position.x = xAt(p);
        pJ.position.x = xAt(1 + p);
        pI.position.y = pJ.position.y = Math.sin(time * 2.6) * 1.1;

        for (let i = 0; i < 5; i++) {
          const dist = Math.min(Math.abs(p - i), Math.abs(1 + p - i));
          const op = Math.max(0, Math.min(1, (dist - 0.15) / 0.55));
          idx[i].material.opacity = 0.9 * op;
        }

        /* swap arrow */
        arrow.material.opacity = arc;
        pill.material.opacity = arc * 0.95;
        pillT.material.opacity = arc;

        const name =
          t < 4.5 ? 'TRAVERSE' : t < 5.4 ? 'COMPARE' : t < 6.9 ? 'SWAP' : t < 9.1 ? 'SORTED' : 'RESET';
        if (name !== last && stEl) {
          stEl.textContent = `STATE: ${name}`;
          last = name;
        }

        renderer.render(scene, cam);
        if (!shown) {
          shown = true;
          cv.classList.add(styles.on);
        }
      };

      const start = () => {
        if (running || disposed || document.hidden || !inViewport) return;
        running = true;
        prev = performance.now();
        raf = requestAnimationFrame(frame);
      };

      const stop = () => {
        running = false;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      };

      let io = null;
      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver(
          (entries) => {
            inViewport = Boolean(entries[0]?.isIntersecting);
            if (inViewport) start();
            else stop();
          },
          { threshold: 0.05 }
        );
        io.observe(root);
      } else {
        start();
      }

      const onVisibilityChange = () => {
        if (document.hidden) stop();
        else start();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      const onContextLost = (e) => {
        e.preventDefault();
        stop();
        if (!disposed) setWebglFailed(true);
      };
      cv.addEventListener('webglcontextlost', onContextLost);

      cleanupScene = () => {
        stop();
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        root.removeEventListener('pointermove', onPointerMove);
        root.removeEventListener('pointerleave', onPointerLeave);
        cv.removeEventListener('webglcontextlost', onContextLost);
        motionMq?.removeEventListener?.('change', onMotionChange);

        textures.forEach((tex) => tex.dispose());
        materials.forEach((mat) => mat.dispose());
        geometries.forEach((geo) => geo.dispose());
        renderer.dispose();
      };
    }

    initHeroScene();

    return () => {
      disposed = true;
      if (cleanupScene) {
        cleanupScene();
      }
    };
  }, []);

  if (webglFailed) {
    return <HeroEditorialGraphic />;
  }

  return (
    <section
      ref={rootRef}
      className={styles.ah}
      aria-label="Animated binary search tree and array swap"
    >
      <div className={`${styles.top} ${styles.m}`}>
        <span>01 // Architecture</span>
        <b>Algorithm Intuition</b>
        <span>CS_LAB.STATE</span>
      </div>

      <div ref={stageRef} className={styles.stage}>
        <canvas ref={canvasRef} />
        <div className={`${styles.pill} ${styles.pillL} ${styles.m}`}>BST: BALANCED</div>
        <div className={`${styles.pill} ${styles.pillR} ${styles.m}`}>TIME: O(n log n)</div>
        <div className={`${styles.side} ${styles.sideL} ${styles.m}`}>Transitions &amp; memory</div>
        <div className={`${styles.side} ${styles.sideR} ${styles.m}`}>Asymptotic complexity</div>
      </div>

      <div className={styles.foot}>
        <div className={`${styles.row} ${styles.m}`}>
          <span>Logic in motion</span>
          <span className={styles.live}>
            <i aria-hidden="true" />
            <span ref={statusRef} className={styles.st}>
              STATE: TRAVERSE
            </span>
          </span>
        </div>
        <h2 className={styles.heroHeading}>See every state transition.</h2>
      </div>
    </section>
  );
}
