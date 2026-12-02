/* مقدمة eazyBIM (v7): الماوس يدخل ويضغط على ماوس الشعار نفسه، ومن نقطة الضغطة يترسم شعار eazyBIM خط خط
   (المبنى، دوائر الضغطة، الخط تحت eazy، الحروف، وBIM)، ثم يتعبّى بألوانه، ويطلع السطر، وتفتح الصفحة.
   الشعار مرسوم بالكود (SVG متتبَّع من ملف الشعار الأصلي «مع النص وشعار.png»)، والحركة Web Animations بدون مكتبات. ~3.7 ث. */
(function () {
  "use strict";
  var root = document.documentElement;
  var intro = document.getElementById("intro");
  if (!intro) return;
  if (root.classList.contains("intro-off")) { intro.hidden = true; fire("intro:reveal"); fire("intro:done"); return; }

  var svg = document.getElementById("introSvg");
  var draw = intro.querySelector(".intro-draw");
  var tag = intro.querySelector(".intro-tag");
  var cursor = document.getElementById("introCursor");
  var ripWrap = document.getElementById("introRipples");
  var rings = ripWrap.querySelectorAll("i");
  var skip = document.getElementById("introSkip");
  var paths = Array.prototype.slice.call(svg.querySelectorAll(".lg"));
  var finished = false, leaving = false, anims = [];
  var EASE_IO = "cubic-bezier(.65,0,.35,1)", EASE_OUT = "cubic-bezier(.16,1,.3,1)";
  var TIP = [790, 655];   // رأس ماوس الشعار داخل الـSVG (نقطة الضغطة)

  function fire(name) { try { window.dispatchEvent(new Event(name)); } catch (e) {} }
  function A(el, frames, opts) {
    if (!el || !el.animate) return null;
    opts.fill = "forwards";
    var a = el.animate(frames, opts); anims.push(a); return a;
  }

  function start() {
    var w = window.innerWidth, h = window.innerHeight;
    var r = svg.getBoundingClientRect();
    var vb = svg.viewBox.baseVal, sc = r.width / vb.width;
    var cx = r.left + (TIP[0] - vb.x) * sc, cy = r.top + (TIP[1] - vb.y) * sc;
    var tipX = 6, tipY = 4, sx = w * 0.86, sy = h * 0.92;
    ripWrap.style.left = cx + "px"; ripWrap.style.top = cy + "px";

    // الماوس يجي ويضغط على ماوس الشعار
    A(cursor, [
      { opacity: 0, transform: "translate(" + (sx - tipX) + "px," + (sy - tipY) + "px) scale(1.15) rotate(-8deg)" },
      { opacity: 1, offset: 0.2 },
      { opacity: 1, transform: "translate(" + (cx - tipX) + "px," + (cy - tipY) + "px) scale(1) rotate(0deg)" }
    ], { duration: 900, easing: EASE_IO });
    A(cursor, [
      { opacity: 1, transform: "translate(" + (cx - tipX) + "px," + (cy - tipY) + "px) scale(1)" },
      { opacity: 1, transform: "translate(" + (cx - tipX) + "px," + (cy - tipY) + "px) scale(.76)", offset: 0.4 },
      { opacity: 1, transform: "translate(" + (cx - tipX) + "px," + (cy - tipY) + "px) scale(1)", offset: 0.75 },
      { opacity: 0, transform: "translate(" + (cx - tipX) + "px," + (cy - tipY) + "px) scale(.9)" }
    ], { duration: 520, delay: 900, easing: "ease-in-out" });
    for (var i = 0; i < rings.length; i++) {
      A(rings[i], [{ opacity: 0.9, transform: "scale(.25)" }, { opacity: 0, transform: "scale(" + (2.4 + i * 1.1) + ")" }],
        { duration: 820, delay: 960 + i * 120, easing: EASE_OUT });
    }

    // كل خط من الشعار يترسم حسب بعده عن الضغطة: موجة وحدة ترسم الشعار كامل
    var list = paths.map(function (p) {
      var b = p.getBBox();
      var nx = Math.max(b.x, Math.min(TIP[0], b.x + b.width)), ny = Math.max(b.y, Math.min(TIP[1], b.y + b.height));
      return { p: p, d: Math.hypot(nx - TIP[0], ny - TIP[1]) };
    });
    var maxD = list.reduce(function (m, o) { return Math.max(m, o.d); }, 1);
    list.forEach(function (o) {
      var t0 = 950 + Math.pow(o.d / maxD, 0.85) * 950;
      var dur = 700;
      A(o.p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: dur, delay: t0, easing: "cubic-bezier(.35,.55,.2,1)" });
      A(o.p, [{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 480, delay: t0 + dur * 0.6, easing: "ease-out" });
      A(o.p, [{ strokeOpacity: 1 }, { strokeOpacity: 0 }], { duration: 380, delay: t0 + dur + 120, easing: "ease-out" });
    });

    // لمعة على الشعار لما يكتمل، ثم السطر
    A(draw, [{ filter: "drop-shadow(0 0 0 rgba(34,195,224,0))" }, { filter: "drop-shadow(0 0 18px rgba(34,195,224,.5))", offset: 0.45 }, { filter: "drop-shadow(0 0 0 rgba(34,195,224,0))" }],
      { duration: 1000, delay: 2350, easing: "ease-in-out" });
    A(tag, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 2500, easing: EASE_OUT });

    window.setTimeout(leave, 3300);
  }

  function leave(fast) {
    if (leaving) return; leaving = true;
    var d = fast ? 380 : 620;
    fire("intro:reveal");
    A(draw, [{ transform: "scale(1)" }, { transform: "scale(1.06)" }], { duration: d, easing: EASE_IO });
    A(intro, [{ opacity: 1 }, { opacity: 0 }], { duration: d, easing: "ease-in-out" });
    window.setTimeout(finish, d + 40);
  }
  function finish() {
    if (finished) return; finished = true;
    intro.hidden = true;
    anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    root.classList.remove("is-locked");
    fire("intro:done");
  }

  skip.addEventListener("click", function () { leave(true); });
  intro.addEventListener("click", function (e) { if (e.target !== skip && performance.now() > 700) leave(true); });
  document.addEventListener("keydown", function (e) { if (!finished && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) leave(true); });

  // لو صار أي خطأ، الصفحة تفتح بعد 6 ثوانٍ مهما كان
  window.setTimeout(function () { if (!finished) { if (!leaving) fire("intro:reveal"); finish(); } }, 6000);

  var started = false;
  function go() { if (!started) { started = true; setTimeout(start, 30); } }
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(go, go); }
  window.setTimeout(go, 500);
})();
