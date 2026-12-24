// The home page's magic circle, redrawn as it turns and printed live onto the paper.
import * as THREE from 'three';
import { INK } from './paint.js';

export async function createMagicCircle(leaf, page) {
  const element = leaf.querySelector('.circle'), symbols = [...element.querySelectorAll('p')];
  // Where the circle sits on the page, with room for the symbols that overhang it
  const em = parseFloat(getComputedStyle(element).fontSize), size = element.offsetWidth, margin = em * 4;
  let x = -margin, y = -margin;
  for (let node = element; node !== leaf; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  const span = size + 2 * margin;

  const art = new Image();
  art.src = element.querySelector('img').src;
  await art.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const scale = 1024 / span, ctx = canvas.getContext('2d');
  // Rasterise the drawing once
  const ring = document.createElement('canvas');
  ring.width = ring.height = Math.ceil(size * scale);
  ring.getContext('2d').drawImage(art, 0, 0, ring.width, ring.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const marks = symbols.map(symbol => ({
    x: (margin + parseFloat(symbol.style.getPropertyValue('--x')) / 100 * size) * scale,
    y: (margin + parseFloat(symbol.style.getPropertyValue('--y')) / 100 * size) * scale,
    order: Number(symbol.style.getPropertyValue('--i')),
    label: symbol.textContent.trim(),
    framed: !symbol.classList.contains('centre'),
    path: new Path2D(document.querySelector(symbol.querySelector('use').getAttribute('href') + ' path').getAttribute('d')),
    length: document.querySelector(symbol.querySelector('use').getAttribute('href') + ' path').getTotalLength(),
  }));

  let previous = -1;
  return {
    texture,
    area: new THREE.Vector4(x / page.width, 1 - (y + span) / page.height, span / page.width, span / page.height),
    draw(seconds) {
      if (seconds - previous < 0.03) return;
      previous = seconds;
      ctx.clearRect(0, 0, 1024, 1024);
      ctx.save();
      ctx.translate(512, 512);
      ctx.rotate(seconds / 120 * Math.PI * 2);
      ctx.drawImage(ring, -ring.width / 2, -ring.height / 2);
      ctx.restore();

      const radius = 3.05 * em * scale, glyph = 2.9 * em * scale;
      ctx.textAlign = 'center';
      ctx.font = `700 ${em * scale}px "Alegreya Sans"`;
      for (const mark of marks) {
        if (mark.framed) {
          ctx.beginPath();
          ctx.ellipse(mark.x, mark.y, radius, radius * 1.01, 0.3, 0, 7);
          ctx.fillStyle = '#f8e3ad';
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4.5 * scale;
          ctx.stroke();
        }
        // The symbols are drawn one after another, two seconds apart
        const drawn = Math.min(1, ((seconds - mark.order * 2) % 10 + 10) % 10 / 1.1);
        ctx.save();
        ctx.translate(mark.x - glyph / 2, mark.y - glyph * 0.68);
        ctx.scale(glyph / 48, glyph / 48);
        ctx.setLineDash([mark.length * drawn, 1000]);
        ctx.lineWidth = 5.5;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.strokeStyle = '#a11be0';
        ctx.stroke(mark.path);
        ctx.restore();
        ctx.fillStyle = INK;
        ctx.fillText(mark.label, mark.x, mark.y + 1.45 * em * scale);
      }
      texture.needsUpdate = true;
    },
  };
}
