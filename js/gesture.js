// Turns a drawn stroke into what it does. Works at any size and drawing direction.
//   circle -> home, triangle -> projects, zigzag -> toolkit, spiral -> contact
//   A chevron depends on where it points: up -> experience, right -> next page, left -> previous page, down -> library
const Gesture = (() => {
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  // Evenly spaced points along the stroke
  function resample(points, count) {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
    const step = total / (count - 1), out = [points[0]];
    let need = step;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], length = distance(a, b);
      let at = need;
      for (; at <= length && out.length < count; at += step) {
        out.push({ x: a.x + (b.x - a.x) * at / length, y: a.y + (b.y - a.y) * at / length });
      }
      need = at - length;
    }
    return { points: out, total };
  }

  const smooth = points => points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
  });

  // The outline a rubber band would make around the stroke
  function hull(points) {
    const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
    const half = list => {
      const out = [];
      for (const p of list) {
        while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
        out.push(p);
      }
      return out.slice(0, -1);
    };
    return [...half(sorted), ...half(sorted.reverse())];
  }

  // How much of the outline the biggest triangle inside it can fill: 1 for a triangle,
  // but only 0.41 for a circle, and the same 0.41 for any oval however squashed.
  function triangularity(points) {
    const outline = hull(points);
    let area = 0, best = 0;
    for (let i = 1; i < outline.length - 1; i++) area += cross(outline[0], outline[i], outline[i + 1]);
    for (let i = 0; i < outline.length; i++) {
      for (let j = i + 1; j < outline.length; j++) {
        for (let k = j + 1; k < outline.length; k++) best = Math.max(best, Math.abs(cross(outline[i], outline[j], outline[k])));
      }
    }
    return area ? best / Math.abs(area) : 0;
  }

  // Does one end of the stroke curl into the middle? True for a spiral, not for a circle drawn round twice.
  function curlsInward(points) {
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    const radius = list => list.reduce((sum, p) => sum + distance(p, centre), 0) / list.length;
    const tail = Math.ceil(points.length * 0.12);
    return Math.min(radius(points.slice(0, tail)), radius(points.slice(-tail))) < 0.55 * Math.max(...points.map(p => distance(p, centre)));
  }

  // Which way a chevron's tip points, from the average direction of its two legs
  function pointing(corner, start, end) {
    const legs = [distance(start, corner), distance(corner, end)];
    const x = (corner.x - start.x) / legs[0] + (corner.x - end.x) / legs[1];
    const y = (corner.y - start.y) / legs[0] + (corner.y - end.y) / legs[1];
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'next' : 'previous';
    return y < 0 ? 'experience' : 'library';
  }

  function recognise(raw) {
    if (raw.length < 6) return null;
    const { points: even, total } = resample(raw, 48);
    if (total < 140) return null;
    const points = smooth(even);
    const start = points[0], end = points[points.length - 1], gap = distance(start, end);

    // net: turning with direction. swing: how much of the turning cancels itself out.
    let net = 0, absolute = 0;
    for (let i = 2; i < points.length; i++) {
      const [a, b, c] = [points[i - 2], points[i - 1], points[i]];
      let turn = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      net += turn;
      absolute += Math.abs(turn);
    }
    net = Math.abs(net);
    const swing = absolute - net;

    if (net > Math.PI * 2.5 && curlsInward(points)) return 'contact';
    if (net > Math.PI * 1.1 && gap < total * 0.27) return triangularity(points) > 0.68 ? 'projects' : 'home';

    // Chevron: two straight legs meeting at the point furthest from both ends
    const reachVia = p => distance(p, start) + distance(p, end);
    const corner = points.reduce((best, p) => (reachVia(p) > reachVia(best) ? p : best));
    const legs = [distance(start, corner), distance(corner, end)], reach = legs[0] + legs[1];
    if (total < reach * 1.1 && Math.min(...legs) > reach * 0.25 && gap < reach * 0.85) return pointing(corner, start, end);

    // Zigzag: turns one way, then back the other, and is far longer than it is wide
    if (swing > Math.PI * 0.8 && total > gap * 1.4) return 'toolkit';
    return null;
  }

  return { recognise, resample };
})();
