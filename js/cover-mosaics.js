/* Mosaics cover on the home page: the monitor stays still, only the carousel on its screen moves. It is a port of the
   carousel of mosaicsoftbilisi.com (same sizes, perspective, captions, speed and button), drawn on a canvas over the
   screen. Slide videos are small copies of the site's videos; screen-text.png holds captions and the button label set
   in the site's font; screen-plate.jpg is the screen without slides, with the haze of the cover, and
   screen-patch.png removes the still ghost of a slide left of the monitor's bottom corner.
   Off for reduced motion, then the static cover stays. */
(function () {
  var canvas = document.querySelector(".cover-screen");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var card = canvas.parentElement, DIR = "assets/mosaics/screen/";
  var IW = 1200, IH = 690;                                  // cover image size
  var RX = 96, RY = 370, RW = 1104, RH = 320;               // canvas region, in cover pixels
  var PLATE_X = 184, PATCH_Y = 530;                         // where the two still pictures sit in the cover
  // The monitor is seen at an angle. M maps the site's page (a 1780 x 1062 window, CSS px) onto the four corners of
  // the screen in the cover: (201, 110) (1202, 103) (1188, 713) (186, 696). K: cover pixels per CSS pixel, roughly.
  var VW = 1780, VH = 1062, K = 0.569, BTN_Y = VH - 52;
  var M = [0.5351806486, -0.01446454317, 201, -0.006755870675, 0.5503271962, 110.4, -2.26113993e-05, -1.829297778e-06];
  var QUAD = [[201, 110.4], [1202, 102.5], [1188.4, 712.9], [186, 696.2]];
  // sizes of the site, CSS pixels
  var SLIDE = 217, GAP = 33, PITCH = SLIDE + GAP, COUNT = 7, SET = PITCH * COUNT, HALF = SLIDE / 2;
  var CAP_Y = 511, DOT_Y = 599, PIC_Y = 625, PIC_H = 556, SHOWN = 440; // SHOWN: part of the panel above the screen's bottom edge
  var D = 1200, MAX = 86, AUTO = 28;                        // perspective, max rotation, px per second
  var START = 0;                                            // first position of the track
  var ctx = canvas.getContext("2d");
  function make() { return document.createElement("canvas"); }
  // Speed matters here, the page has to scroll freely: the canvas is never finer than the cover picture itself, the
  // long blur and the glass are worked out on small copies, the button label is drawn once, 30 frames a second, and
  // nothing is redrawn while the page is being scrolled.
  var layer = make(), quarter = make(), wide = make(), tiny = make(), button = make(); // slides, long blur, glass, label
  var lc = layer.getContext("2d"), qc = quarter.getContext("2d"), wc = wide.getContext("2d");
  var tc = tiny.getContext("2d"), bc = button.getContext("2d");
  var STRIPS = 14, FRAME = 1000 / 30, scrolledAt = -1000;
  // Copying a video is the costly step: each frame is copied once, small, and the strips are cut from that copy
  var frames = [], seenAt = [];
  function copyFrames() {
    for (var i = 0; i < COUNT; i++) {
      var v = videos[i];
      if (v.readyState < 2 || v.currentTime === seenAt[i]) continue;
      if (!frames[i]) { frames[i] = make(); frames[i].width = 124; frames[i].height = 252; }
      frames[i].getContext("2d").drawImage(v, 0, 0, 124, 252);
      seenAt[i] = v.currentTime;
    }
  }
  var plate = new Image(), patch = new Image(), text = new Image(), videos = [], shown = [];
  var scale = 1, pos = START, last = 0, raf = 0, seen = true, ready = false;

  function place() {
    var w = card.clientWidth, h = card.clientHeight, s = Math.max(w / IW, h / IH);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = RW * s + "px"; canvas.style.height = RH * s + "px";
    canvas.style.left = (w - IW * s) / 2 + RX * s + "px"; canvas.style.top = (h - IH * s) / 2 + RY * s + "px";
    scale = Math.min(s * dpr, 1);
    [canvas, layer, button].forEach(function (c) { c.width = Math.round(RW * scale); c.height = Math.round(RH * scale); });
    quarter.width = wide.width = Math.round(canvas.width / 4); quarter.height = wide.height = Math.round(canvas.height / 4);
    tiny.width = Math.round(RW / 9); tiny.height = Math.round(RH / 9);
    if (ready) { drawLabel(); draw(0); }
  }
  function mod(n, m) { return ((n % m) + m) % m; }
  function onScreen(x, y) {                                 // site page point -> cover pixels
    var w = M[6] * x + M[7] * y + 1;
    return [(M[0] * x + M[1] * y + M[2]) / w, (M[3] * x + M[4] * y + M[5]) / w];
  }
  // draw next in CSS pixels counted from site point (x, y), slanted like the screen around the box w x h
  function tilt(c, x, y, w, h) {
    var o = onScreen(x, y), a = onScreen(x + w, y), b = onScreen(x, y + h);
    c.setTransform((a[0] - o[0]) / w * scale, (a[1] - o[1]) / w * scale, (b[0] - o[0]) / h * scale, (b[1] - o[1]) / h * scale,
      (o[0] - RX) * scale, (o[1] - RY) * scale);
  }
  function clipScreen(c) {                                  // nothing may leave the monitor screen
    c.setTransform(scale, 0, 0, scale, -RX * scale, -RY * scale); c.beginPath();
    QUAD.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0], p[1]); });
    c.closePath(); c.clip();
  }

  function panel(i, cx, angle) {
    var rad = angle * Math.PI / 180, sin = Math.sin(rad), cos = Math.cos(rad), n = STRIPS, j, f = frames[i];
    var mid = PIC_Y + PIC_H / 2;
    function x(u) { return cx + u * cos * (D / (D + u * sin)); }
    lc.fillStyle = "#3e3e3e";
    for (j = 0; j < n; j++) {
      var a = -HALF + SLIDE * j / n, b = a + SLIDE / n, k = D / (D + (a + b) / 2 * sin);
      var left = x(a), w = x(b) - left + 0.8, top = mid - PIC_H / 2 * k;
      tilt(lc, left, top, w, SHOWN * k);
      if (f) lc.drawImage(f, f.width * j / n, 0, f.width / n, f.height, 0, 0, w, SHOWN * k);
      else lc.fillRect(0, 0, w, SHOWN * k);
    }
  }
  function draw(dt) {
    var i, j, list = [], taken = [];
    copyFrames();
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, layer.width, layer.height);
    lc.save(); clipScreen(lc);
    for (i = 0; i < COUNT; i++) {
      // left edge of the slide, repeated around the loop so the screen is always full
      var base = mod(i * PITCH - pos + PITCH, SET) - PITCH;
      for (j = -1; j <= 1; j++) {
        var x0 = base + j * SET, cx = x0 + HALF;
        if (cx < -HALF * 2 || cx > VW + HALF * 2) continue;
        var t = (cx - VW / 2) / (VW / 2), a = Math.min(1, Math.abs(t));
        var angle = -(t < 0 ? -1 : 1) * MAX * Math.pow(1 - a, 0.85);
        panel(i, cx, angle);
        // caption and dot stay at the panel's edge that is closest to us (same rule as on the site)
        var r = Math.abs(angle) * Math.PI / 180, near = D / (D - HALF * Math.sin(r));
        var nx = HALF * Math.cos(r) * near, dx = angle > 0 ? HALF - nx : HALF + nx, lift = (near - 1) * PIC_H / 2;
        var left = x0 + dx, on = cx - HALF >= 0 && cx + HALF <= VW && left >= 0 && left + 180 <= VW;
        list.push({ id: i + ":" + j, i: i, left: left, lift: lift, prio: a, on: on });
      }
    }
    // captions yield to the one nearer the centre when they would overlap; they fade in and out like on the site
    list.sort(function (p, q) { return p.prio - q.prio; });
    list.forEach(function (c) {
      if (c.on) {
        if (taken.some(function (l) { return Math.abs(l - c.left) < 188; })) c.on = false; else taken.push(c.left);
      }
      var was = shown[c.i] === undefined ? (c.on ? 1 : 0) : shown[c.i];
      if (c.prio > 0.9 && !c.on) return;
      var alpha = c.on ? Math.min(1, was + dt * 4) : Math.max(0, was - dt * 4);
      shown[c.i] = alpha;
      if (!alpha) return;
      lc.globalAlpha = alpha;
      tilt(lc, c.left - 2, CAP_Y - c.lift - 2, 190, 60);
      lc.drawImage(text, c.i * 380, 0, 380, 120, 0, 0, 190, 60);
      tilt(lc, c.left + 2, DOT_Y - c.lift, 4, 4);
      lc.fillStyle = "#ffffff"; lc.beginPath(); lc.arc(0, 0, 2.2, 0, 2 * Math.PI); lc.fill();
      lc.globalAlpha = 1;
    });
    lc.restore();
    compose();
  }
  // keep a layer by the given strength at the left edge, near the sides, and in the middle of the screen
  function fade(c, w, h, edge, side, middle) {
    var g = c.createLinearGradient(0, 0, w, 0);
    [[0, edge], [0.16, side], [0.36, middle], [0.64, middle], [0.84, side], [1, edge]].forEach(function (s) {
      g.addColorStop(s[0], "rgba(0, 0, 0, " + s[1] + ")");
    });
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "destination-in"; c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "source-over";
  }
  function compose() {
    var k, n = 9, reach = 18 * scale / 4;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(plate, (PLATE_X - RX) * scale, 0, (IW - PLATE_X) * scale, RH * scale);
    ctx.drawImage(patch, 0, (PATCH_Y - RY) * scale, 96 * scale, 160 * scale);
    // long horizontal motion blur, on a copy four times smaller
    qc.clearRect(0, 0, quarter.width, quarter.height); qc.drawImage(layer, 0, 0, quarter.width, quarter.height);
    wc.globalCompositeOperation = "source-over"; wc.clearRect(0, 0, wide.width, wide.height);
    wc.globalCompositeOperation = "lighter"; wc.globalAlpha = 1 / n;
    for (k = 0; k < n; k++) wc.drawImage(quarter, (k / (n - 1) * 2 - 1) * reach, 0);
    wc.globalAlpha = 1;
    fade(wc, wide.width, wide.height, 0.8, 0.3, 0.05);
    tc.clearRect(0, 0, tiny.width, tiny.height); tc.drawImage(quarter, 0, 0, tiny.width, tiny.height);
    fade(lc, layer.width, layer.height, 0.45, 0.82, 1);
    ctx.save(); clipScreen(ctx); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "screen";                // keeps the haze of the cover over the slides
    ctx.globalAlpha = 0.9; ctx.drawImage(layer, 0, 0);
    ctx.globalAlpha = 0.25; ctx.drawImage(layer, 1.5 * scale, 0);  // a slight smear
    ctx.globalAlpha = 1; ctx.drawImage(wide, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over";
    drawButton();
    ctx.restore();
  }
  // the outline of the 250 x 56 pill, every point put through the same perspective as the screen
  function pill(c) {
    var x = VW / 2 - 125, y = BTN_Y - 28, i, a, p;
    c.setTransform(scale, 0, 0, scale, -RX * scale, -RY * scale); c.beginPath();
    for (i = 0; i <= 40; i++) {
      a = i <= 20 ? Math.PI / 2 + Math.PI * i / 20 : -Math.PI / 2 + Math.PI * (i - 21) / 19;
      p = onScreen(x + (i <= 20 ? 28 : 222) + 28 * Math.cos(a), y + 28 + 28 * Math.sin(a));
      c[i ? "lineTo" : "moveTo"](p[0], p[1]);
    }
    c.closePath();
  }
  // the label in narrow strips, each in the screen's plane, with the same soft blur as the screen. Drawn once per size
  function drawLabel() {
    var j, k, n = 13, one = make(), oc = one.getContext("2d");
    one.width = button.width; one.height = button.height;
    for (j = 0; j < n; j++) {
      tilt(oc, VW / 2 - 130 + 260 * j / n, BTN_Y - 15, 260 / n, 30);
      oc.drawImage(text, 520 * j / n, 120, 520 / n + 1, 60, 0, 0, 260 / n + 0.5, 30);
    }
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.clearRect(0, 0, button.width, button.height);
    pill(bc); bc.fillStyle = "rgba(250, 250, 250, 0.09)"; bc.fill();
    bc.setTransform(1, 0, 0, 1, 0, 0);
    for (k = -2; k <= 2; k++) { bc.globalAlpha = [0.12, 0.26, 0.52][2 - Math.abs(k)]; bc.drawImage(one, k * 1.3 * scale, 0); }
    bc.globalAlpha = 1;
  }
  // "Discover Mosaics", 24px above the bottom of the site's window: frosted glass over the slides, then the label
  function drawButton() {
    var a = onScreen(VW / 2 - 140, BTN_Y - 40), b = onScreen(VW / 2 + 140, BTN_Y + 40);
    var x = (a[0] - RX) * scale, y = (a[1] - RY) * scale;
    var w = (b[0] - a[0]) * scale, h = Math.min(canvas.height - y, (b[1] - a[1]) * scale);
    ctx.save(); pill(ctx); ctx.clip(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.9; ctx.fillStyle = "#171719"; ctx.fillRect(x, y, w, h);
    ctx.drawImage(tiny, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    ctx.globalCompositeOperation = "screen"; ctx.drawImage(button, x, y, w, h, x, y, w, h);
    ctx.globalCompositeOperation = "source-over";
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - last < FRAME - 4) return;
    var dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (now - scrolledAt < 200) return;                     // leave the whole frame to scrolling
    pos += AUTO * dt;
    draw(dt);
  }
  function run() {
    var go = ready && seen && !document.hidden;
    videos.forEach(function (v) { if (go) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause(); });
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  for (var i = 0; i < COUNT; i++) {
    var v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.src = DIR + "s" + i + ".mp4";
    videos.push(v);
  }
  var loaded = 0;
  function onLoad() {
    if (++loaded < 3) return;
    ready = true; place(); canvas.classList.add("is-ready"); run();
  }
  plate.onload = patch.onload = text.onload = onLoad;
  plate.src = DIR + "screen-plate.jpg"; patch.src = DIR + "screen-patch.png"; text.src = DIR + "screen-text.png";
  window.addEventListener("resize", place);
  document.addEventListener("scroll", function () { scrolledAt = performance.now(); }, { capture: true, passive: true });
  if (window.ResizeObserver) new ResizeObserver(place).observe(card);
  document.addEventListener("visibilitychange", run);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; run(); }).observe(card);
})();
