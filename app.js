/* تفاعلات الصفحة الرئيسية لـ eazyBIM. بدون مكتبات إلزامية: GSAP/ScrollTrigger تُستخدم إن توفرت فقط. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = false; // الحركة جزء من التجربة المطلوبة، فلا نوقفها حسب إعداد النظام
  var root = document.documentElement;

  /* ---------- دخول البطل بعد المقدمة ---------- */
  function heroIn() {
    if (!root.classList.contains("hero-pending")) return;
    var E = "cubic-bezier(.16,1,.3,1)";
    $$(".h-word").forEach(function (el, i) {
      if (el.animate) el.animate([{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], { duration: 1000, delay: 120 + i * 110, easing: E, fill: "backwards" });
    });
    $$(".h-in").forEach(function (el, i) {
      if (el.animate) el.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 900, delay: 60 + i * 90, easing: E, fill: "backwards" });
    });
    root.classList.remove("hero-pending");
  }
  window.addEventListener("intro:reveal", heroIn, { once: true });
  window.setTimeout(heroIn, 5200);

  /* ---------- الهيدر وشريط التقدّم ---------- */
  var header = $("#header"), prog = $("#scrollProgress"), wa = $("#waBtn");
  var lastY = 0, ticking = false;
  function onScroll() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
    header.classList.toggle("scrolled", y > 16);
    header.classList.toggle("hide", y > 700 && y > lastY + 4 && !document.body.classList.contains("menu-open"));
    if (y < lastY - 4) header.classList.remove("hide");
    lastY = y;
    prog.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
    if (wa) {
      var on = y > 500;
      if (on && !wa.classList.contains("show") && !wa.dataset.peeked) {
        wa.dataset.peeked = "1"; wa.classList.add("peek");
        setTimeout(function () { wa.classList.remove("peek"); }, 3800);
      }
      wa.classList.toggle("show", on);
    }
    journeyProgress();
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", function () { requestAnimationFrame(onScroll); });

  /* ---------- القائمة في الجوال ---------- */
  var menuBtn = $("#menuBtn"), nav = $("#navLinks");
  menuBtn.addEventListener("click", function () {
    var open = !nav.classList.contains("open");
    nav.classList.toggle("open", open); document.body.classList.toggle("menu-open", open);
    menuBtn.setAttribute("aria-expanded", open);
  });
  $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("open"); document.body.classList.remove("menu-open"); menuBtn.setAttribute("aria-expanded", "false"); }); });

  /* ---------- الرابط النشط في القائمة ---------- */
  if ("IntersectionObserver" in window) {
    var links = $$(".nav-links a");
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["platform", "journey", "audience", "boq", "quality", "about"].forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- ظهور العناصر ---------- */
  var revealIO = "IntersectionObserver" in window && !reduce ? new IntersectionObserver(function (en) {
    en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  $$(".reveal").forEach(function (el) { if (revealIO) revealIO.observe(el); else el.classList.add("in"); });

  /* ---------- العدّادات ---------- */
  function countUp(el) {
    var to = +el.dataset.count, t0 = performance.now(), d = 1400;
    (function step(t) { var k = Math.min(1, (t - t0) / d); k = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(step); })(t0);
  }
  var cIO = "IntersectionObserver" in window ? new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); cIO.unobserve(e.target); } }); }, { threshold: 0.6 }) : null;
  $$("[data-count]").forEach(function (el) { if (cIO) cIO.observe(el); else el.textContent = el.dataset.count; });

  /* ---------- الشريط المتحرك: نكرر المحتوى ليكون بلا نهاية ---------- */
  var track = $("#tickerTrack"); if (track) track.innerHTML += track.innerHTML;

  /* ---------- الملفات المتفرقة تجتمع في eazyBIM ---------- */
  (function chaos() {
    var box = $("#chaos"); if (!box) return;
    var files = $$(".file", box), card = $("#mergeCard"), ring = $("#mergeRing");
    // حركة طفو خفيفة قبل الاجتماع
    files.forEach(function (f, i) {
      if (!reduce && f.animate) f.animate([{ translate: "0 0" }, { translate: (i % 2 ? 6 : -6) + "px " + (i % 3 ? -9 : 9) + "px" }], { duration: 2600 + i * 300, direction: "alternate", iterations: Infinity, easing: "ease-in-out" });
      f.style.rotate = ((i % 2 ? 1 : -1) * (2 + (i % 3) * 1.5)) + "deg";
    });
    function deltas() {
      var b = box.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      return files.map(function (f) { var r = f.getBoundingClientRect(); return { x: cx - (r.left + r.width / 2), y: cy - (r.top + r.height / 2) }; });
    }
    function set(p) {
      // p: 0 متفرقة → 1 مجتمعة
      var d = deltas.cache || (deltas.cache = deltas());
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      files.forEach(function (f, i) {
        var q = Math.min(1, Math.max(0, (e - i * 0.025) / (1 - files.length * 0.025)));
        f.style.transform = "translate(" + d[i].x * q + "px," + d[i].y * q + "px) scale(" + (1 - 0.65 * q) + ")";
        f.style.opacity = String(1 - Math.max(0, (q - 0.55) / 0.45));
      });
      var c = Math.max(0, (e - 0.6) / 0.4);
      card.style.opacity = String(c);
      card.style.transform = "translate(-50%,-50%) scale(" + (0.6 + 0.4 * c) + ")";
      ring.style.opacity = String(c);
      ring.style.transform = "scale(" + (0.6 + 0.4 * c) + ") rotate(" + c * 40 + "deg)";
    }
    window.addEventListener("resize", function () { deltas.cache = null; });
    if (reduce) { set(1); return; }
    function upd() {
      var r = box.getBoundingClientRect(), vh = window.innerHeight;
      // تبدأ لما يدخل القسم وتكتمل لما يوصل منتصف الشاشة
      var p = (vh * 0.95 - r.top) / (vh * 0.95 - (vh * 0.5 - r.height / 2));
      p = Math.min(1, Math.max(0, p));
      if (p === 0) deltas.cache = null;
      set(p);
    }
    window.addEventListener("scroll", function () { requestAnimationFrame(upd); }, { passive: true });
    upd();
  })();

  /* ---------- تبويبات المنصة (تتقلب تلقائيًا) ---------- */
  (function showcase() {
    var tabs = $$(".sc-tab"), imgs = $$("#scBody img"), cap = $("#scCap");
    if (!tabs.length) return;
    var caps = ["مسقط الطابق الأرضي: الأبعاد بالمتر على كل جدار", "عمارة من سبعة أدوار: مجسّم شفاف بالأدوار والدرج", "مسقط تفصيلي بالمحاور والأنظمة والتمديدات", "جدول الكميات BOQ بجوار المسقط داخل المحرر"];
    var cur = 0, dur = 7000, t0 = performance.now(), auto = true, inView = false, hover = false;
    function show(i) {
      cur = i; t0 = performance.now();
      tabs.forEach(function (t, k) { t.classList.toggle("active", k === i); t.setAttribute("aria-selected", k === i); $(".bar", t).style.width = "0"; });
      imgs.forEach(function (im, k) { im.classList.toggle("on", k === i); });
      cap.textContent = caps[i];
    }
    tabs.forEach(function (t, i) { t.addEventListener("click", function () { auto = false; show(i); }); });
    var br = $("#scBrowser");
    br.addEventListener("mouseenter", function () { hover = true; }); br.addEventListener("mouseleave", function () { hover = false; t0 = performance.now(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { inView = en[0].isIntersecting; if (inView) t0 = performance.now(); }, { threshold: 0.3 }).observe(br);
    (function loop(t) {
      if (auto && inView && !hover && !reduce) {
        var k = (t - t0) / dur;
        $(".bar", tabs[cur]).style.width = Math.min(100, k * 100) + "%";
        if (k >= 1) show((cur + 1) % tabs.length);
      }
      requestAnimationFrame(loop);
    })(performance.now());
    // ميلان ثلاثي الأبعاد خفيف للمتصفح مع الماوس
    if (!reduce && window.matchMedia("(pointer:fine)").matches) {
      br.addEventListener("mousemove", function (e) {
        var r = br.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        br.style.transform = "perspective(1400px) rotateY(" + x * 5 + "deg) rotateX(" + -y * 4 + "deg)";
      });
      br.addEventListener("mouseleave", function () { br.style.transform = ""; });
      br.style.transition = "transform .5s cubic-bezier(.2,.7,.2,1)";
    }
    $("#scZoom").addEventListener("click", function () { openLB(imgs[cur].src, imgs[cur].alt); });
  })();

  /* ---------- الخط الواحد: يرتسم مع التمرير ---------- */
  var jWrap = $("#journeyWrap"), jFill = $("#jlFill"), jSteps = $$(".step");
  function journeyProgress() {
    if (!jWrap) return;
    var r = jWrap.getBoundingClientRect(), mid = window.innerHeight * 0.6;
    var p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
    jFill.style.transform = "scaleY(" + p + ")";
    jSteps.forEach(function (s) { var n = $(".node", s).getBoundingClientRect(); s.classList.toggle("lit", n.top + n.height / 2 < mid); });
  }

  /* ---------- لمن صُممت ---------- */
  (function audience() {
    var data = [
      { who: "لأصحاب المشاريع", h: "افهم مشروعك بالأرقام، لا بالتقدير.", li: ["تصوّر مبناك مجسّمًا ثلاثي الأبعاد وتجوّل داخله", "اعرف كميات مشروعك وتكلفته التقديرية", "أرسل طلب عرض السعر وقارن العروض على بنود واحدة", "تابع التنفيذ والملاحظات من مجموعة المشروع"], cta: ["ابدأ مشروعك", "https://eazybim.com/editor?new=1"], img: "assets/g-site.webp", alt: "مسقط فيلا داخل موقعها في محرر eazyBIM" },
      { who: "للمهندسين والمكاتب الهندسية", h: "اجمع أدوات عملك الهندسي في نموذج واحد.", li: ["مساقط بأبعاد دقيقة والتقاط مغناطيسي", "مجسّم ثلاثي الأبعاد من الرسم نفسه", "تمديدات الكهرباء والسباكة والتكييف والعناصر الإنشائية", "استيراد DXF وتصدير DWG وExcel وGLB"], cta: ["استعرض أدوات الرسم", "#platform"], img: "assets/g-plan-stair.webp", alt: "مسقط فيلا بدرج دائري في محرر eazyBIM" },
      { who: "للمقاولين", h: "سعّر بوضوح، ونظّم أعمالك، ووسّع فرصك.", li: ["تصفّح طلبات عروض الأسعار المنشورة واختر ما يناسبك", "سعّر على جدول كميات مصنّف حسب البند", "قدّم عرضك من المنصة، وإذا وافق المالك تبدأ التنفيذ", "راجع معايير الجودة لكل نوع عمل"], cta: ["تعرّف على حصر الكميات", "https://eazybim.com/quantity-takeoff"], img: "assets/detail-quantities.webp", alt: "جدول كميات بجوار المسقط في محرر eazyBIM" },
      { who: "لطلاب الهندسة", h: "تعلّم الرسم المعماري وBIM من متصفحك.", li: ["ابدأ الرسم دون إنشاء حساب", "شاهد ما ترسمه مجسّمًا ثلاثي الأبعاد", "افهم حصر الكميات من رسمك نفسه", "شارك مشروعك مع أستاذك وزملائك برابط"], cta: ["ارسم مخططك الأول", "https://eazybim.com/editor?new=1"], img: "assets/g-dollhouse.webp", alt: "عرض مقطعي لأدوار فيلا في محرر eazyBIM" }
    ];
    var tabs = $$(".aud-tab"), copy = $("#audCopy"), img = $("#audImg");
    var check = '<i><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg></i>';
    function render(i, anim) {
      var d = data[i];
      copy.innerHTML = '<span class="who">' + d.who + "</span><h3>" + d.h + "</h3><ul>" + d.li.map(function (l) { return "<li>" + check + "<span>" + l + "</span></li>"; }).join("") + '</ul><div><a class="btn btn-primary" href="' + d.cta[1] + '">' + d.cta[0] + ' <svg class="arrow" viewBox="0 0 24 24"><path d="M19 12H5m6 6-6-6 6-6"/></svg></a></div>';
      img.src = d.img; img.alt = d.alt;
      if (anim) { copy.classList.remove("aud-fade"); img.classList.remove("aud-fade"); void copy.offsetWidth; copy.classList.add("aud-fade"); img.classList.add("aud-fade"); }
      tabs.forEach(function (t, k) { t.classList.toggle("active", k === i); t.setAttribute("aria-selected", k === i); });
    }
    tabs.forEach(function (t, i) { t.addEventListener("click", function () { render(i, true); }); });
    render(0, false);
  })();

  /* ---------- المعرض: سحب وأسهم ---------- */
  (function gallery() {
    var g = $("#gallery"); if (!g) return;
    function step() { var c = $(".g-card", g); return c ? c.getBoundingClientRect().width + 20 : 400; }
    $("#gNext").addEventListener("click", function () { g.scrollBy({ left: -step(), behavior: "smooth" }); });
    $("#gPrev").addEventListener("click", function () { g.scrollBy({ left: step(), behavior: "smooth" }); });
    var down = false, sx = 0, sl = 0, moved = 0;
    g.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") return; down = true; moved = 0; sx = e.clientX; sl = g.scrollLeft; });
    window.addEventListener("pointermove", function (e) { if (!down) return; var dx = e.clientX - sx; moved = Math.abs(dx); if (moved > 4) g.classList.add("dragging"); g.scrollLeft = sl - dx; });
    window.addEventListener("pointerup", function () { if (!down) return; down = false; g.classList.remove("dragging"); });
    $$(".g-card", g).forEach(function (c) {
      c.style.cursor = "zoom-in";
      c.addEventListener("click", function () { if (moved > 6) return; var im = $("img", c); openLB(im.src, im.alt); });
    });
  })();

  /* ---------- نافذة تكبير الصور ---------- */
  var lb = $("#lightbox"), lbImg = $("#lbImg");
  function openLB(src, alt) { lbImg.src = src; lbImg.alt = alt || ""; lb.classList.add("show"); document.body.style.overflow = "hidden"; $("#lbClose").focus(); }
  function closeLB() { lb.classList.remove("show"); document.body.style.overflow = ""; }
  $("#lbClose").addEventListener("click", closeLB);
  lb.addEventListener("click", function (e) { if (e.target === lb) closeLB(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && lb.classList.contains("show")) closeLB(); });

  /* ---------- حاسبة الكميات ---------- */
  (function boq() {
    var inputs = $$("#boqBody input"), total = $("#boqTotal");
    var fmt = function (n) { return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    function toNum(v) {
      v = String(v || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[٫,]/g, ".").replace(/[^\d.]/g, "");
      var n = parseFloat(v); return isFinite(n) ? n : 0;
    }
    function calc() {
      var sum = 0;
      inputs.forEach(function (i) {
        var p = toNum(i.value), q = +i.dataset.q, cell = i.closest("tr").querySelector(".sum");
        cell.textContent = p ? fmt(p * q) : "—"; sum += p * q;
      });
      var from = toNum(total.textContent), t0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - t0) / 400); total.textContent = fmt(from + (sum - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); })(t0);
    }
    inputs.forEach(function (i) { i.addEventListener("input", calc); });
  })();

  /* ---------- بينتو: ضوء يتبع الماوس ---------- */
  $$(".b-card").forEach(function (c) {
    c.addEventListener("pointermove", function (e) { var r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px"); });
  });

  /* ---------- المصمم الذكي: كتابة تلقائية ---------- */
  (function ai() {
    var el = $("#aiText"); if (!el) return;
    var lines = ["فيلا دورين، 4 غرف نوم، ومجلس رجال بمدخل مستقل…", "شقة 150 م²: 3 غرف وصالة ومطبخ مفتوح…", "استراحة بمسبح وجلسة خارجية ودورتي مياه…"];
    if (reduce) { el.textContent = lines[0]; return; }
    var li = 0, ci = 0, del = false, active = false;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { active = en[0].isIntersecting; }).observe(el); else active = true;
    (function tick() {
      if (active) {
        var L = lines[li];
        if (!del) { ci++; if (ci > L.length) { del = true; return setTimeout(tick, 1800); } }
        else { ci -= 2; if (ci <= 0) { ci = 0; del = false; li = (li + 1) % lines.length; } }
        el.textContent = L.slice(0, ci);
      }
      setTimeout(tick, del ? 22 : 55);
    })();
  })();

  /* ---------- الفيديو ---------- */
  var vbox = $("#videoBox"), vid = $("#demoVideo");
  $("#videoCover").addEventListener("click", function () { vbox.classList.add("playing"); vid.preload = "auto"; var p = vid.play(); if (p && p.catch) p.catch(function () {}); });
  vid.addEventListener("play", function () { vbox.classList.add("playing"); });

  /* ---------- الأسئلة: واحد مفتوح في كل مرة ---------- */
  $$(".faq-item").forEach(function (it) {
    $(".faq-q", it).addEventListener("click", function () {
      var open = !it.classList.contains("open");
      $$(".faq-item").forEach(function (o) { o.classList.remove("open"); $(".faq-q", o).setAttribute("aria-expanded", "false"); });
      if (open) { it.classList.add("open"); $(".faq-q", it).setAttribute("aria-expanded", "true"); }
    });
  });

  var yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();
  onScroll();
})();
