/* Motor v2: cada site carrega window.SITE (gerado por montar2.py) e este arquivo.
   - cena do hero: a mecânica da moeda desenhada ao vivo num canvas (pose a pose
     onde dá, simulação onde o orgânico importa);
   - moeda que inclina com o ponteiro;
   - trilho de passos que corre com a rolagem;
   - feed de recibos (prévia rotulada como simulação até o lançamento);
   - brinquedo: uma coisa para fazer, não só ler.
   Regra: nada nasce invisível. Sem JS, a página já está inteira. */
(() => {
  const S = window.SITE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = getComputedStyle(document.documentElement);
  const A = css.getPropertyValue('--a').trim() || '#fff';
  const A2 = css.getPropertyValue('--a2').trim() || A;
  const INK = '#F3F1EC';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[(Math.random() * arr.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const hexA = (hex, a) => {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  /* ---------- aviso e links que ainda não existem ---------- */
  const toastEl = $('[data-toast]');
  const toast = msg => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => toastEl.classList.remove('on'), 2600);
  };
  $$('[data-link]').forEach(a => {
    const url = (S.links || {})[a.dataset.link];
    if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; return; }
    a.setAttribute('aria-disabled', 'true');
    a.removeAttribute('href');
    a.setAttribute('role', 'link');
    a.tabIndex = 0;
    const msg = (S.soon || {})[a.dataset.link] || 'Opens at launch.';
    a.addEventListener('click', () => toast(msg));
    a.addEventListener('keydown', e => { if (e.key === 'Enter') toast(msg); });
  });

  /* ---------- canvas genérico: DPR, tamanho, laço só quando visível ---------- */
  function stage(canvas, frame) {
    const ctx = canvas.getContext('2d');
    const st = { w: 0, h: 0, t: 0, run: true, resized: true, ptr: { x: -9999, y: -9999, on: false } };
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const d = Math.min(devicePixelRatio || 1, 2);
      st.w = r.width; st.h = r.height;
      canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      st.resized = true;
    };
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(canvas);
    const host = canvas.parentElement;
    host.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      st.ptr.x = e.clientX - r.left; st.ptr.y = e.clientY - r.top; st.ptr.on = true;
    });
    host.addEventListener('pointerleave', () => { st.ptr.on = false; st.ptr.x = st.ptr.y = -9999; });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => { st.run = es[0].isIntersecting; }).observe(canvas);
    }
    let last = performance.now();
    const loop = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (st.run) { st.t += dt; ctx.clearRect(0, 0, st.w, st.h); frame(ctx, st, dt); st.resized = false; }
      requestAnimationFrame(loop);
    };
    if (reduced) {
      // um quadro parado, já com a cena "andada"
      for (let i = 0; i < 240; i++) { st.t += 1 / 60; ctx.clearRect(0, 0, st.w, st.h); frame(ctx, st, 1 / 60); st.resized = false; }
    } else requestAnimationFrame(loop);
    return st;
  }

  /* centro e raio da moeda dentro do canvas do hero */
  const heroCanvas = $('canvas.scene');
  const coinStage = $('.coin-stage');
  const coinGeo = () => {
    const c = heroCanvas.getBoundingClientRect();
    const s = coinStage.getBoundingClientRect();
    return { x: s.left - c.left + s.width / 2, y: s.top - c.top + s.height / 2, r: s.width * 0.41 };
  };

  // poeira de fundo, comum às cenas
  const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: rnd(.2, 1), p: rnd(0, 6.28) }));
  function drawDust(ctx, st) {
    for (const d of dust) {
      const a = 0.08 + 0.18 * d.z * (0.5 + 0.5 * Math.sin(st.t * 0.8 + d.p));
      ctx.fillStyle = hexA(INK, a);
      const x = ((d.x * st.w + st.t * 6 * d.z) % st.w), y = d.y * st.h;
      ctx.fillRect(x, y, 1.6 * d.z, 1.6 * d.z);
    }
  }
  const heart = (ctx, x, y, s) => {
    ctx.beginPath(); ctx.moveTo(x, y + s * .9);
    ctx.bezierCurveTo(x - s * 1.6, y - s * .2, x - s * .6, y - s * 1.3, x, y - s * .4);
    ctx.bezierCurveTo(x + s * .6, y - s * 1.3, x + s * 1.6, y - s * .2, x, y + s * .9);
    ctx.fill();
  };
  const bez = (e, x0, y0, cx, cy, x1, y1) => [
    (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cx + e * e * x1,
    (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cy + e * e * y1,
  ];

  /* ================= CENAS DO HERO ================= */
  const scenes = {
    /* LOAFY: anéis de holders em volta da moeda. A taxa sai da moeda em arco e cai
       em quem segura; quem segura há mais tempo cresce. De vez em quando alguém vende
       e sai do anel (vira poeira); entra um holder novo, pequeno. */
    loafy() {
      let G, holders = [], fees = [], gone = [], acc = 0, sellAcc = 0;
      const mk = (ring, age = 0) => ({ ring, a: rnd(0, 6.28), sp: rnd(.05, .12) * (ring % 2 ? -1 : 1), age, glow: 0 });
      const rings = [1.32, 1.66, 2.05];
      for (let i = 0; i < 54; i++) holders.push(mk(i % 3, rnd(0, 40)));
      const pos = h => {
        const R = G.r * rings[h.ring];
        return { x: G.x + Math.cos(h.a) * R, y: G.y + Math.sin(h.a) * R * 0.36 };
      };
      return (ctx, st, dt) => {
        if (!G || st.resized) G = coinGeo();
        drawDust(ctx, st);
        ctx.lineWidth = 1;
        rings.forEach((k, i) => {
          ctx.strokeStyle = hexA(A, 0.10 + i * 0.03);
          ctx.beginPath(); ctx.ellipse(G.x, G.y, G.r * k, G.r * k * 0.36, 0, 0, 6.283); ctx.stroke();
        });
        acc += dt;
        while (acc > 0.11) {
          acc -= 0.11;
          const h = pick(holders), a0 = rnd(0, 6.28);
          fees.push({ h, x0: G.x + Math.cos(a0) * G.r * 0.6, y0: G.y + Math.sin(a0) * G.r * 0.6, t: 0, d: rnd(.9, 1.4), lift: rnd(60, 160) });
        }
        sellAcc += dt;
        if (sellAcc > 2.6) {
          sellAcc = 0;
          const i = (Math.random() * holders.length) | 0;
          const p = pos(holders[i]);
          for (let k = 0; k < 14; k++) gone.push({ x: p.x, y: p.y, vx: rnd(-60, 60), vy: rnd(-70, 10), life: 1 });
          holders[i] = mk(holders[i].ring, 0);
        }
        for (const h of holders) {
          h.a += h.sp * dt; h.age += dt; h.glow = Math.max(0, h.glow - dt * 1.6);
          let { x, y } = pos(h);
          if (st.ptr.on) {
            const dx = x - st.ptr.x, dy = y - st.ptr.y, d = Math.hypot(dx, dy) || 1;
            if (d < 110) { x += dx / d * (110 - d) * 0.35; y += dy / d * (110 - d) * 0.35; }
          }
          const size = 1.6 + Math.min(5.2, h.age * 0.09);
          if (h.glow > 0) { ctx.fillStyle = hexA(A, 0.25 * h.glow); ctx.beginPath(); ctx.arc(x, y, size * 4, 0, 6.283); ctx.fill(); }
          ctx.fillStyle = h.glow > 0.2 ? A : hexA(INK, 0.55 + Math.min(.4, h.age * .01));
          ctx.beginPath(); ctx.arc(x, y, size, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = A;
        fees = fees.filter(f => {
          f.t += dt / f.d;
          if (f.t >= 1) { f.h.glow = 1; f.h.age += 0.6; return false; }
          const e = easeOut(f.t), p = pos(f.h);
          const [x, y] = bez(e, f.x0, f.y0, (f.x0 + p.x) / 2, Math.min(f.y0, p.y) - f.lift, p.x, p.y);
          ctx.globalAlpha = 0.35 + 0.65 * Math.sin(Math.PI * f.t);
          ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.283); ctx.fill();
          return true;
        });
        ctx.globalAlpha = 1;
        gone = gone.filter(g => {
          g.life -= dt * 0.8; g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 60 * dt;
          ctx.fillStyle = hexA('#8a8a8a', Math.max(0, g.life) * 0.6);
          ctx.fillRect(g.x, g.y, 2, 2);
          return g.life > 0;
        });
      };
    },

    /* WICK: gráfico de velas correndo. Cada vela vermelha pega fogo e a chama sobe;
       o contador de queima soma. */
    wick() {
      let G, candles = [], flames = [], price = 0.5, burned = 0;
      const W = 16, GAP = 9, SPEED = 34;
      const burnEl = $('[data-burn]');
      const add = x => {
        const o = price, c = clamp(o + rnd(-0.09, 0.085), 0.12, 0.88);
        const hi = Math.max(o, c) + rnd(0, .05), lo = Math.min(o, c) - rnd(0, .05);
        price = c;
        candles.push({ x, o, c, hi, lo, lit: c < o, fire: 0 });
      };
      return (ctx, st, dt) => {
        if (!G || st.resized) { G = coinGeo(); if (!candles.length) for (let x = -W; x < st.w + W; x += W + GAP) add(x); }
        drawDust(ctx, st);
        const top = st.h * 0.42, bot = st.h * 0.9, Y = v => bot - v * (bot - top);
        ctx.strokeStyle = hexA(INK, 0.05); ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) { const y = top + (bot - top) * i / 4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(st.w, y); ctx.stroke(); }
        for (const c of candles) c.x -= SPEED * dt;
        if (candles[0].x < -W - 4) candles.shift();
        const lastX = candles[candles.length - 1].x;
        if (lastX < st.w + 4) add(lastX + W + GAP);
        // o gráfico some embaixo da coluna do texto (encenação: a frase vem primeiro)
        const wide = st.w > 980;
        const fade = x => wide ? clamp((x - st.w * 0.42) / (st.w * 0.18), 0.06, 1) : 0.3;
        for (const c of candles) {
          const red = c.c < c.o;
          ctx.globalAlpha = fade(c.x);
          if (red && c.lit && c.x < st.w * 0.62) {
            c.lit = false; c.fire = 1; burned += Math.round(rnd(0.4, 2.2) * 1e5);
            if (burnEl) burnEl.textContent = burned.toLocaleString('en-US');
          }
          c.fire = Math.max(0, c.fire - dt * 0.35);
          const col = red ? '#FF3B5C' : '#3BE38A';
          ctx.strokeStyle = hexA(col, 0.8); ctx.beginPath();
          ctx.moveTo(c.x + W / 2, Y(c.hi)); ctx.lineTo(c.x + W / 2, Y(c.lo)); ctx.stroke();
          const y1 = Y(Math.max(c.o, c.c)), y2 = Y(Math.min(c.o, c.c));
          ctx.fillStyle = red ? hexA(col, c.lit ? 0.85 : 0.18) : hexA(col, 0.85);
          ctx.fillRect(c.x, y1, W, Math.max(2, y2 - y1));
          if (c.fire > 0) for (let k = 0; k < 3; k++) flames.push({ x: c.x + rnd(0, W), y: y1, vx: rnd(-8, 8), vy: rnd(-90, -40), life: 1, r: rnd(2, 5) });
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'lighter';
        flames = flames.filter(f => {
          f.life -= dt * 0.9; f.x += f.vx * dt; f.y += f.vy * dt;
          const a = Math.max(0, f.life);
          ctx.fillStyle = hexA(a > .55 ? A : A2, a * 0.5 * fade(f.x));
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 + (1 - a)), 0, 6.283); ctx.fill();
          return f.life > 0;
        });
        ctx.globalCompositeOperation = 'source-over';
      };
    },

    /* CARAMELO: a taxa sai da moeda em arco e cai nos abrigos do chão. Quando a
       barra de um abrigo enche, ele acende e sobe um coração. */
    caramelo() {
      let G, drops = [], hearts = [], acc = 0;
      const shelters = Array.from({ length: 5 }, (_, i) => ({ i, fill: rnd(0, .7), glow: 0 }));
      // abrigos do lado da moeda (desktop) para não brigar com o texto
      const spot = (s, st) => st.w > 980
        ? { x: st.w * (0.58 + s.i * 0.092), y: st.h * 0.86 }
        : { x: st.w * (0.12 + s.i * 0.19), y: st.h * 0.93 };
      return (ctx, st, dt) => {
        if (!G || st.resized) G = coinGeo();
        drawDust(ctx, st);
        acc += dt;
        while (acc > 0.16) {
          acc -= 0.16;
          const s = pick(shelters), a0 = rnd(Math.PI * 0.15, Math.PI * 0.85);
          drops.push({ s, x0: G.x + Math.cos(a0) * G.r * 0.9, y0: G.y + Math.sin(a0) * G.r * 0.9, t: 0, d: rnd(1.1, 1.7) });
        }
        ctx.strokeStyle = hexA(INK, 0.08); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, st.h * 0.86 + 1); ctx.lineTo(st.w, st.h * 0.86 + 1); ctx.stroke();
        for (const s of shelters) {
          const p = spot(s, st); s.glow = Math.max(0, s.glow - dt);
          const w = 54, h = 40;
          if (s.glow > 0) { ctx.fillStyle = hexA(A, 0.18 * s.glow); ctx.beginPath(); ctx.arc(p.x, p.y - h / 2, 70, 0, 6.283); ctx.fill(); }
          ctx.strokeStyle = hexA(s.glow > 0 ? A : INK, 0.6); ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w / 2, p.y - h); ctx.lineTo(p.x, p.y - h - 22); ctx.lineTo(p.x + w / 2, p.y - h); ctx.lineTo(p.x + w / 2, p.y); ctx.stroke();
          ctx.fillStyle = hexA(INK, 0.1); ctx.fillRect(p.x - w / 2, p.y + 10, w, 3);
          ctx.fillStyle = A; ctx.fillRect(p.x - w / 2, p.y + 10, w * s.fill, 3);
        }
        ctx.fillStyle = A;
        drops = drops.filter(f => {
          f.t += dt / f.d;
          const p = spot(f.s, st); p.y -= 30;
          if (f.t >= 1) {
            f.s.fill += 0.06;
            if (f.s.fill >= 1) { f.s.fill = 0; f.s.glow = 1; hearts.push({ x: p.x, y: p.y - 30, life: 1 }); }
            return false;
          }
          const [x, y] = bez(easeOut(f.t), f.x0, f.y0, (f.x0 + p.x) / 2, Math.min(f.y0, p.y) - 80, p.x, p.y);
          ctx.globalAlpha = 0.4 + 0.6 * Math.sin(Math.PI * f.t);
          ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.283); ctx.fill();
          return true;
        });
        ctx.globalAlpha = 1;
        hearts = hearts.filter(h => {
          h.life -= dt * 0.5; h.y -= 40 * dt;
          ctx.fillStyle = hexA(A, Math.max(0, h.life));
          heart(ctx, h.x, h.y, 9 * (1.4 - h.life * .4));
          return h.life > 0;
        });
      };
    },

    /* COO: carteiras espalhadas pela cidade. A cada rodada sai uma onda da moeda;
       quem a onda toca recebe COO e acende. A bola de neve cresce. */
    coo() {
      let G, dots = [], waves = [], acc = 1.8, round = 1200;
      const roundEl = $('[data-round]');
      const seed = st => {
        dots = Array.from({ length: Math.round(st.w * st.h / 5200) }, () => ({ x: rnd(0, st.w), y: rnd(0, st.h), on: 0, p: rnd(0, 6.28) }));
      };
      return (ctx, st, dt) => {
        if (!G || st.resized) { G = coinGeo(); seed(st); }
        acc += dt;
        if (acc > 2.8) {
          acc = 0; round++; waves.push({ r: G.r, life: 1 });
          if (roundEl) roundEl.textContent = '#' + round;
          const lit = dots.filter(d => d.on > 0).length;
          if (lit > dots.length * 0.7) dots.forEach(d => { if (Math.random() < .5) d.on = 0; });
        }
        waves = waves.filter(w => {
          const prev = w.r; w.r += 260 * dt; w.life -= dt * 0.32;
          ctx.strokeStyle = hexA(A, Math.max(0, w.life) * 0.5); ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(G.x, G.y, w.r, 0, 6.283); ctx.stroke();
          for (const d of dots) {
            if (d.on) continue;
            const dd = Math.hypot(d.x - G.x, d.y - G.y);
            if (dd > prev && dd <= w.r && Math.random() < 0.35) d.on = 0.01;
          }
          return w.life > 0;
        });
        for (const d of dots) {
          let { x, y } = d;
          if (st.ptr.on) { const dx = x - st.ptr.x, dy = y - st.ptr.y, dd = Math.hypot(dx, dy) || 1; if (dd < 90) { x += dx / dd * (90 - dd) * .3; y += dy / dd * (90 - dd) * .3; } }
          if (d.on) {
            d.on = Math.min(2, d.on + dt);
            const k = d.on < 1.2 ? 1 - Math.abs(d.on - .6) / .6 : 0;
            if (k > 0) { ctx.fillStyle = hexA(A, .3 * k); ctx.beginPath(); ctx.arc(x, y, 10 * k + 3, 0, 6.283); ctx.fill(); }
            ctx.fillStyle = A; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.283); ctx.fill();
          } else {
            ctx.fillStyle = hexA(INK, 0.16 + 0.1 * Math.sin(st.t + d.p)); ctx.fillRect(x - 1, y - 1, 2, 2);
          }
        }
      };
    },

    /* GM TOAST: o sol nasce num arco. Às 9h UTC a torrada pula e as migalhas
       queimam. O dia passa em 14 s. */
    gmtoast() {
      let G, crumbs = [], popped = false;
      const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * .7, p: rnd(0, 6.28) }));
      const clockEl = $('[data-clock]');
      const LOOP = 14;
      return (ctx, st, dt) => {
        if (!G || st.resized) G = coinGeo();
        const k = (st.t % LOOP) / LOOP;
        const day = Math.sin(Math.PI * clamp((k - .1) / .8, 0, 1));
        const g = ctx.createLinearGradient(0, 0, 0, st.h);
        g.addColorStop(0, hexA(A, 0.02 + day * 0.10));
        g.addColorStop(1, hexA(A2, 0.04 + day * 0.22));
        ctx.fillStyle = g; ctx.fillRect(0, 0, st.w, st.h);
        for (const s of stars) { ctx.fillStyle = hexA(INK, Math.max(0, (0.5 - day * .5) * (0.5 + .5 * Math.sin(st.t * 2 + s.p)))); ctx.fillRect(s.x * st.w, s.y * st.h, 1.5, 1.5); }
        const hor = st.h * 0.86;
        const ang = Math.PI * (1 - clamp((k - .05) / .9, 0, 1));
        const R = Math.min(st.w * .42, st.h * .62);
        const sx = G.x + Math.cos(ang) * R, sy = hor - Math.sin(ang) * R * 0.95;
        const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 160);
        rg.addColorStop(0, hexA(A2, 0.9)); rg.addColorStop(.18, hexA(A2, .5)); rg.addColorStop(1, hexA(A2, 0));
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sx, sy, 160, 0, 6.283); ctx.fill();
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(st.t * .15);
        ctx.strokeStyle = hexA(A2, .18); ctx.lineWidth = 2;
        for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(46, 0); ctx.lineTo(96 + 10 * Math.sin(st.t * 2 + i), 0); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = hexA(INK, .12); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, hor); ctx.lineTo(st.w, hor); ctx.stroke();
        const hours = k * 24;
        if (clockEl) clockEl.textContent = String(Math.floor(hours)).padStart(2, '0') + ':' + String(Math.floor((hours % 1) * 60)).padStart(2, '0') + ' UTC';
        if (hours >= 9 && hours < 9.6 && !popped) {
          popped = true;
          coinStage.classList.remove('pop'); void coinStage.offsetWidth; coinStage.classList.add('pop');
          for (let i = 0; i < 70; i++) crumbs.push({ x: G.x + rnd(-G.r * .5, G.r * .5), y: G.y - G.r * .7, vx: rnd(-160, 160), vy: rnd(-380, -140), life: 1, r: rnd(1.5, 4) });
        }
        if (hours < 9) popped = false;
        ctx.globalCompositeOperation = 'lighter';
        crumbs = crumbs.filter(c => {
          c.life -= dt * .55; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 300 * dt;
          ctx.fillStyle = hexA(c.life > .5 ? A2 : A, Math.max(0, c.life));
          ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill();
          return c.life > 0;
        });
        ctx.globalCompositeOperation = 'source-over';
      };
    },
  };

  if (heroCanvas && coinStage && scenes[S.slug]) stage(heroCanvas, scenes[S.slug]());

  /* ---------- moeda inclina com o ponteiro (desenho sólido: ≤ 10°) ---------- */
  const coin = $('.coin');
  if (coin && !reduced && matchMedia('(pointer:fine)').matches) {
    addEventListener('pointermove', e => {
      const r = coin.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
      coin.style.transform = `rotateY(${clamp(dx * 22, -10, 10)}deg) rotateX(${clamp(-dy * 22, -10, 10)}deg)`;
    }, { passive: true });
  }

  /* ---------- trilho de passos preso à rolagem ---------- */
  const rail = $('.rail'), track = $('.rail .track'), bar = $('.rail .bar i');
  const railTick = () => {
    if (!rail || !track || innerWidth <= 980) return;
    const r = rail.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
    const max = Math.max(0, track.scrollWidth - innerWidth + 48);
    track.style.transform = `translate3d(${-max * p}px,0,0)`;
    if (bar) bar.style.transform = `scaleX(${p})`;
  };

  /* ---------- feed de recibos (prévia simulada, rotulada) ---------- */
  const rows = $('[data-rows]');
  const feedRow = typeof S.feed === 'function' ? S.feed : null;
  let n = 0;
  const pushRow = () => {
    const r = feedRow(n++);
    const el = document.createElement('div');
    el.className = 'row';
    el.innerHTML = `<span class="k">${r.k}</span><span>${r.t}</span><span class="v">${r.v}</span>`;
    rows.prepend(el);
    while (rows.children.length > 9) rows.lastChild.remove();
    $$('[data-stat]').forEach(s => {
      const v = Number(s.dataset.val || s.dataset.start || 0) + Number(s.dataset.inc || 1) * rnd(.6, 1.4);
      s.dataset.val = v;
      s.textContent = (s.dataset.fmt === 'int' ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)) + (s.dataset.suf || '');
    });
  };
  if (rows && feedRow) {
    for (let i = 0; i < 6; i++) pushRow();
    if (!reduced) {
      let on = true;
      if ('IntersectionObserver' in window) new IntersectionObserver(es => { on = es[0].isIntersecting; }).observe(rows);
      setInterval(() => { if (on && !document.hidden) pushRow(); }, 2300);
    }
  }

  /* ================= BRINQUEDOS ================= */
  const box = $('[data-toy]');
  const msg = $('[data-toy-msg]');
  const big = $('[data-toy-big]');
  const say = t => { if (msg) msg.textContent = t; };
  const toys = {
    /* LOAFY: segure para ficar. Soltou, vendeu. */
    loafy() {
      const cv = box.querySelector('canvas'), img = box.querySelector('img');
      let holding = false, held = 0, best = Number(localStorage.getItem('loafy-best') || 0);
      const start = e => { e.preventDefault(); holding = true; held = 0; say('Holding. Loafy approves.'); };
      const stop = () => {
        if (!holding) return; holding = false;
        if (held > best) { best = held; localStorage.setItem('loafy-best', best.toFixed(1)); }
        say(held < 2 ? `You let go after ${held.toFixed(1)}s. Paper hands. Loafy is still here.`
          : held < 10 ? `${held.toFixed(1)}s. Decent loaf. Your best: ${best.toFixed(1)}s.`
          : `${held.toFixed(1)}s of pure loaf. Your best: ${best.toFixed(1)}s. Loafy never sells. Neither did you.`);
      };
      box.addEventListener('pointerdown', start);
      addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
      box.addEventListener('keydown', e => { if (e.key === ' ' && !e.repeat) start(e); });
      box.addEventListener('keyup', e => { if (e.key === ' ') stop(); });
      box.addEventListener('contextmenu', e => e.preventDefault());
      stage(cv, (ctx, st, dt) => {
        if (holding) held += dt;
        if (big) big.textContent = held.toFixed(1) + 's';
        const cx = st.w / 2, cy = st.h * .44, R = Math.min(st.w, st.h) * .34;
        const lap = held / 10, frac = lap % 1, lvl = Math.floor(lap);
        ctx.lineCap = 'round';
        ctx.lineWidth = 10; ctx.strokeStyle = hexA(INK, .08); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = hexA(A, .3);
        for (let i = 0; i < Math.min(lvl, 6); i++) { ctx.beginPath(); ctx.arc(cx, cy, R + 16 + i * 10, 0, 6.283); ctx.stroke(); }
        ctx.lineWidth = 10; ctx.strokeStyle = A;
        ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * frac); ctx.stroke();
        if (img) img.style.transform = holding ? `scale(${0.97 + .03 * Math.sin(st.t * 6)},${1.03 - .03 * Math.sin(st.t * 6)})` : '';
      });
    },

    /* WICK: queime as velas vermelhas, deixe as verdes. 30 s. */
    wick() {
      const cv = box.querySelector('canvas'), btn = box.querySelector('[data-start]');
      let items = [], fx = [], score = 0, left = 0, live = false, spawn = 0;
      btn.addEventListener('click', () => { items = []; score = 0; left = 30; live = true; btn.style.visibility = 'hidden'; say('Burn the red ones. Leave the green.'); });
      stage(cv, (ctx, st, dt) => {
        if (live) {
          left -= dt; spawn -= dt;
          if (spawn <= 0) { spawn = rnd(.35, .7); items.push({ x: rnd(30, st.w - 50), y: st.h + 20, vy: rnd(70, 130), h: rnd(40, 90), red: Math.random() < .62 }); }
          if (left <= 0) { live = false; btn.style.visibility = ''; btn.textContent = 'Play again'; say(`Round over: ${score} red candles burned. At launch, every red day does this to the supply.`); }
        } else {
          // parado: velas fantasmas sobem devagar, para a caixa nunca parecer vazia
          spawn -= dt;
          if (spawn <= 0) { spawn = rnd(.9, 1.5); items.push({ x: rnd(30, st.w - 50), y: st.h + 20, vy: rnd(40, 70), h: rnd(40, 90), red: Math.random() < .62, ghost: true }); }
        }
        if (big) big.textContent = live ? `${score} · ${Math.ceil(left)}s` : String(score);
        items = items.filter(c => {
          c.y -= c.vy * dt;
          if (c.ghost && live) return false;
          const col = c.red ? '#FF3B5C' : '#3BE38A';
          ctx.globalAlpha = c.ghost ? .22 : 1;
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x + 10, c.y - 14); ctx.lineTo(c.x + 10, c.y + c.h + 14); ctx.stroke();
          ctx.fillStyle = col; ctx.fillRect(c.x, c.y, 20, c.h);
          ctx.globalAlpha = 1;
          return c.y + c.h > -30 && !c.dead;
        });
        ctx.globalCompositeOperation = 'lighter';
        fx = fx.filter(f => { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; ctx.fillStyle = hexA(f.life > .5 ? A : A2, Math.max(0, f.life)); ctx.beginPath(); ctx.arc(f.x, f.y, 4 * f.life + 1, 0, 6.283); ctx.fill(); return f.life > 0; });
        ctx.globalCompositeOperation = 'source-over';
      });
      cv.addEventListener('pointerdown', e => {
        if (!live) return;
        const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        for (const c of items) {
          if (!c.dead && x > c.x - 14 && x < c.x + 34 && y > c.y - 14 && y < c.y + c.h + 14) {
            c.dead = true;
            if (c.red) { score++; for (let i = 0; i < 22; i++) fx.push({ x: c.x + 10, y: c.y + c.h / 2, vx: rnd(-90, 90), vy: rnd(-200, -40), life: 1 }); }
            else { score = Math.max(0, score - 2); say('That one was green. Leave the green ones.'); }
            break;
          }
        }
      });
    },

    /* CARAMELO: faça carinho. O rabo abana e sobe coração. */
    caramelo() {
      const cv = box.querySelector('canvas'), img = box.querySelector('img');
      let pets = 0, wag = 0, hearts = [], lx = 0, ly = 0, dist = 0;
      const lines = S.lines || { 10: 'He likes you.', 40: 'Tail at full speed.', 100: 'Best friend unlocked. At launch, the fee does this for real shelters.' };
      const pet = (x, y) => { pets++; wag = 1; hearts.push({ x, y, life: 1 }); if (lines[pets]) say(lines[pets]); };
      box.addEventListener('pointermove', e => {
        const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        dist += Math.hypot(x - lx, y - ly); lx = x; ly = y;
        if (dist > 70) { dist = 0; pet(x, y); }
      });
      box.addEventListener('pointerdown', e => { const r = box.getBoundingClientRect(); pet(e.clientX - r.left, e.clientY - r.top); });
      stage(cv, (ctx, st, dt) => {
        wag = Math.max(0, wag - dt * .8);
        if (big) big.textContent = pets;
        if (img) img.style.transform = `rotate(${Math.sin(st.t * 18) * 3 * wag}deg) translateY(${-6 * wag}px)`;
        hearts = hearts.filter(h => {
          h.life -= dt * .7; h.y -= 50 * dt;
          ctx.fillStyle = hexA(A, Math.max(0, h.life));
          heart(ctx, h.x, h.y, 8 * (1.5 - h.life * .5));
          return h.life > 0;
        });
      });
    },

    /* COO: toque para jogar uma bola de neve. Ela rola, engole carteiras e cresce. */
    coo() {
      const cv = box.querySelector('canvas');
      let dots = [], balls = [], total = 0, touched = false, idle = 1;
      const throwAt = (x, y, demo) => { const a = rnd(0, 6.28); balls.push({ x, y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, r: 6, life: 1, n: 0, demo }); };
      stage(cv, (ctx, st, dt) => {
        if (st.resized || !dots.length) dots = Array.from({ length: 140 }, () => ({ x: rnd(10, st.w - 10), y: rnd(10, st.h - 10), on: false }));
        // até o primeiro toque, a caixa joga uma bola sozinha a cada 3,5 s (mostra o que fazer)
        if (!touched) { idle -= dt; if (idle <= 0) { idle = 3.5; throwAt(st.w / 2, st.h / 2, true); } }
        for (const d of dots) { ctx.fillStyle = d.on ? A : hexA(INK, .25); ctx.beginPath(); ctx.arc(d.x, d.y, d.on ? 2.6 : 1.6, 0, 6.283); ctx.fill(); }
        balls = balls.filter(b => {
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt * .25;
          if (b.x < b.r || b.x > st.w - b.r) b.vx *= -1;
          if (b.y < b.r || b.y > st.h - b.r) b.vy *= -1;
          for (const d of dots) if (!d.on && Math.hypot(d.x - b.x, d.y - b.y) < b.r + 4) { d.on = true; b.r += 1.1; b.n++; if (!b.demo) total++; }
          ctx.fillStyle = hexA(A, .15 * b.life); ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.8, 0, 6.283); ctx.fill();
          ctx.fillStyle = hexA('#ffffff', (b.demo ? .45 : .9) * Math.max(0, b.life)); ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fill();
          if (b.life <= 0 && !b.demo) say(`That round reached ${b.n} wallets. Every holder makes the next round bigger.`);
          return b.life > 0;
        });
        if (big) big.textContent = total;
        if (dots.every(d => d.on)) { dots.forEach(d => d.on = false); if (touched) say('The whole city has a Coo. New round.'); }
      });
      cv.addEventListener('pointerdown', e => {
        if (!touched) { touched = true; balls = balls.filter(b => !b.demo); dots.forEach(d => d.on = false); }
        const r = cv.getBoundingClientRect();
        throwAt(e.clientX - r.left, e.clientY - r.top, false);
      });
    },

    /* GM TOAST: aperte a alavanca, a torrada pula com um GM. */
    gmtoast() {
      const cv = box.querySelector('canvas'), img = box.querySelector('img'), btn = box.querySelector('[data-start]');
      const gms = S.gms || ['GM.'];
      let pops = 0, crumbs = [], y = 0, vy = 0, last = '';
      btn.addEventListener('click', () => {
        pops++; vy = -900;
        last = pick(gms.filter(g => g !== last));
        say(last);
        const r = box.getBoundingClientRect();
        for (let i = 0; i < 30; i++) crumbs.push({ x: r.width / 2 + rnd(-40, 40), y: r.height * .45, vx: rnd(-200, 200), vy: rnd(-500, -150), life: 1 });
      });
      const copy = $('[data-copy-gm]');
      if (copy) copy.addEventListener('click', () => { if (navigator.clipboard) navigator.clipboard.writeText((last || gms[0]) + ' $TOAST'); toast('Copied. Go say GM.'); });
      stage(cv, (ctx, st, dt) => {
        vy += 2600 * dt; y += vy * dt; if (y > 0) { y = 0; vy = 0; }
        const squash = y === 0 ? 1 : clamp(1 + vy / -4000, .9, 1.15);
        if (img) img.style.transform = `translateY(${y * .35}px) scale(${2 - squash},${squash})`;
        const w = st.w * .56, h = st.h * .2, x = (st.w - w) / 2, ty = st.h * .6;
        ctx.fillStyle = hexA(INK, .07); ctx.strokeStyle = hexA(INK, .3); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, ty, w, h, 28) : ctx.rect(x, ty, w, h); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x + w * .2, ty + 10, w * .6, 10);
        if (big) big.textContent = pops;
        ctx.globalCompositeOperation = 'lighter';
        crumbs = crumbs.filter(c => { c.life -= dt * .7; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 900 * dt; ctx.fillStyle = hexA(A2, Math.max(0, c.life)); ctx.fillRect(c.x, c.y, 3, 3); return c.life > 0; });
        ctx.globalCompositeOperation = 'source-over';
      });
    },
  };
  if (box && toys[S.slug]) toys[S.slug]();

  /* ---------- rolagem: trilho + Lenis + revelação ---------- */
  let tick = false;
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; railTick(); }); } }, { passive: true });
  addEventListener('resize', railTick);
  railTick();

  if (reduced) return;
  document.documentElement.classList.add('js');
  // abertura do hero (encenação: moeda, frase linha a linha, texto, botões)
  requestAnimationFrame(() => {
    const play = (el, kf, dur, delay) => el && setTimeout(() => el.animate(kf, { duration: dur, easing: 'cubic-bezier(.16,1,.3,1)' }), delay);
    play($('.coin-stage'), [{ transform: 'translateY(40px) rotate(-14deg) scale(.86)' }, { transform: 'none' }], 1400, 0);
    $$('h1 .l > span').forEach((el, i) => play(el, [{ transform: 'translateY(105%)' }, { transform: 'none' }], 1100, 120 + i * 120));
    [$('.kicker'), $('.lede'), $('.cta')].forEach((el, i) => play(el, [{ transform: 'translateY(18px)' }, { transform: 'none' }], 900, 60 + i * 140 + (i ? 260 : 0)));
  });
  const rv = $$('.rv');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(el => io.observe(el));
  }
  setTimeout(() => rv.forEach(el => el.classList.add('seen')), 1800);
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
})();
