/* مجسّم eazyBIM التفاعلي: فيلا مودرن من دورين وسطح (مستوحاة من مبنى الشعار)
   طبقات: المعماري · الإنشائي · السباكة · الكهرباء · التكييف — وأدوار: الأرضي · الأول · السطح
   كل عنصر يعرف نوعه وطوله وحجمه، فأرقام كل طبقة تُحسب من النموذج نفسه (مثل المنصة).
   يعتمد على three.js r158 (UMD). */
(function () {
  "use strict";
  var canvas = document.getElementById("house3d");
  if (!canvas) return;
  var fallback = document.getElementById("viewerFallback");

  function boot() {
    if (!window.THREE) { fallback.classList.add("show"); return; }
    try { init(); } catch (e) { console.error(e); fallback.classList.add("show"); }
  }
  if (window.THREE) boot(); else window.addEventListener("load", boot);

  function init() {
    var T = window.THREE;
    var stage = document.getElementById("stage");
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(32, 1, 0.5, 300);

    scene.add(new T.HemisphereLight(0xffffff, 0xb9c8d6, 1.35));
    var sun = new T.DirectionalLight(0xfff6e8, 2.4);
    sun.position.set(14, 26, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 80;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun);
    var fill = new T.DirectionalLight(0xcfe8ff, 0.55); fill.position.set(-16, 10, -12); scene.add(fill);

    /* ---------- المواد (نسخة لكل طبقة×دور حتى نتحكم بشفافيتها) ---------- */
    var BASE = {
      wall:    { color: 0xf8fafc, roughness: 0.82 },
      wall2:   { color: 0xe4e9ef, roughness: 0.85 },
      glass:   { color: 0x9fd3ee, roughness: 0.06, metalness: 0.15, opacity: 0.38 },
      frame:   { color: 0x23303f, roughness: 0.5, metalness: 0.3 },
      wood:    { color: 0xb98a5e, roughness: 0.7 },
      slab:    { color: 0xeef2f6, roughness: 0.9 },
      conc:    { color: 0xa9b3bf, roughness: 0.92 },
      foot:    { color: 0x8794a3, roughness: 0.95 },
      stair:   { color: 0xdde3ea, roughness: 0.8 },
      grass:   { color: 0xc4dcb6, roughness: 1 },
      pave:    { color: 0xe7eaee, roughness: 0.95 },
      water:   { color: 0x5fd0ec, roughness: 0.05, metalness: 0.1, opacity: 0.85 },
      fence:   { color: 0xf1f3f5, roughness: 0.9 },
      trunk:   { color: 0x8a6a4f, roughness: 0.9 },
      leaf:    { color: 0x9cc59a, roughness: 0.9, flatShading: true },
      cold:    { color: 0x22c3e0, roughness: 0.3, emissive: 0x22c3e0, emissiveIntensity: 0.45 },
      hot:     { color: 0xff7a59, roughness: 0.3, emissive: 0xff5a30, emissiveIntensity: 0.4 },
      drain:   { color: 0x5b6b7d, roughness: 0.5, emissive: 0x1b2633, emissiveIntensity: 0.3 },
      fixture: { color: 0xffffff, roughness: 0.3 },
      tank:    { color: 0xe9f3f8, roughness: 0.4 },
      cond:    { color: 0xf4b400, roughness: 0.35, emissive: 0xf4a000, emissiveIntensity: 0.5 },
      light:   { color: 0xfff3c4, roughness: 0.3, emissive: 0xffd45a, emissiveIntensity: 1.4 },
      panel:   { color: 0x2b3746, roughness: 0.5, metalness: 0.4 },
      outlet:  { color: 0xffffff, roughness: 0.4, emissive: 0xf4b400, emissiveIntensity: 0.25 },
      duct:    { color: 0x8fa6ff, roughness: 0.4, metalness: 0.3, emissive: 0x3a55ff, emissiveIntensity: 0.3 },
      diff:    { color: 0xe8edff, roughness: 0.4 },
      acunit:  { color: 0xf3f5f8, roughness: 0.5 },
      fan:     { color: 0x3a4656, roughness: 0.6 },
      copper:  { color: 0xc8794a, roughness: 0.35, metalness: 0.6 }
    };
    var groups = {};       // key layer|floor -> {mats:[], edges:[], meshes:[], f:current, t:target}
    var matCache = {};
    function grp(layer, floor) {
      var k = layer + "|" + floor;
      if (!groups[k]) groups[k] = { layer: layer, floor: floor, mats: [], edgeMat: null, meshes: [], f: 0, t: 0 };
      return groups[k];
    }
    function mat(kind, layer, floor) {
      var k = kind + "|" + layer + "|" + floor;
      if (matCache[k]) return matCache[k];
      var b = BASE[kind], o = {};
      for (var p in b) if (p !== "opacity") o[p] = b[p];
      var m = new T.MeshStandardMaterial(o);
      m.userData.baseOpacity = b.opacity == null ? 1 : b.opacity;
      m.transparent = m.userData.baseOpacity < 1;
      m.opacity = m.userData.baseOpacity;
      if (m.transparent) m.depthWrite = false;
      grp(layer, floor).mats.push(m);
      matCache[k] = m;
      return m;
    }
    function edgeMat(layer, floor) {
      var g = grp(layer, floor);
      if (!g.edgeMat) { g.edgeMat = new T.LineBasicMaterial({ color: 0x0e223c, transparent: true, opacity: 0.26, depthWrite: false }); }
      return g.edgeMat;
    }

    /* ---------- السجل: كل عنصر بكمياته ---------- */
    var registry = [];   // {layer, floor, kind, qty}
    function reg(layer, floor, kind, qty) { registry.push({ layer: layer, floor: floor, kind: kind, qty: qty }); }

    var floorGroups = [new T.Group(), new T.Group(), new T.Group()];
    var siteGroup = new T.Group();
    floorGroups.forEach(function (g) { scene.add(g); });
    scene.add(siteGroup);
    var pickables = [];

    function parentFor(floor) { return floor === "site" ? siteGroup : floorGroups[floor]; }

    // صندوق محوري
    function box(o) {
      var geo = new T.BoxGeometry(o.w, o.h, o.d);
      var floorKey = o.floor;
      var m = new T.Mesh(geo, mat(o.mat, o.layer, floorKey));
      m.position.set(o.x, o.y, o.z);
      if (o.ry) m.rotation.y = o.ry;
      m.castShadow = o.shadow !== false; m.receiveShadow = true;
      m.userData = { layer: o.layer, floor: floorKey, label: o.label || "", sub: o.sub || "" };
      parentFor(floorKey).add(m);
      grp(o.layer, floorKey).meshes.push(m);
      if (o.edges !== false) {
        var e = new T.LineSegments(new T.EdgesGeometry(geo, 25), edgeMat(o.layer, floorKey));
        m.add(e); m.userData.edge = e;
      }
      if (o.label) pickables.push(m);
      if (o.mat === "conc" || o.mat === "foot" || (o.mat === "slab" && o.layer === "slab")) reg("struct", floorKey, "conc", o.w * o.h * o.d);
      return m;
    }
    function cyl(o) {
      var geo = new T.CylinderGeometry(o.r, o.r2 == null ? o.r : o.r2, o.h, o.seg || 20);
      var m = new T.Mesh(geo, mat(o.mat, o.layer, o.floor));
      m.position.set(o.x, o.y, o.z);
      if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
      m.castShadow = o.shadow !== false; m.receiveShadow = true;
      m.userData = { layer: o.layer, floor: o.floor, label: o.label || "", sub: o.sub || "" };
      parentFor(o.floor).add(m);
      grp(o.layer, o.floor).meshes.push(m);
      if (o.edges) { var e = new T.LineSegments(new T.EdgesGeometry(geo, 30), edgeMat(o.layer, o.floor)); m.add(e); m.userData.edge = e; }
      if (o.label) pickables.push(m);
      return m;
    }
    // مسار أنابيب/مواسير متعامد: يرجع الطول بالمتر
    var UP = new T.Vector3(0, 1, 0);
    function pipe(points, r, kind, layer, floor, label, sub) {
      var len = 0; r = r * 1.9;   // سماكة عرض أوضح من المقاس الحقيقي حتى تُقرأ من بعيد
      for (var i = 0; i < points.length - 1; i++) {
        var a = new T.Vector3().fromArray(points[i]), b = new T.Vector3().fromArray(points[i + 1]);
        var d = new T.Vector3().subVectors(b, a), L = d.length();
        if (L < 0.001) continue;
        len += L;
        var geo = new T.CylinderGeometry(r, r, L, 10);
        var m = new T.Mesh(geo, mat(kind, layer, floor));
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(UP, d.normalize());
        m.castShadow = false;
        m.userData = { layer: layer, floor: floor, label: label, sub: sub };
        parentFor(floor).add(m); grp(layer, floor).meshes.push(m); pickables.push(m);
        reg(layer, floor, kind, L);
        if (i > 0) {
          var j = new T.Mesh(new T.SphereGeometry(r * 1.25, 10, 8), mat(kind, layer, floor));
          j.position.copy(a); parentFor(floor).add(j); grp(layer, floor).meshes.push(j);
        }
      }
      return len;
    }
    // مجرى هواء مستطيل بين نقطتين على محور واحد
    function duct(a, b, w, h, floor) {
      var dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), dz = Math.abs(b[2] - a[2]);
      var L = dx + dy + dz;
      var sx = dx > 0.001 ? L : w, sy = dy > 0.001 ? L : h, sz = dz > 0.001 ? L : w;
      box({ w: sx, h: sy, d: sz, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, mat: "duct", layer: "hvac", floor: floor, label: "مجرى هواء", sub: Math.round(w * 100) + "×" + Math.round(h * 100) + " سم · " + L.toFixed(1) + " م", shadow: false });
      reg("hvac", floor, "duct", L);
      return L;
    }

    /* ---------- المعماري ---------- */
    var H = 3.4, SLAB = 0.3, HW = H - SLAB, TW = 0.25;
    var FLN = ["الأرضي", "الأول", "السطح"];
    var counts = { win: [0, 0, 0], door: [0, 0, 0], area: [0, 0, 0] };

    // واجهة على ضلع محوري. axis: 'x' (الضلع يمشي على x عند z ثابت) أو 'z'
    function facade(floor, y0, axis, fixed, from, to, out, pattern) {
      var s = from, dir = to > from ? 1 : -1;
      pattern.forEach(function (seg) {
        var type = seg[0], L = seg[1];
        var c = s + dir * L / 2;
        s += dir * L;
        var inset = fixed - out * TW / 2;   // منتصف سماكة الجدار
        function P(along, y, off) { off = off || 0; return axis === "x" ? { x: along, y: y, z: inset + out * off } : { x: inset + out * off, y: y, z: along }; }
        function B(along, y, len, h, thick, kind, off, label, sub, layer) {
          var p = P(along, y, off);
          return box({ w: axis === "x" ? len : thick, h: h, d: axis === "x" ? thick : len, x: p.x, y: p.y, z: p.z, mat: kind, layer: layer || "arch", floor: floor, label: label, sub: sub });
        }
        if (type === "w") {
          B(c, y0 + HW / 2, L, HW, TW, "wall", 0, "جدار خارجي", "بلوك معزول · سماكة 25 سم · " + L.toFixed(1) + " م");
        } else if (type === "g" || type === "fin") {
          B(c, y0 + HW / 2, L, HW, 0.05, "glass", 0, type === "fin" ? "واجهة زجاجية بكاسرات" : "واجهة زجاجية", "ارتفاع " + HW.toFixed(1) + " م · عرض " + L.toFixed(1) + " م");
          B(c, y0 + 0.04, L, 0.08, 0.12, "frame", 0); B(c, y0 + HW - 0.04, L, 0.08, 0.12, "frame", 0);
          var n = Math.max(1, Math.round(L / 1.3));
          for (var i = 0; i <= n; i++) B(s - dir * L + dir * (L * i / n), y0 + HW / 2, 0.07, HW, 0.12, "frame", 0);
          if (type === "fin") {
            var m = Math.floor(L / 0.38);
            for (var f = 0; f < m; f++) B(s - dir * L + dir * (0.19 + f * L / m), y0 + HW / 2, 0.08, HW + 0.3, 0.32, "wood", 0.32, "كاسرات شمس عمودية", "خشب معالج · " + m + " كاسرة");
          }
          counts.win[floor]++;
        } else if (type === "win") {
          var sill = 0.95, wh = 1.55;
          B(c, y0 + sill / 2, L, sill, TW, "wall", 0, "جدار خارجي", "بلوك معزول · سماكة 25 سم");
          B(c, y0 + sill + wh + (HW - sill - wh) / 2, L, HW - sill - wh, TW, "wall", 0);
          B(c, y0 + sill + wh / 2, L, wh, 0.05, "glass", 0, "نافذة", L.toFixed(1) + " × " + wh.toFixed(2) + " م");
          B(c, y0 + sill + 0.03, L, 0.06, 0.16, "frame", 0); B(c, y0 + sill + wh - 0.03, L, 0.06, 0.16, "frame", 0);
          B(s - dir * L + dir * 0.03, y0 + sill + wh / 2, 0.06, wh, 0.16, "frame", 0); B(s - dir * 0.03, y0 + sill + wh / 2, 0.06, wh, 0.16, "frame", 0);
          counts.win[floor]++;
        } else if (type === "d") {
          var dh = 2.6;
          B(c, y0 + dh / 2, L, dh, 0.1, "wood", 0.02, "باب المدخل الرئيسي", L.toFixed(1) + " × " + dh.toFixed(1) + " م");
          B(c, y0 + dh + (HW - dh) / 2, L, HW - dh, 0.05, "glass", 0);
          B(c, y0 + dh + 0.03, L, 0.06, 0.14, "frame", 0);
          counts.door[floor]++;
        }
      });
    }
    function partition(floor, y0, axis, fixed, from, to, doorAt) {
      var L = Math.abs(to - from), t = 0.12, dw = 0.95, dh = 2.25;
      function seg(a, b, y, h, kind, label) {
        var len = Math.abs(b - a); if (len < 0.01) return;
        var mid = (a + b) / 2;
        box({ w: axis === "x" ? len : t, h: h, d: axis === "x" ? t : len, x: axis === "x" ? mid : fixed, y: y, z: axis === "x" ? fixed : mid, mat: kind, layer: "arch", floor: floor, label: label, sub: label ? "سماكة 12 سم · " + len.toFixed(1) + " م" : "" });
      }
      var lo = Math.min(from, to), hi = Math.max(from, to);
      if (doorAt == null) { seg(lo, hi, y0 + HW / 2, HW, "wall2", "جدار داخلي"); return; }
      var dc = lo + L * doorAt;
      seg(lo, dc - dw / 2, y0 + HW / 2, HW, "wall2", "جدار داخلي");
      seg(dc + dw / 2, hi, y0 + HW / 2, HW, "wall2", "جدار داخلي");
      seg(dc - dw / 2, dc + dw / 2, y0 + dh + (HW - dh) / 2, HW - dh, "wall2");
      box({ w: axis === "x" ? dw - 0.06 : 0.05, h: dh, d: axis === "x" ? 0.05 : dw - 0.06, x: axis === "x" ? dc : fixed + 0.03, y: y0 + dh / 2, z: axis === "x" ? fixed + 0.03 : dc, mat: "wood", layer: "arch", floor: floor, label: "باب داخلي", sub: "90 × 225 سم" });
      counts.door[floor]++;
    }

    // الدور الأرضي: 14×9 م
    var G = { x0: -7, x1: 7, z0: -4.5, z1: 4.5 };
    // الدور الأول: 13×10 م، بروز (كابولي) متر من الأمام ومتر من اليمين
    var F = { x0: -5, x1: 8, z0: -4.5, z1: 5.5 };
    counts.area[0] = (G.x1 - G.x0) * (G.z1 - G.z0);
    counts.area[1] = (F.x1 - F.x0) * (F.z1 - F.z0);

    facade(0, 0, "x", G.z1, G.x0, G.x1, 1, [["w", 1.4], ["win", 2.6], ["w", 0.8], ["d", 1.6], ["w", 0.6], ["g", 5.6], ["w", 1.4]]);
    facade(0, 0, "x", G.z0, G.x0, G.x1, -1, [["w", 1.5], ["win", 2], ["w", 2.5], ["win", 2], ["w", 2], ["win", 1.6], ["w", 2.4]]);
    facade(0, 0, "z", G.x0, G.z0, G.z1, -1, [["w", 2.2], ["win", 2.2], ["w", 1.4], ["win", 1.6], ["w", 1.6]]);
    facade(0, 0, "z", G.x1, G.z0, G.z1, 1, [["w", 1.5], ["g", 6], ["w", 1.5]]);
    partition(0, 0, "z", -1.5, G.z0 + TW, 0.4, 0.75);
    partition(0, 0, "x", 0.4, G.x0 + TW, -1.5, 0.55);
    partition(0, 0, "z", 3.6, G.z0 + TW, -1, 0.5);
    partition(0, 0, "x", -1, 3.6, G.x1 - TW, 0.5);

    facade(1, H, "x", F.z1, F.x0, F.x1, 1, [["w", 0.8], ["fin", 5.2], ["w", 0.8], ["g", 4.6], ["w", 1.6]]);
    facade(1, H, "x", F.z0, F.x0, F.x1, -1, [["w", 1.6], ["win", 2], ["w", 2.4], ["win", 2], ["w", 1.4], ["win", 1.4], ["w", 2.2]]);
    facade(1, H, "z", F.x0, F.z0, F.z1, -1, [["w", 2.4], ["g", 3.2], ["w", 1.2], ["win", 1.8], ["w", 1.4]]);
    facade(1, H, "z", F.x1, F.z0, F.z1, 1, [["w", 1.2], ["win", 2], ["w", 1.6], ["fin", 3.6], ["w", 1.6]]);
    partition(1, H, "z", 1.5, F.z0 + TW, F.z1 - TW, 0.45);
    partition(1, H, "x", 0.6, F.x0 + TW, 1.5, 0.62);
    partition(1, H, "z", 4.6, F.z0 + TW, 0.6, 0.5);
    partition(1, H, "x", 0.6, 4.6, F.x1 - TW, 0.3);
    partition(1, H, "x", -1.6, 4.6, F.x1 - TW, 0.5);

    // الدرج (U) بين الأرضي والأول
    (function () {
      var n = 10, rise = H / 2 / n, tread = 0.26;
      for (var i = 0; i < n; i++) {
        box({ w: 0.95, h: rise, d: tread, x: -4.3, y: rise * (i + 0.5), z: -4.1 + tread * i, mat: "stair", layer: "arch", floor: 0, label: "درج خرساني", sub: "قائمة 17 سم · نائمة 26 سم", edges: true });
        box({ w: 0.95, h: rise, d: tread, x: -3.3, y: H / 2 + rise * (i + 0.5), z: -4.1 + tread * (n - 1 - i), mat: "stair", layer: "arch", floor: 0, edges: true });
      }
      box({ w: 2.0, h: 0.15, d: 1.0, x: -3.8, y: H / 2 - 0.07, z: -4.1 + tread * n + 0.4, mat: "stair", layer: "arch", floor: 0, label: "بسطة الدرج" });
    })();
    // درابزين زجاجي للتراس (فوق الأرضي على يسار الدور الأول)
    [[ "z", G.x0 + 0.05, G.z0, G.z1], ["x", G.z1 - 0.05, G.x0, F.x0], ["x", G.z0 + 0.05, G.x0, F.x0]].forEach(function (r) {
      var len = Math.abs(r[3] - r[2]), mid = (r[2] + r[3]) / 2;
      box({ w: r[0] === "x" ? len : 0.04, h: 1.05, d: r[0] === "x" ? 0.04 : len, x: r[0] === "x" ? mid : r[1], y: H + 0.52, z: r[0] === "x" ? r[1] : mid, mat: "glass", layer: "arch", floor: 1, label: "درابزين زجاجي للتراس", sub: "ارتفاع 105 سم" });
    });
    // السطح: دروة وغرفة الدرج
    var RY = 2 * H;
    [["x", F.z1, F.x0, F.x1, 1], ["x", F.z0, F.x0, F.x1, -1], ["z", F.x0, F.z0, F.z1, -1], ["z", F.x1, F.z0, F.z1, 1]].forEach(function (r) {
      var len = Math.abs(r[3] - r[2]), mid = (r[2] + r[3]) / 2, inset = r[1] - r[4] * 0.1;
      box({ w: r[0] === "x" ? len : 0.2, h: 1.0, d: r[0] === "x" ? 0.2 : len, x: r[0] === "x" ? mid : inset, y: RY + 0.5, z: r[0] === "x" ? inset : mid, mat: "wall", layer: "arch", floor: 2, label: "دروة السطح", sub: "ارتفاع 100 سم" });
    });
    box({ w: 2.8, h: 2.8, d: 3.0, x: -3.4, y: RY + 1.4, z: -3.0, mat: "wall", layer: "arch", floor: 2, label: "غرفة الدرج على السطح", sub: "2.8 × 3.0 م" });
    box({ w: 3.1, h: 0.18, d: 3.3, x: -3.4, y: RY + 2.89, z: -3.0, mat: "slab", layer: "arch", floor: 2 });
    box({ w: 0.95, h: 2.2, d: 0.06, x: -3.4, y: RY + 1.1, z: -1.47, mat: "wood", layer: "arch", floor: 2, label: "باب السطح" });
    counts.door[2]++;
    counts.area[2] = 2.8 * 3.0;

    /* ---------- الإنشائي ---------- */
    var concrete = 0, colN = 0, beamLen = 0;
    var C_W = 0.3, C_D = 0.6, BW = 0.3, BD = 0.6;
    var GX = [-7, -3.5, 0, 3.5, 7], GZ = [-4.5, 0, 4.5];
    function clampIn(v, lo, hi) { return Math.min(hi - C_W / 2 - 0.02, Math.max(lo + C_W / 2 + 0.02, v)); }
    var cid = 0;
    // قواعد وأعمدة الأرضي
    GX.forEach(function (x) {
      GZ.forEach(function (z) {
        var cx = clampIn(x, G.x0, G.x1), cz = clampIn(z, G.z0, G.z1);
        cid++;
        box({ w: 1.7, h: 0.5, d: 1.7, x: cx, y: -1.35, z: cz, mat: "foot", layer: "struct", floor: 0, label: "قاعدة منفصلة F-" + pad(cid), sub: "170 × 170 × 50 سم" });
        concrete += 1.7 * 1.7 * 0.5;
        box({ w: C_W, h: 1.0, d: C_D, x: cx, y: -0.6, z: cz, mat: "conc", layer: "struct", floor: 0, label: "رقبة عمود", sub: "30 × 60 سم" });
        box({ w: C_W, h: HW, d: C_D, x: cx, y: HW / 2, z: cz, mat: "conc", layer: "struct", floor: 0, label: "عمود C-" + pad(cid), sub: "30 × 60 سم · الدور الأرضي" });
        concrete += C_W * C_D * (HW + 1.0); colN++;
        reg("struct", 0, "col", 1);
      });
    });
    // ميدات
    GZ.forEach(function (z) { var cz = clampIn(z, G.z0, G.z1); box({ w: G.x1 - G.x0, h: 0.5, d: 0.3, x: 0, y: -0.55, z: cz, mat: "foot", layer: "struct", floor: 0, label: "ميدة أرضية", sub: "30 × 50 سم · " + (G.x1 - G.x0) + " م" }); beamLen += 14; concrete += 14 * 0.15; reg("struct", 0, "beam", 14); });
    GX.forEach(function (x) { var cx = clampIn(x, G.x0, G.x1); box({ w: 0.3, h: 0.5, d: G.z1 - G.z0, x: cx, y: -0.55, z: 0, mat: "foot", layer: "struct", floor: 0, label: "ميدة أرضية", sub: "30 × 50 سم · 9 م" }); beamLen += 9; concrete += 9 * 0.15; reg("struct", 0, "beam", 9); });
    // أعمدة الأول (على نفس المحاور فقط — البروز يحمله كابولي)
    GX.forEach(function (x) {
      if (x < F.x0 || x > F.x1) return;
      GZ.forEach(function (z) {
        var cx = clampIn(x, F.x0, F.x1), cz = clampIn(z, F.z0, F.z1);
        cid++;
        box({ w: C_W, h: HW, d: C_D, x: cx, y: H + HW / 2, z: cz, mat: "conc", layer: "struct", floor: 1, label: "عمود C-" + pad(cid), sub: "30 × 60 سم · الدور الأول" });
        concrete += C_W * C_D * HW; colN++; reg("struct", 1, "col", 1);
      });
    });
    // كمرات تحت بلاطة الأول وبلاطة السطح
    function beams(floor, yTop, ext, xs, zs, tag) {
      xs.forEach(function (x) {
        var cx = Math.min(ext.x1 - BW / 2, Math.max(ext.x0 + BW / 2, x)), L = ext.z1 - ext.z0;
        box({ w: BW, h: BD, d: L, x: cx, y: yTop - BD / 2, z: (ext.z0 + ext.z1) / 2, mat: "conc", layer: "struct", floor: floor, label: "كمرة " + tag, sub: "30 × 60 سم · " + L.toFixed(1) + " م" });
        beamLen += L; concrete += BW * BD * L; reg("struct", floor, "beam", L);
      });
      zs.forEach(function (z) {
        var cz = Math.min(ext.z1 - BW / 2, Math.max(ext.z0 + BW / 2, z)), L = ext.x1 - ext.x0;
        box({ w: L, h: BD, d: BW, x: (ext.x0 + ext.x1) / 2, y: yTop - BD / 2, z: cz, mat: "conc", layer: "struct", floor: floor, label: z === ext.z1 ? "كمرة كابولي (البروز)" : "كمرة " + tag, sub: "30 × 60 سم · " + L.toFixed(1) + " م" });
        beamLen += L; concrete += BW * BD * L; reg("struct", floor, "beam", L);
      });
    }
    var S1 = { x0: G.x0, x1: F.x1, z0: G.z0, z1: F.z1 };
    beams(1, H - SLAB, S1, [-7, -3.5, 0, 3.5, 7, 8], [-4.5, 0, 4.5, 5.5], "الدور الأول");
    beams(2, RY - SLAB, F, [-5, -3.5, 0, 3.5, 7, 8], [-4.5, 0, 4.5, 5.5], "السطح");
    // البلاطات
    function slab(floor, y, ext, label) {
      var w = ext.x1 - ext.x0, d = ext.z1 - ext.z0;
      box({ w: w, h: SLAB, d: d, x: (ext.x0 + ext.x1) / 2, y: y - SLAB / 2, z: (ext.z0 + ext.z1) / 2, mat: "slab", layer: "slab", floor: floor, label: label, sub: "خرسانة مسلحة · 30 سم · " + (w * d).toFixed(0) + " م²" });
      concrete += w * d * SLAB;
    }
    slab(0, 0, G, "بلاطة أرضية");
    slab(1, H, S1, "بلاطة الدور الأول");
    slab(2, RY, F, "بلاطة السطح");

    /* ---------- السباكة ---------- */
    var cold = 0, hot = 0, drn = 0, fixN = 0;
    var C = "تغذية مياه باردة", Hh = "تغذية مياه حارة", D = "صرف صحي";
    // خزانات السطح
    [5.2, 6.8].forEach(function (x, i) {
      box({ w: 1.3, h: 0.4, d: 1.3, x: x, y: RY + 0.2, z: -3.2, mat: "frame", layer: "plumb", floor: 2 });
      cyl({ r: 0.6, h: 1.5, x: x, y: RY + 1.15, z: -3.2, mat: "tank", layer: "plumb", floor: 2, label: "خزان مياه علوي", sub: "2,000 لتر", edges: true });
    });
    reg("plumb", 2, "tank", 2);
    cold += pipe([[5.2, RY + 0.45, -3.2], [5.2, RY + 0.35, -3.9], [6.6, RY + 0.35, -3.9], [6.6, 0.3, -3.9]], 0.045, "cold", "plumb", 1, C, "صاعد رئيسي · 32 مم");
    // الأرضي
    cold += pipe([[6.6, 2.85, -3.9], [4.1, 2.85, -3.9], [4.1, 0.55, -3.9]], 0.035, "cold", "plumb", 0, C, "25 مم · دورة مياه الأرضي");
    cold += pipe([[5.2, 2.85, -3.9], [5.2, 0.9, -3.9]], 0.03, "cold", "plumb", 0, C, "20 مم · مغسلة");
    cold += pipe([[4.1, 2.85, -3.9], [0.6, 2.85, -3.9], [0.6, 0.95, -3.9]], 0.035, "cold", "plumb", 0, C, "25 مم · المطبخ");
    cyl({ r: 0.22, h: 0.75, x: 6.3, y: 2.3, z: -2.2, mat: "tank", layer: "plumb", floor: 0, label: "سخان مياه", sub: "50 لتر", edges: true });
    hot += pipe([[6.3, 1.9, -2.2], [6.3, 1.9, -3.75], [5.35, 1.9, -3.75], [5.35, 0.9, -3.75]], 0.03, "hot", "plumb", 0, Hh, "20 مم · مغسلة");
    hot += pipe([[6.3, 1.9, -3.75], [6.3, 1.9, -3.95], [0.8, 1.9, -3.95], [0.8, 0.95, -3.95]], 0.03, "hot", "plumb", 0, Hh, "20 مم · المطبخ");
    fix(0, 4.1, -3.95, "wc"); fix(0, 5.25, -4.1, "sink"); fix(0, 0.7, -4.05, "ksink");
    // الأول
    cold += pipe([[6.6, 6.25, -3.9], [5.2, 6.25, -3.9], [5.2, 3.95, -3.9]], 0.035, "cold", "plumb", 1, C, "25 مم · حمام 1");
    cold += pipe([[6.6, 6.25, -3.9], [7.4, 6.25, -3.9], [7.4, 6.25, -0.4], [7.4, 4.3, -0.4]], 0.035, "cold", "plumb", 1, C, "25 مم · حمام 2");
    cyl({ r: 0.22, h: 0.75, x: 6.4, y: H + 2.3, z: -1.95, mat: "tank", layer: "plumb", floor: 1, label: "سخان مياه", sub: "50 لتر", edges: true });
    hot += pipe([[6.4, H + 1.9, -1.95], [6.0, H + 1.9, -1.95], [6.0, H + 1.9, -4.0], [6.0, H + 0.9, -4.0]], 0.03, "hot", "plumb", 1, Hh, "20 مم · مغسلة حمام 1");
    hot += pipe([[6.4, H + 1.9, -1.95], [6.9, H + 1.9, -1.95], [6.9, H + 1.9, -0.6], [6.9, H + 0.9, -0.6]], 0.03, "hot", "plumb", 1, Hh, "20 مم · مغسلة حمام 2");
    fix(1, 5.2, -3.95, "wc"); fix(1, 6.0, -4.1, "sink"); fix(1, 7.4, -0.35, "shower"); fix(1, 6.9, -0.25, "sink");
    // الصرف
    drn += pipe([[7.0, RY - 0.2, -4.15], [7.0, -0.95, -4.15], [7.0, -0.95, -7.0]], 0.06, "drain", "plumb", 1, D, "عمود صرف · 110 مم");
    drn += pipe([[5.2, H - 0.12, -3.95], [5.2, H - 0.12, -4.15], [7.0, H - 0.12, -4.15]], 0.05, "drain", "plumb", 1, D, "100 مم · حمام 1");
    drn += pipe([[7.4, H - 0.12, -0.35], [7.4, H - 0.12, -4.15], [7.0, H - 0.12, -4.15]], 0.05, "drain", "plumb", 1, D, "100 مم · حمام 2");
    drn += pipe([[4.1, -0.18, -3.95], [4.1, -0.18, -4.15], [7.0, -0.18, -4.15]], 0.05, "drain", "plumb", 0, D, "100 مم · الأرضي");
    drn += pipe([[0.7, -0.18, -4.05], [0.7, -0.18, -4.3], [7.0, -0.45, -4.3]], 0.04, "drain", "plumb", 0, D, "75 مم · المطبخ");
    box({ w: 0.9, h: 0.7, d: 0.9, x: 7.0, y: -0.75, z: -7.3, mat: "drain", layer: "plumb", floor: 0, label: "غرفة تفتيش", sub: "90 × 90 سم" });
    function fix(floor, x, z, type) {
      var y0 = floor * H;
      if (type === "wc") box({ w: 0.42, h: 0.45, d: 0.62, x: x, y: y0 + 0.23, z: z + 0.2, mat: "fixture", layer: "plumb", floor: floor, label: "كرسي إفرنجي", sub: "نقطة صحية" });
      if (type === "sink") box({ w: 0.55, h: 0.16, d: 0.42, x: x, y: y0 + 0.85, z: z + 0.15, mat: "fixture", layer: "plumb", floor: floor, label: "مغسلة", sub: "نقطة صحية" });
      if (type === "ksink") box({ w: 0.85, h: 0.2, d: 0.5, x: x, y: y0 + 0.9, z: z + 0.2, mat: "fixture", layer: "plumb", floor: floor, label: "حوض مطبخ", sub: "نقطة صحية" });
      if (type === "shower") box({ w: 0.9, h: 0.06, d: 0.9, x: x - 0.2, y: y0 + 0.04, z: z + 0.1, mat: "fixture", layer: "plumb", floor: floor, label: "أرضية دش", sub: "نقطة صحية" });
      fixN++; reg("plumb", floor, "fix", 1);
    }

    /* ---------- الكهرباء ---------- */
    var condL = 0, lightsN = [0, 0, 0], outletsN = [0, 0, 0];
    var E = "ماسورة تمديد كهرباء";
    box({ w: 0.12, h: 0.8, d: 0.55, x: G.x0 + TW + 0.06, y: 1.7, z: 1.6, mat: "panel", layer: "elec", floor: 0, label: "لوحة التوزيع الرئيسية DB", sub: "3 فاز · 24 دائرة" });
    box({ w: 0.1, h: 0.6, d: 0.45, x: F.x0 + TW + 0.05, y: H + 1.7, z: 1.4, mat: "panel", layer: "elec", floor: 1, label: "لوحة فرعية SDB", sub: "الدور الأول · 12 دائرة" });
    condL += pipe([[-11, -0.6, 1.6], [G.x0 + 0.1, -0.6, 1.6], [G.x0 + 0.1, 1.3, 1.6]], 0.04, "cond", "elec", 0, "كابل التغذية الرئيسي", "من عداد الكهرباء");
    function lights(floor, y, pts, trunkZ, fromX) {
      pts.forEach(function (p) {
        cyl({ r: 0.26, h: 0.06, x: p[0], y: y - 0.04, z: p[1], mat: "light", layer: "elec", floor: floor, label: "نقطة إنارة", sub: "سبوت LED · " + FLN[floor], seg: 24 });
        condL += pipe([[p[0], y - 0.08, trunkZ], [p[0], y - 0.08, p[1]]], 0.022, "cond", "elec", floor, E, "20 مم · إنارة");
        lightsN[floor]++; reg("elec", floor, "light", 1);
      });
    }
    function outlets(floor, pts, yC) {
      pts.forEach(function (p) {
        box({ w: p[2] === "x" ? 0.06 : 0.24, h: 0.24, d: p[2] === "x" ? 0.24 : 0.06, x: p[0], y: floor * H + 0.4, z: p[1], mat: "outlet", layer: "elec", floor: floor, label: "فيش كهرباء", sub: "13 أمبير · " + FLN[floor], shadow: false });
        condL += pipe([[p[0], yC, p[1]], [p[0], floor * H + 0.48, p[1]]], 0.018, "cond", "elec", floor, E, "20 مم · أفياش");
        outletsN[floor]++; reg("elec", floor, "outlet", 1);
      });
    }
    // الأرضي
    var y0c = HW - 0.1;
    condL += pipe([[G.x0 + 0.1, 1.7, 1.6], [G.x0 + 0.1, y0c, 1.6], [6.6, y0c, 1.6]], 0.03, "cond", "elec", 0, E, "25 مم · الخط الرئيسي");
    condL += pipe([[-4.2, y0c, 1.6], [-4.2, y0c, -2.5], [6.6, y0c, -2.5]], 0.03, "cond", "elec", 0, E, "25 مم · الخط الخلفي");
    lights(0, HW, [[-5.4, 2.8], [-3.0, 2.8], [0.4, 3.0], [2.8, 3.0], [5.2, 3.0]], 1.6);
    lights(0, HW, [[-0.2, -2.6], [1.9, -2.6], [5.3, -2.7]], -2.5);
    outlets(0, [[-6.72, 3.4, "x"], [-6.72, -0.6, "x"], [-1.62, 2.6, "x"], [6.72, 3.6, "x"], [2.2, 4.22, "z"], [-3.5, 4.22, "z"], [0.6, -4.22, "z"], [2.4, -4.22, "z"], [-5.8, -1.0, "x"]], y0c);
    // الأول
    var y1c = H + HW - 0.1;
    condL += pipe([[F.x0 + 0.1, H + 1.7, 1.4], [F.x0 + 0.1, y1c, 1.4], [7.6, y1c, 1.4]], 0.03, "cond", "elec", 1, E, "25 مم · الخط الرئيسي");
    condL += pipe([[-0.8, y1c, 1.4], [-0.8, y1c, -2.6], [7.6, y1c, -2.6]], 0.03, "cond", "elec", 1, E, "25 مم · الخط الخلفي");
    condL += pipe([[G.x0 + 0.1, y0c, 1.6], [G.x0 + 0.1, y0c + 0.25, 1.6], [F.x0 + 0.1, y0c + 0.25, 1.6], [F.x0 + 0.1, H + 1.4, 1.6]], 0.03, "cond", "elec", 1, "صاعد كهرباء", "إلى اللوحة الفرعية");
    lights(1, H + HW, [[-3.4, 3.6], [-0.8, 3.6], [3.0, 3.6], [6.3, 3.6]], 1.4);
    lights(1, H + HW, [[-3.4, -2.6], [0.2, -2.6], [3.0, -2.6], [6.3, -3.0], [6.3, -0.5]], -2.6);
    outlets(1, [[-4.72, 4.0, "x"], [-4.72, -2.0, "x"], [1.38, 3.2, "x"], [7.72, 2.4, "x"], [3.2, 5.22, "z"], [-2.4, -4.22, "z"], [3.0, -4.22, "z"]], y1c);
    // السطح: تغذية الوحدات الخارجية
    condL += pipe([[-0.8, y1c, 1.4], [-0.8, RY + 0.6, 1.4], [3.0, RY + 0.6, 1.4], [3.0, RY + 0.6, 3.6]], 0.03, "cond", "elec", 2, E, "32 مم · وحدات التكييف");

    /* ---------- التكييف ---------- */
    var ductL = 0, diffN = 0, unitsN = 0;
    [1.6, 3.1, 4.6].forEach(function (x) {
      box({ w: 1.0, h: 0.85, d: 0.45, x: x, y: RY + 0.45, z: 4.4, mat: "acunit", layer: "hvac", floor: 2, label: "وحدة تكييف خارجية", sub: "24,000 وحدة حرارية" });
      cyl({ r: 0.3, h: 0.04, x: x - 0.1, y: RY + 0.45, z: 4.64, rx: Math.PI / 2, mat: "fan", layer: "hvac", floor: 2, seg: 24 });
      unitsN++; reg("hvac", 2, "unit", 1);
    });
    pipe([[3.1, RY + 0.3, 4.1], [3.1, RY + 0.3, 2.6], [2.6, RY + 0.3, 2.6], [2.6, H + 2.75, 2.6]], 0.03, "copper", "hvac", 1, "مواسير فريون نحاس", "خط السائل والغاز");
    pipe([[2.6, H + 2.75, 2.6], [2.6, 2.6, 2.6], [2.6, 2.6, 0.6]], 0.03, "copper", "hvac", 0, "مواسير فريون نحاس", "إلى الوحدة الداخلية");
    function indoor(floor, y, x, z) {
      box({ w: 1.3, h: 0.36, d: 0.9, x: x, y: y, z: z, mat: "acunit", layer: "hvac", floor: floor, label: "وحدة تكييف داخلية مخفية", sub: "دكت · " + FLN[floor] });
    }
    function diff(floor, y, x, z) {
      box({ w: 0.55, h: 0.05, d: 0.55, x: x, y: y, z: z, mat: "diff", layer: "hvac", floor: floor, label: "فتحة توزيع هواء", sub: "60 × 60 سم", shadow: false });
      diffN++; reg("hvac", floor, "diff", 1);
    }
    // الأرضي
    var yd0 = HW - 0.32;
    indoor(0, yd0, 2.6, 0.2);
    ductL += duct([-5.6, yd0, 0.2], [1.95, yd0, 0.2], 0.6, 0.3, 0);
    ductL += duct([3.25, yd0, 0.2], [6.2, yd0, 0.2], 0.6, 0.3, 0);
    [[-4.6, 2.9], [-1.0, 2.9], [3.0, 3.0], [5.6, 3.0]].forEach(function (p) { ductL += duct([p[0], yd0, 0.5], [p[0], yd0, p[1] - 0.3], 0.35, 0.25, 0); diff(0, yd0 - 0.13, p[0], p[1]); });
    [[-0.2, -2.6], [2.0, -2.6]].forEach(function (p) { ductL += duct([p[0], yd0, -0.1], [p[0], yd0, p[1] + 0.3], 0.35, 0.25, 0); diff(0, yd0 - 0.13, p[0], p[1]); });
    // الأول
    var yd1 = H + HW - 0.32;
    indoor(1, yd1, 2.6, 2.4);
    ductL += duct([-4.2, yd1, 2.4], [1.95, yd1, 2.4], 0.6, 0.3, 1);
    ductL += duct([3.25, yd1, 2.4], [7.2, yd1, 2.4], 0.6, 0.3, 1);
    [[-3.2, 4.3], [0.0, 4.3], [3.4, 4.4], [6.4, 4.4]].forEach(function (p) { ductL += duct([p[0], yd1, 2.7], [p[0], yd1, p[1] - 0.3], 0.35, 0.25, 1); diff(1, yd1 - 0.13, p[0], p[1]); });
    [[-3.2, -2.4], [0.0, -2.4], [3.0, -2.6]].forEach(function (p) { ductL += duct([p[0], yd1, 2.1], [p[0], yd1, p[1] + 0.3], 0.35, 0.25, 1); diff(1, yd1 - 0.13, p[0], p[1]); });

    /* ---------- الموقع ---------- */
    (function site() {
      // أرضية دائرية بشبكة هندسية تتلاشى
      var cv = document.createElement("canvas"); cv.width = cv.height = 1024;
      var g = cv.getContext("2d");
      function paintGround() {
        var dark = document.documentElement.getAttribute("data-theme") === "dark";
        g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, 1024, 1024);
        var rg = g.createRadialGradient(512, 512, 40, 512, 512, 512);
        if (dark) { rg.addColorStop(0, "rgba(22,44,70,1)"); rg.addColorStop(0.62, "rgba(16,36,60,0.9)"); rg.addColorStop(1, "rgba(16,36,60,0)"); }
        else { rg.addColorStop(0, "rgba(243,247,251,1)"); rg.addColorStop(0.62, "rgba(238,244,249,0.9)"); rg.addColorStop(1, "rgba(238,244,249,0)"); }
        g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);
        g.globalCompositeOperation = "source-atop";
        g.strokeStyle = dark ? "rgba(127,220,255,0.16)" : "rgba(1,90,172,0.12)"; g.lineWidth = 1.2;
        for (var i = 0; i <= 1024; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
        if (typeof tex !== "undefined" && tex) tex.needsUpdate = true;
      }
      paintGround();
      new MutationObserver(paintGround).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      var tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      var disk = new T.Mesh(new T.CircleGeometry(34, 64), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }));
      disk.rotation.x = -Math.PI / 2; disk.position.y = -0.33; disk.receiveShadow = true;
      disk.material.userData.baseOpacity = 1; grp("site", "site").mats.push(disk.material); grp("site", "site").meshes.push(disk);
      siteGroup.add(disk);
      var P = { x0: -11, x1: 12.5, z0: -8.5, z1: 10.5 };
      box({ w: P.x1 - P.x0, h: 0.06, d: P.z1 - P.z0, x: (P.x0 + P.x1) / 2, y: -0.3, z: (P.z0 + P.z1) / 2, mat: "grass", layer: "site", floor: "site", edges: false, label: "حدود الأرض", sub: (P.x1 - P.x0).toFixed(1) + " × " + (P.z1 - P.z0).toFixed(1) + " م" });
      box({ w: 16, h: 0.08, d: 11.5, x: 0.5, y: -0.26, z: 0.5, mat: "pave", layer: "site", floor: "site", edges: false });
      box({ w: 4.2, h: 0.08, d: 5, x: -4.5, y: -0.26, z: 8, mat: "pave", layer: "site", floor: "site", edges: false, label: "ممر المدخل", sub: "بلاط إنترلوك" });
      // سور
      [["x", P.z1, P.x0, -6.6], ["x", P.z1, -2.4, P.x1], ["x", P.z0, P.x0, P.x1], ["z", P.x0, P.z0, P.z1], ["z", P.x1, P.z0, P.z1]].forEach(function (r) {
        var len = Math.abs(r[3] - r[2]), mid = (r[2] + r[3]) / 2;
        box({ w: r[0] === "x" ? len : 0.25, h: 1.3, d: r[0] === "x" ? 0.25 : len, x: r[0] === "x" ? mid : r[1], y: 0.35, z: r[0] === "x" ? r[1] : mid, mat: "fence", layer: "site", floor: "site", label: "السور", sub: "ارتفاع 130 سم" });
      });
      // مسبح
      box({ w: 6.6, h: 0.18, d: 3.4, x: 4.2, y: -0.2, z: 8.0, mat: "pave", layer: "site", floor: "site", label: "المسبح", sub: "6.0 × 2.8 م" });
      box({ w: 6.0, h: 0.1, d: 2.8, x: 4.2, y: -0.1, z: 8.0, mat: "water", layer: "site", floor: "site", edges: false });
      // أشجار
      [[-9, -6.5, 1.1], [10.6, -6.6, 1.25], [10.8, 3.2, 1.0], [-9.3, 7.4, 1.2], [-9.6, 1.2, 0.9], [10.7, 8.7, 0.85]].forEach(function (t) {
        cyl({ r: 0.1, r2: 0.14, h: 1.3 * t[2], x: t[0], y: -0.25 + 0.65 * t[2], z: t[1], mat: "trunk", layer: "site", floor: "site", seg: 8 });
        var crown = new T.Mesh(new T.IcosahedronGeometry(1.05 * t[2], 1), mat("leaf", "site", "site"));
        crown.position.set(t[0], -0.25 + 1.3 * t[2] + 0.7 * t[2], t[1]); crown.castShadow = true;
        siteGroup.add(crown); grp("site", "site").meshes.push(crown);
      });
    })();

    function pad(n) { return (n < 10 ? "0" : "") + n; }

    /* ---------- الإحصائيات لكل طبقة ---------- */
    function stats(layer, floor) {
      var f = floor === "all" ? null : +floor;
      function sumF(arr) { return f == null ? arr[0] + arr[1] + arr[2] : arr[f]; }
      function reg2(l, k) { return registry.filter(function (r) { return r.layer === l && r.kind === k && (f == null || r.floor === f); }).reduce(function (s, r) { return s + r.qty; }, 0); }
      if (layer === "arch") return [[sumF(counts.area), "م²", "مسطّح البناء"], [sumF(counts.win), "", "نوافذ وواجهات"], [sumF(counts.door), "", "أبواب"]];
      if (layer === "struct") return [[reg2("struct", "col"), "", "أعمدة"], [Math.round(reg2("struct", "beam")), "م.ط", "كمرات وميدات"], [Math.round(reg2("struct", "conc")), "م³", "خرسانة"]];
      if (layer === "plumb") return [[Math.round(reg2("plumb", "cold") + reg2("plumb", "hot")), "م.ط", "تغذية حار وبارد"], [Math.round(reg2("plumb", "drain")), "م.ط", "صرف صحي"], [reg2("plumb", "fix"), "", "نقاط صحية"]];
      if (layer === "elec") return [[reg2("elec", "light"), "", "نقاط إنارة"], [reg2("elec", "outlet"), "", "أفياش"], [Math.round(reg2("elec", "cond")), "م.ط", "مواسير تمديد"]];
      if (layer === "hvac") return [[Math.round(reg2("hvac", "duct")), "م.ط", "مجاري هواء"], [reg2("hvac", "diff"), "", "فتحات توزيع"], [reg2("hvac", "unit"), "", "وحدات خارجية"]];
      return [];
    }

    /* ---------- الطبقات والأدوار ---------- */
    var LAYER_F = {
      arch:   { arch: 1, slab: 1, struct: 0, plumb: 0, elec: 0, hvac: 0, site: 1 },
      struct: { arch: 0.05, slab: 0.3, struct: 1, plumb: 0, elec: 0, hvac: 0, site: 0.22 },
      plumb:  { arch: 0.05, slab: 0.08, struct: 0, plumb: 1, elec: 0, hvac: 0, site: 0.3 },
      elec:   { arch: 0.05, slab: 0.08, struct: 0, plumb: 0, elec: 1, hvac: 0, site: 0.3 },
      hvac:   { arch: 0.05, slab: 0.08, struct: 0, plumb: 0, elec: 0, hvac: 1, site: 0.3 }
    };
    // في الوضع المعماري نظهر معدات السطح (الخزانات والوحدات) كجزء من المبنى
    var state = { layer: "arch", floor: "all", explode: false };
    function floorFactor(fl) {
      if (state.floor === "all" || fl === "site") return 1;
      var sel = +state.floor;
      if (fl === sel) return 1;
      return fl > sel ? 0 : 0.08;
    }
    function applyTargets() {
      Object.keys(groups).forEach(function (k) {
        var g = groups[k];
        var lf = LAYER_F[state.layer][g.layer];
        if (state.layer === "arch" && g.floor === 2 && (g.layer === "plumb" || g.layer === "hvac")) lf = 1;
        g.t = lf * floorFactor(g.floor);
        if (g.layer === "site" && state.floor !== "all") g.t = Math.min(g.t, 0.35);
      });
    }
    function applyFactor(g) {
      var f = g.f;
      var vis = f > 0.004;
      g.meshes.forEach(function (m) { m.visible = vis; });
      g.mats.forEach(function (m) {
        var o = m.userData.baseOpacity * f;
        var tr = o < 0.995;
        if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
        m.opacity = o;
        m.depthWrite = !tr;
      });
      if (g.edgeMat) g.edgeMat.opacity = f >= 0.99 ? 0.26 : 0.26 * Math.min(1, f * 2.2);
    }
    Object.keys(groups).forEach(function (k) { groups[k].f = 0; });
    applyTargets();
    Object.keys(groups).forEach(function (k) { groups[k].f = groups[k].t; applyFactor(groups[k]); });

    /* ---------- الكاميرا ---------- */
    var cam = { theta: 0.72, phi: 0.5, r: 38, tx: 0.6, ty: 3.0, tz: 0.6 };
    var camT = { theta: 0.72, phi: 0.5, r: 38, tx: 0.6, ty: 3.0, tz: 0.6 };
    var intro = { t: 0 };   // دوران دخول
    var explodeY = [0, 0, 0], explodeT = [0, 0, 0];
    var auto = true, lastInteract = 0;

    function camTargetForFloor() {
      var off = state.explode ? [0, 2.6, 5.2] : [0, 0, 0];
      if (state.floor === "all") { camT.r = state.explode ? 44 : 38; camT.ty = state.explode ? 5.2 : 3.0; camT.phi = 0.5; }
      else { var f = +state.floor; camT.r = 30; camT.ty = [1.4, 4.9, 7.4][f] + off[f]; camT.phi = 0.78; }
    }
    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < 560 ? 40 : 32;
      camera.updateProjectionMatrix();
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener("resize", resize);

    /* ---------- التحكم ---------- */
    var dragging = false, px = 0, py = 0, pointerType = "mouse", moved = 0;
    canvas.addEventListener("pointerdown", function (e) {
      dragging = true; moved = 0; px = e.clientX; py = e.clientY; pointerType = e.pointerType;
      canvas.classList.add("dragging"); lastInteract = performance.now(); hideHint();
      if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId);
    });
    window.addEventListener("pointerup", function () { dragging = false; canvas.classList.remove("dragging"); });
    canvas.addEventListener("pointercancel", function () { dragging = false; });
    canvas.addEventListener("pointermove", function (e) {
      if (dragging) {
        var dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
        camT.theta -= dx * 0.0075;
        if (pointerType === "mouse") camT.phi = Math.max(0.12, Math.min(1.25, camT.phi + dy * 0.005));
        lastInteract = performance.now();
        tip.classList.remove("show");
      } else if (pointerType === "mouse" || e.pointerType === "mouse") {
        hoverAt(e);
      }
    });
    canvas.addEventListener("pointerleave", function () { tip.classList.remove("show"); setHover(null); });
    document.getElementById("zoomIn").addEventListener("click", function () { camT.r = Math.max(16, camT.r * 0.84); lastInteract = performance.now(); });
    document.getElementById("zoomOut").addEventListener("click", function () { camT.r = Math.min(60, camT.r * 1.18); lastInteract = performance.now(); });
    document.getElementById("resetView").addEventListener("click", function () { camT.theta = 0.72; camTargetForFloor(); });
    var autoBtn = document.getElementById("autoRotate");
    autoBtn.addEventListener("click", function () { auto = !auto; autoBtn.classList.toggle("active", auto); autoBtn.setAttribute("aria-pressed", auto); });

    var hintEl = document.getElementById("dragHint");
    function hideHint() { if (hintEl) hintEl.style.opacity = "0"; }

    // التلميح عند المرور على العناصر
    var tip = document.getElementById("tip3d");
    var ray = new T.Raycaster(), mouse = new T.Vector2(), hoverPending = null;
    var hoverLines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x22c3e0, transparent: true, opacity: 1, depthTest: false }));
    hoverLines.renderOrder = 10; hoverLines.visible = false; scene.add(hoverLines);
    var hovered = null;
    function setHover(m) {
      if (m === hovered) return; hovered = m;
      if (!m) { hoverLines.visible = false; return; }
      hoverLines.geometry.dispose();
      hoverLines.geometry = new T.EdgesGeometry(m.geometry, 25);
      hoverLines.visible = true;
    }
    function hoverAt(e) {
      hoverPending = e;
    }
    function doHover() {
      var e = hoverPending; hoverPending = null; if (!e) return;
      var r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(mouse, camera);
      var cands = pickables.filter(function (m) {
        if (!m.visible) return false;
        var g = groups[m.userData.layer + "|" + m.userData.floor];
        return g && g.f > 0.6 && (m.userData.layer !== "site" || state.layer === "arch");
      });
      var hit = ray.intersectObjects(cands, false)[0];
      if (hit && hit.object.userData.label) {
        var u = hit.object.userData;
        tip.innerHTML = "<small>" + (u.floor === "site" ? "الموقع" : FLN[u.floor] || "") + "</small>" + u.label + (u.sub ? " · " + u.sub : "");
        tip.style.left = (e.clientX - r.left) + "px"; tip.style.top = (e.clientY - r.top) + "px";
        tip.classList.add("show");
        setHover(hit.object);
      } else { tip.classList.remove("show"); setHover(null); }
    }

    /* ---------- الواجهة: التبويبات والأدوار ---------- */
    var INFO = {
      arch: { tag: "الطبقة المعمارية", c: "#cfdbe8", title: "المبنى كما رسمته", text: "جدران بسماكاتها، وواجهات زجاجية، وكاسرات شمس، ودرج يربط الأدوار." },
      struct: { tag: "الطبقة الإنشائية", c: "#8796a8", title: "الهيكل الذي يحمل كل شيء", text: "قواعد منفصلة وميدات، وأعمدة وكمرات وبلاطات، وكمرة كابولي تحمل بروز الدور الأول." },
      plumb: { tag: "السباكة", c: "#22c3e0", title: "التغذية والصرف في مساراتها", text: "خزانات علوية وصاعد رئيسي، وخطوط حار وبارد لكل نقطة، وصرف يصل إلى غرفة التفتيش." },
      elec: { tag: "الكهرباء", c: "#f4b400", title: "من اللوحة إلى كل نقطة", text: "لوحة رئيسية وفرعية، ومواسير تمديد في السقف، ونقاط إنارة وأفياش في كل غرفة." },
      hvac: { tag: "التكييف", c: "#7b8cff", title: "الهواء يصل لكل غرفة", text: "وحدات خارجية على السطح، ووحدة مخفية لكل دور، ومجاري هواء وفتحات توزيع في الأسقف." }
    };
    var card = document.getElementById("layerCard");
    function renderCard() {
      var inf = INFO[state.layer];
      card.style.setProperty("--c", inf.c);
      document.getElementById("lcTag").textContent = inf.tag + (state.floor === "all" ? "" : " · الدور " + FLN[+state.floor]);
      document.getElementById("lcTitle").textContent = inf.title;
      document.getElementById("lcText").textContent = inf.text;
      var st = stats(state.layer, state.floor), box = document.getElementById("lcStats");
      box.innerHTML = st.map(function (s) { return '<div><b data-v="' + s[0] + '">0</b><span>' + (s[1] ? s[1] + " · " : "") + s[2] + "</span></div>"; }).join("");
      box.querySelectorAll("b").forEach(function (b) {
        var to = +b.dataset.v, t0 = performance.now();
        (function step(t) { var k = Math.min(1, (t - t0) / 650); k = 1 - Math.pow(1 - k, 3); b.textContent = Math.round(to * k).toLocaleString("en-US"); if (k < 1) requestAnimationFrame(step); })(t0);
      });
    }
    document.querySelectorAll(".layer-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".layer-tab").forEach(function (x) { x.classList.toggle("active", x === b); x.setAttribute("aria-selected", x === b); });
        state.layer = b.dataset.layer; applyTargets(); renderCard(); lastInteract = performance.now(); setHover(null);
        // كل طبقة لها زاوية تُظهرها أفضل (السباكة في الخلف، فنلف الكاميرا لها)
        var VIEW = { arch: [0.72, 0.5], struct: [0.72, 0.36], plumb: [2.55, 0.62], elec: [0.4, 0.72], hvac: [0.9, 0.78] }[state.layer];
        var cur = camT.theta, want = VIEW[0];
        want += Math.round((cur - want) / (2 * Math.PI)) * 2 * Math.PI;
        camT.theta = want;
        if (state.floor === "all") camT.phi = VIEW[1];
      });
    });
    document.querySelectorAll(".floor-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".floor-btn").forEach(function (x) { x.classList.toggle("active", x === b); });
        state.floor = b.dataset.floor; applyTargets(); camTargetForFloor(); renderCard(); lastInteract = performance.now(); setHover(null);
      });
    });
    var exBtn = document.getElementById("explodeBtn");
    exBtn.addEventListener("click", function () {
      state.explode = !state.explode; exBtn.classList.toggle("active", state.explode); exBtn.setAttribute("aria-pressed", state.explode);
      exBtn.lastChild.textContent = state.explode ? "اجمع الأدوار" : "افصل الأدوار";
      explodeT = state.explode ? [0, 2.6, 5.2] : [0, 0, 0];
      camTargetForFloor(); lastInteract = performance.now();
    });
    renderCard();

    /* ---------- الحلقة ---------- */
    var visible = true, running = false, last = performance.now(), startT = 0;
    function lerp(a, b, k) { return a + (b - a) * k; }
    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var k = 1 - Math.pow(0.0018, dt);     // تنعيم مستقل عن معدل الإطارات
      if (auto && !dragging && now - lastInteract > 4500) camT.theta += dt * 0.09;
      cam.theta = lerp(cam.theta, camT.theta, k); cam.phi = lerp(cam.phi, camT.phi, k); cam.r = lerp(cam.r, camT.r, k);
      cam.ty = lerp(cam.ty, camT.ty, k);
      // دخول: المبنى يقرب ويستقر
      if (startT) { var s = Math.min(1, (now - startT) / 1800); intro.t = 1 - Math.pow(1 - s, 3); }
      var fit = camera.aspect < 1.1 ? 1.5 : camera.aspect < 1.45 ? 1.15 : 1;   // الشاشات الطولية تحتاج مسافة أكبر
      var rr = cam.r * fit * (1 + (1 - intro.t) * 0.35), th = cam.theta - (1 - intro.t) * 0.9;
      camera.position.set(cam.tx + rr * Math.cos(cam.phi) * Math.sin(th), cam.ty + rr * Math.sin(cam.phi), cam.tz + rr * Math.cos(cam.phi) * Math.cos(th));
      camera.lookAt(cam.tx, cam.ty, cam.tz);
      for (var i = 0; i < 3; i++) { explodeY[i] = lerp(explodeY[i], explodeT[i], k); floorGroups[i].position.y = explodeY[i]; }
      Object.keys(groups).forEach(function (key) {
        var g = groups[key];
        if (Math.abs(g.f - g.t) > 0.002) { g.f = lerp(g.f, g.t, Math.min(1, k * 1.3)); if (Math.abs(g.f - g.t) < 0.003) g.f = g.t; applyFactor(g); }
      });
      if (hoverPending) doHover();
      if (hovered) { hovered.updateWorldMatrix(true, false); hoverLines.matrixAutoUpdate = false; hoverLines.matrix.copy(hovered.matrixWorld); }
      renderer.render(scene, camera);
    }
    function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; kick(); }, { rootMargin: "100px" }).observe(stage);
    }
    document.addEventListener("visibilitychange", kick);
    function begin() { startT = performance.now(); kick(); }
    if (document.documentElement.classList.contains("is-locked")) {
      renderer.render(scene, camera);
      window.addEventListener("intro:reveal", begin, { once: true });
      window.setTimeout(function () { if (!startT) begin(); }, 6000);
    } else begin();
    kick();
  }
})();
