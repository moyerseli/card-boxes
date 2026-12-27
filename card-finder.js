// Finds a trading card in a camera frame and flattens it to a straight-on picture. Uses OpenCV (vendor/opencv.js).
window.CardFinder = (() => {
  let cv = null, loading = null;
  const load = () => loading ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'vendor/opencv.js'; s.onerror = () => { loading = null; no(new Error('load')); };
    s.onload = async () => { try { let m = window.cv; if (m instanceof Promise) m = await m; if (!m.Mat) await new Promise(r => m.onRuntimeInitialized = r); cv = m; ok(true); } catch (e) { loading = null; no(e); } };
    document.head.append(s);
  });
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Corners in order: top left, top right, bottom right, bottom left
  function order(p) {
    const cx = p.reduce((s, q) => s + q[0], 0) / 4, cy = p.reduce((s, q) => s + q[1], 0) / 4;
    const r = [...p].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    let k = 0; r.forEach((q, i) => { if (q[0] + q[1] < r[k][0] + r[k][1]) k = i; });
    return [0, 1, 2, 3].map(i => r[(k + i) % 4]);
  }
  function plausible(q, W, H) {
    const [a, b, c, d] = q, w = (dist(a, b) + dist(d, c)) / 2, h = (dist(a, d) + dist(b, c)) / 2, r = Math.max(w, h) / Math.min(w, h);
    if (!(r > 1.14 && r < 1.95)) return false;                                      // cards 1.4, graded slabs about 1.65
    if (Math.max(dist(a, b), dist(d, c)) / Math.min(dist(a, b), dist(d, c)) > 1.35 || Math.max(dist(a, d), dist(b, c)) / Math.min(dist(a, d), dist(b, c)) > 1.35) return false;
    for (let i = 0; i < 4; i++) {
      const p = q[i], u = q[(i + 1) % 4], v = q[(i + 3) % 4];
      if (Math.abs(((u[0] - p[0]) * (v[0] - p[0]) + (u[1] - p[1]) * (v[1] - p[1])) / (dist(u, p) * dist(v, p))) > .34) return false;
      if (p[0] < 2 || p[1] < 2 || p[0] > W - 3 || p[1] > H - 3) return false;       // cut off by the frame
    }
    return true;
  }
  // Returns {q: corners from 0 to 1, area: share of the frame} or null
  function find(img) {
    const W = img.width, H = img.height, src = cv.matFromImageData(img), gray = new cv.Mat(), e = new cv.Mat(), k = cv.Mat.ones(3, 3, cv.CV_8U);
    let best = null;
    try {
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY); cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
      for (const [lo, hi] of [[50, 140], [18, 50]]) {
        cv.Canny(gray, e, lo, hi); cv.dilate(e, e, k);
        const list = new cv.MatVector(), tree = new cv.Mat();
        cv.findContours(e, list, tree, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
        for (let i = 0; i < list.size(); i++) {
          const c = list.get(i), box = cv.boundingRect(c);
          if (box.width * box.height > W * H * .05) {
            const hull = new cv.Mat(); cv.convexHull(c, hull); const area = cv.contourArea(hull), per = cv.arcLength(hull, true);
            if (area > W * H * .04 && (!best || area > best.area * W * H)) {
              let q = null;
              for (const eps of [.02, .035, .05]) { const a = new cv.Mat(); cv.approxPolyDP(hull, a, eps * per, true); if (a.rows === 4) q = [0, 1, 2, 3].map(j => [a.data32S[j * 2], a.data32S[j * 2 + 1]]); a.delete(); if (q) break; }
              if (!q) { const r = cv.minAreaRect(hull); if (area / (r.size.width * r.size.height) > .92) q = cv.RotatedRect.points(r).map(p => [p.x, p.y]); }
              if (q) { q = order(q); let s = 0; q.forEach((p, j) => { const n = q[(j + 1) % 4]; s += p[0] * n[1] - n[0] * p[1]; }); if (area / Math.abs(s / 2) > .88 && plausible(q, W, H)) best = { q: q.map(p => [p[0] / W, p[1] / H]), area: area / W / H }; }
            }
            hull.delete();
          }
          c.delete();
        }
        list.delete(); tree.delete();
        if (best) break;
      }
    } finally { src.delete(); gray.delete(); e.delete(); k.delete(); }
    return best;
  }
  // Straightens the card. canvas in, canvas out.
  function flatten(canvas, q, long = 1500, pad = .012) {
    const W = canvas.width, H = canvas.height, m = [0, 1].map(i => q.reduce((s, p) => s + p[i], 0) / 4);
    const p = q.map(c => [Math.min(W - 1, Math.max(0, (m[0] + (c[0] - m[0]) * (1 + pad * 2)) * W)), Math.min(H - 1, Math.max(0, (m[1] + (c[1] - m[1]) * (1 + pad * 2)) * H))]);
    let w = (dist(p[0], p[1]) + dist(p[3], p[2])) / 2, h = (dist(p[0], p[3]) + dist(p[1], p[2])) / 2; const s = Math.min(1, long / Math.max(w, h)); w = Math.max(8, Math.round(w * s)); h = Math.max(8, Math.round(h * s));
    // Only the part around the card is copied, to keep phones fast
    const x0 = Math.floor(Math.min(...p.map(c => c[0]))), y0 = Math.floor(Math.min(...p.map(c => c[1]))), cw = Math.ceil(Math.max(...p.map(c => c[0]))) - x0 + 1, ch = Math.ceil(Math.max(...p.map(c => c[1]))) - y0 + 1;
    const src = cv.matFromImageData(canvas.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, cw, ch)), dst = new cv.Mat();
    const a = cv.matFromArray(4, 1, cv.CV_32FC2, p.flatMap(c => [c[0] - x0, c[1] - y0])), b = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w, 0, w, h, 0, h]), M = cv.getPerspectiveTransform(a, b);
    cv.warpPerspective(src, dst, M, new cv.Size(w, h), cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar());
    const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(dst.data), w, h), 0, 0);
    [src, dst, a, b, M].forEach(x => x.delete()); return out;
  }
  const gray = (c, w, h) => { const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; return g; };
  // A tiny fingerprint, to tell the card just taken from a new card or its other side
  const print = c => { const g = gray(c, 20, 28), m = g.reduce((a, b) => a + b, 0) / g.length; let n = 0; g.forEach((v, i) => { g[i] = v - m; n += g[i] * g[i]; }); n = Math.sqrt(n) || 1; return g.map(v => v / n); };
  const alike = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const sharp = c => { const w = Math.min(480, c.width), h = Math.round(w * c.height / c.width), g = gray(c, w, h); let s = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l * l; } return s / (w * h); };
  return { load, find, flatten, print, alike, sharp };
})();
