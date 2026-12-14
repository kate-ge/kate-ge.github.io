/* Mosaics case. 1) Water-like waves spread from the project name, after the reference (60fps.design, Atlys). Each press
   of the name sends a short group of ripples: the front ring is wide, the ones behind it are narrower and weaker, and the
   group stretches as it travels. The water is lit from the top left, so a ring has a light side and a shadow side. Near
   the name the rings follow the letters, farther away they get rounder, and they never repeat exactly.
   2) The sticky back bar is see-through while it rests at the top of the panel, so the waves are not cut off. */
(function () {
  var panel = document.querySelector(".case.has-waves");
  if (!panel) return;
  function stuck() { panel.classList.toggle("is-stuck", panel.getBoundingClientRect().top < 19.5); }
  stuck();
  window.addEventListener("scroll", function () { scrolledAt = performance.now(); stuck(); }, { passive: true });
  window.addEventListener("resize", stuck);

  var link = panel.querySelector(".case-site"), box = panel.querySelector(".case-waves");
  if (!link || !box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var PAD = 200;                               // px: canvas margin around the name
  var EVERY = 3500, FIRST = 600, LIFE = 7000;  // ms: a group leaves with each press of the name (css: case-press)
  var FAST = 55, SLOW = 14, TAU = 1.5;         // the front starts at FAST px/s and settles to SLOW px/s
  var LX = -0.45, LY = -0.89;                  // where the light comes from: top, a little to the left
  function radius(sec) { return 1.5 + SLOW * sec + (FAST - SLOW) * TAU * (1 - Math.exp(-sec / TAU)); }
  var REACH = radius(LIFE / 1000), STEPS = Math.ceil((REACH + 60) * 2);   // the lookup tables use half pixels
  function chance(n, k) { var x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  var canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  box.appendChild(canvas);
  var scrolledAt = -1000, W = 0, H = 0, dist = null, img = null, grain = null, side = null, warpA = null, warpB = null, raf = 0, seen = true, drawn = 0;

  // exact distance transform along one line (Felzenszwalb and Huttenlocher), f and d are squared distances
  function line(f, n, d, v, z) {
    var k = 0, q, s;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (q = 1; q < n; q++) {
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function build() {
    var w = link.offsetWidth, h = link.offsetHeight;
    if (!w || !h) return;
    W = w + PAD * 2; H = h + PAD * 2;
    canvas.width = W; canvas.height = H;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    canvas.style.left = -PAD + "px"; canvas.style.top = -PAD + "px";
    var cs = getComputedStyle(link), text = link.textContent;
    ctx.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    if ("letterSpacing" in ctx && cs.letterSpacing !== "normal") ctx.letterSpacing = cs.letterSpacing;
    var m = ctx.measureText(text), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
    ctx.save(); ctx.translate(PAD, PAD + h / 2 + (up - down) / 2); ctx.scale(w / m.width, 1);
    ctx.fillText(text, 0, 0); ctx.restore();
    var a = ctx.getImageData(0, 0, W, H).data, n = Math.max(W, H), x, y, i;
    var f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    var sq = new Float64Array(W * H);
    for (i = 0; i < W * H; i++) sq[i] = a[i * 4 + 3] > 110 ? 0 : 1e9;
    for (x = 0; x < W; x++) {
      for (y = 0; y < H; y++) f[y] = sq[y * W + x];
      line(f, H, d, v, z);
      for (y = 0; y < H; y++) sq[y * W + x] = d[y];
    }
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) f[x] = sq[y * W + x];
      line(f, W, d, v, z);
      for (x = 0; x < W; x++) sq[y * W + x] = d[x];
    }
    var raw = new Float32Array(W * H);
    for (i = 0; i < W * H; i++) raw[i] = Math.sqrt(sq[i]);
    var round = blur(blur(blur(raw, 11), 11), 11);
    dist = new Float32Array(W * H); side = new Float32Array(W * H); grain = new Float32Array(W * H);
    for (i = 0; i < W * H; i++) {
      dist[i] = raw[i] + (round[i] - raw[i]) * ease((raw[i] - 5) / 50);   // letters nearby, rounder farther away
      grain[i] = Math.random() - 0.5;
    }
    var soft = blur(blur(dist, 4), 4);                                   // which way each ring faces the light
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var gx = soft[y * W + Math.min(W - 1, x + 1)] - soft[y * W + Math.max(0, x - 1)];
      var gy = soft[Math.min(H - 1, y + 1) * W + x] - soft[Math.max(0, y - 1) * W + x];
      var len = Math.sqrt(gx * gx + gy * gy) || 1;
      side[y * W + x] = (gx * LX + gy * LY) / len;
    }
    warpA = noise(1); warpB = noise(2);
    img = ctx.createImageData(W, H);
  }
  function blur(src, r) {                      // box blur, first along rows, then along columns
    var tmp = new Float32Array(W * H), out = new Float32Array(W * H), x, y, k, sum;
    for (y = 0; y < H; y++) {
      sum = 0;
      for (k = -r; k <= r; k++) sum += src[y * W + Math.max(0, Math.min(W - 1, k))];
      for (x = 0; x < W; x++) {
        tmp[y * W + x] = sum / (2 * r + 1);
        sum += src[y * W + Math.min(W - 1, x + r + 1)] - src[y * W + Math.max(0, x - r)];
      }
    }
    for (x = 0; x < W; x++) {
      sum = 0;
      for (k = -r; k <= r; k++) sum += tmp[Math.max(0, Math.min(H - 1, k)) * W + x];
      for (y = 0; y < H; y++) {
        out[y * W + x] = sum / (2 * r + 1);
        sum += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
      }
    }
    return out;
  }
  function noise(seed) {                       // smooth random field from -1 to 1, one bump about every 46px
    var cell = 46, out = new Float32Array(W * H), x, y;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var cx = Math.floor(x / cell), cy = Math.floor(y / cell), fx = ease(x / cell - cx), fy = ease(y / cell - cy);
      var a = chance(cx + cy * 57, seed), b = chance(cx + 1 + cy * 57, seed);
      var c = chance(cx + (cy + 1) * 57, seed), d = chance(cx + 1 + (cy + 1) * 57, seed);
      out[y * W + x] = 2 * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) - 1;
    }
    return out;
  }
  // the height of the water at every distance from the name, all groups that are still alive added together
  function surface(now) {
    var h = new Float32Array(STEPS + 1), k, n, age;
    for (k = Math.floor((now - FIRST) / EVERY); k >= 0 && (age = now - FIRST - k * EVERY) < LIFE; k--) {
      // no two presses are quite the same: strength, speed and width of the rings differ a little
      var r = radius(age / 1000) * (0.93 + 0.14 * chance(k, 3));
      var amp = (0.82 + 0.36 * chance(k, 4)) * ease(age / 500) * (1 - age / LIFE) * 1.5 / Math.sqrt(1 + r / 45);
      var front = (19 + 0.13 * r) * (0.85 + 0.3 * chance(k, 5)), tail = 14 + 0.28 * r, phase = 0, prev = 0;
      for (n = STEPS; n >= 0; n--) {                        // from the outside in
        var u = r - n / 2;                                  // how far behind the front
        var env = u < 0 ? Math.exp(-u * u / 70) : Math.exp(-u / tail);
        var len = front * (1 - 0.48 * Math.min(1, Math.max(0, u) / (2.6 * front)));   // rings get tighter behind
        phase += (u - prev) / len; prev = u;
        if (n === STEPS) phase = u / front;
        if (env > 0.01) h[n] += amp * env * Math.cos(6.2832 * phase);
      }
    }
    return h;
  }
  function draw(now) {
    if (!dist) return;
    var dark = document.documentElement.getAttribute("data-theme") === "dark", px = img.data, i, n;
    var h = surface(now), slope = new Float32Array(STEPS + 1);
    for (n = 1; n < STEPS; n++) slope[n] = (h[n + 1] - h[n - 1]) * 2.6;   // height change per px, scaled to about -1..1
    var wa = Math.cos(now / 2300), wb = Math.sin(now / 2300);
    for (i = 0; i < W * H; i++) {
      var raw = dist[i], wob = Math.min(5.5, raw * 0.07);
      var at = Math.max(0, Math.min(STEPS - 1.001, (raw + wob * (warpA[i] * wa + warpB[i] * wb)) * 2));
      var low = at | 0, part = at - low;
      var v = 0.8 * (slope[low] + (slope[low + 1] - slope[low]) * part) * side[i] + 0.45 * (h[low] + (h[low + 1] - h[low]) * part);
      if (raw > REACH * 0.65) v *= 1 - ease((raw - REACH * 0.65) / (REACH * 0.5));
      var lit = v > 0 ? Math.min(1, v) : 0, shade = v < 0 ? Math.min(1, -v) : 0, j = i * 4, alpha;
      if (dark) {                              // shadows carry the wave, the lit side is only a touch lighter
        if (lit) { px[j] = 126; px[j + 1] = 128; px[j + 2] = 130; alpha = 0.13 * lit; }
        else { px[j] = px[j + 1] = px[j + 2] = 0; alpha = 0.5 * shade; }
      } else {
        if (lit) { px[j] = px[j + 1] = px[j + 2] = 255; alpha = Math.min(1, 1.3 * lit); }
        else { px[j] = 21; px[j + 1] = 22; px[j + 2] = 23; alpha = 0.11 * shade; }
      }
      px[j + 3] = alpha > 0.003 ? alpha * 255 + grain[i] * 1.6 + 0.5 : 0;
    }
    ctx.putImageData(img, 0, 0);
  }
  function tick(now) {
    if (now - drawn > 30 && now - scrolledAt > 200) { drawn = now; draw(now); }   // never while scrolling
    raf = requestAnimationFrame(tick);
  }
  function run() {
    var go = seen && !document.hidden;
    if (go && !raf) raf = requestAnimationFrame(tick);
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function start() {
    build(); run();
    if (window.ResizeObserver) new ResizeObserver(build).observe(link);
    new MutationObserver(build).observe(link, { childList: true, characterData: true, subtree: true });
    document.addEventListener("visibilitychange", run);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; run(); }).observe(box.parentNode);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
