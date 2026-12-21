import { useEffect, useRef } from 'react';

/**
 * Interactive 3D network globe, drawn on a 2D canvas (no extra dependencies).
 * - Nodes sit on a sphere and are linked to their nearest neighbours.
 * - Drag to rotate; it keeps spinning slowly and pauses when off screen.
 * - Pulses travel along links to suggest connections being made.
 * - Respects prefers-reduced-motion (renders a still frame).
 */

const LABELS = ['React', 'Django', 'Node.js', 'Python', 'Docker', 'Go', 'Rust', 'TypeScript', 'MongoDB', 'Flutter', 'AWS', 'GraphQL', 'Redis', 'Next.js'];
const NODE_COUNT = 84;
const NEIGHBOURS = 3;

const buildGraph = () => {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < NODE_COUNT; i += 1) {
    const y = 1 - (i / (NODE_COUNT - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    pts.push({ x: Math.cos(t) * r, y, z: Math.sin(t) * r });
  }
  const labelEvery = Math.floor(NODE_COUNT / LABELS.length);
  pts.forEach((p, i) => {
    if (i % labelEvery === 0 && i / labelEvery < LABELS.length) p.label = LABELS[i / labelEvery];
  });

  const edges = new Set();
  pts.forEach((a, i) => {
    pts
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
      .filter((o) => o.j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, NEIGHBOURS)
      .forEach((o) => edges.add(i < o.j ? `${i}-${o.j}` : `${o.j}-${i}`));
  });
  return { pts, edges: [...edges].map((e) => e.split('-').map(Number)) };
};

const NetworkGlobe = ({ className = '' }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { pts, edges } = buildGraph();

    let size = 0;
    let dpr = 1;
    let rotY = 0.6;
    let rotX = 0.38;
    let velY = reduce ? 0 : 0.0035;
    let velX = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let visible = true;
    let raf = 0;
    const pulses = [];
    let nextPulse = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      size = rect.width;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const project = (p) => {
      const cy = Math.cos(rotY);
      const sy = Math.sin(rotY);
      const cx = Math.cos(rotX);
      const sx = Math.sin(rotX);
      const x1 = p.x * cy + p.z * sy;
      const z1 = -p.x * sy + p.z * cy;
      const y2 = p.y * cx - z1 * sx;
      const z2 = p.y * sx + z1 * cx;
      const fov = 2.6;
      const scale = fov / (fov + z2);
      const R = size * 0.3;
      return { sx: size / 2 + x1 * R * scale, sy: size / 2 + y2 * R * scale, z: z2, scale };
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, size, size);

      // soft core glow
      const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.5);
      g.addColorStop(0, 'rgba(8,166,184,0.20)');
      g.addColorStop(1, 'rgba(8,166,184,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);

      const proj = pts.map(project);

      // links
      ctx.lineWidth = 1;
      edges.forEach(([a, b]) => {
        const pa = proj[a];
        const pb = proj[b];
        const depth = (pa.z + pb.z) / 2; // -1 front .. 1 back
        const alpha = 0.07 + 0.3 * (1 - (depth + 1) / 2);
        ctx.strokeStyle = `rgba(94,214,230,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
        ctx.stroke();
      });

      // pulses travelling along links
      if (!reduce && time > nextPulse) {
        pulses.push({ e: edges[Math.floor(Math.random() * edges.length)], t: 0 });
        nextPulse = time + 260;
      }
      for (let i = pulses.length - 1; i >= 0; i -= 1) {
        const p = pulses[i];
        p.t += 0.02;
        if (p.t >= 1) { pulses.splice(i, 1); continue; }
        const pa = proj[p.e[0]];
        const pb = proj[p.e[1]];
        const x = pa.sx + (pb.sx - pa.sx) * p.t;
        const y = pa.sy + (pb.sy - pa.sy) * p.t;
        ctx.fillStyle = 'rgba(251,191,36,0.95)';
        ctx.shadowColor = 'rgba(251,191,36,0.9)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // nodes (back to front)
      const order = proj.map((p, i) => i).sort((a, b) => proj[b].z - proj[a].z);
      order.forEach((i) => {
        const p = proj[i];
        const front = 1 - (p.z + 1) / 2; // 0 back .. 1 front
        const labelled = pts[i].label;
        const r = (labelled ? 4.2 : 2.4) * p.scale * (0.7 + 0.5 * front);
        ctx.fillStyle = labelled ? `rgba(8,166,184,${0.55 + 0.45 * front})` : `rgba(148,226,236,${0.25 + 0.6 * front})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
        ctx.fill();
        if (labelled && front > 0.45) {
          ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
          const text = labelled;
          const tw = ctx.measureText(text).width;
          const bx = p.sx + 9 + tw + 14 > size - 4 ? p.sx - 9 - tw - 14 : p.sx + 9;
          const by = p.sy - 11;
          ctx.fillStyle = `rgba(15,27,45,${0.55 + 0.4 * front})`;
          ctx.strokeStyle = `rgba(94,214,230,${0.3 * front + 0.1})`;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw + 14, 22, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = `rgba(226,244,248,${0.5 + 0.5 * front})`;
          ctx.fillText(text, bx + 7, by + 15);
        }
      });
    };

    const loop = (time) => {
      if (visible) {
        if (!dragging) {
          rotY += velY;
          rotX += velX;
          velX *= 0.94;
          if (!reduce) velY += (0.0035 - velY) * 0.03;
          rotX += (0.38 - rotX) * 0.01;
        }
        draw(time);
      }
      raf = requestAnimationFrame(loop);
    };

    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.008;
      rotX = Math.max(-1.1, Math.min(1.1, rotX + dy * 0.006));
      velY = dx * 0.0016;
      if (reduce) draw(0);
    };
    const onUp = () => { dragging = false; };

    resize();
    draw(0);
    const ro = new ResizeObserver(() => { resize(); draw(0); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.05 });
    io.observe(canvas);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    if (!reduce) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`block aspect-square w-full cursor-grab touch-pan-y active:cursor-grabbing ${className}`}
      role="img"
      aria-label="Interactive 3D globe of connected developers. Drag to rotate."
    />
  );
};

export default NetworkGlobe;