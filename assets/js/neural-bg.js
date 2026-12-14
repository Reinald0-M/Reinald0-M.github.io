// Animated graph background for the homepage hero: drifting nodes, edges drawn
// between nearby nodes, and "signals" that hop along edges like messages in a
// graph neural network. Respects prefers-reduced-motion and the site theme.
(function () {
  const canvas = document.getElementById("neural-bg");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let w, h, dpr, nodes, signals, linkDist, color, color2;
  const mouse = { x: -1e4, y: -1e4 };

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    color = cs.getPropertyValue("--global-theme-color").trim() || "#4f46e5";
    color2 = cs.getPropertyValue("--accent-2").trim() || "#06b6d4";
  }

  function hexToRgb(hex) {
    const m = hex.replace("#", "").match(/.{2}/g);
    return m ? m.map((x) => parseInt(x, 16)).join(",") : "79,70,229";
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = rect.width;
    h = rect.height;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(24, Math.min(80, Math.floor((w * h) / 11000)));
    linkDist = Math.min(150, Math.max(100, w / 9));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: Math.random() * 1.6 + 1.1,
    }));
    signals = [];
  }

  function neighbours(i) {
    const a = nodes[i];
    const out = [];
    for (let j = 0; j < nodes.length; j++) {
      if (j === i) continue;
      const dx = a.x - nodes[j].x,
        dy = a.y - nodes[j].y;
      if (dx * dx + dy * dy < linkDist * linkDist) out.push(j);
    }
    return out;
  }

  function spawnSignal() {
    const from = Math.floor(Math.random() * nodes.length);
    const nb = neighbours(from);
    if (!nb.length) return;
    signals.push({ from, to: nb[Math.floor(Math.random() * nb.length)], t: 0, hops: 3 + Math.floor(Math.random() * 4) });
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const rgb = hexToRgb(color);
    const rgb2 = hexToRgb(color2);

    for (const n of nodes) {
      if (!reduceMotion) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > w) n.vx *= -1;
        if (n.y < 0 || n.y > h) n.vy *= -1;
      }
    }

    // edges
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i],
          b = nodes[j];
        const dx = a.x - b.x,
          dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkDist * linkDist) {
          const alpha = (1 - Math.sqrt(d2) / linkDist) * 0.22;
          ctx.strokeStyle = `rgba(${rgb},${alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // nodes (brighter near the cursor)
    for (const n of nodes) {
      const md = Math.hypot(n.x - mouse.x, n.y - mouse.y);
      const boost = md < 120 ? 1 - md / 120 : 0;
      ctx.fillStyle = `rgba(${rgb},${0.45 + boost * 0.5})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + boost * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // message-passing signals
    if (!reduceMotion) {
      if (signals.length < 7 && Math.random() < 0.05) spawnSignal();
      for (let k = signals.length - 1; k >= 0; k--) {
        const s = signals[k];
        const a = nodes[s.from],
          b = nodes[s.to];
        s.t += 0.022;
        const x = a.x + (b.x - a.x) * s.t,
          y = a.y + (b.y - a.y) * s.t;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, `rgba(${rgb2},0.95)`);
        g.addColorStop(1, `rgba(${rgb2},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        if (s.t >= 1) {
          s.hops--;
          const nb = neighbours(s.to).filter((j) => j !== s.from);
          if (s.hops <= 0 || !nb.length) signals.splice(k, 1);
          else Object.assign(s, { from: s.to, to: nb[Math.floor(Math.random() * nb.length)], t: 0 });
        }
      }
    }

    if (!reduceMotion && visible) requestAnimationFrame(draw);
  }

  let visible = true;
  new IntersectionObserver((entries) => {
    const wasVisible = visible;
    visible = entries[0].isIntersecting;
    if (visible && !wasVisible && !reduceMotion) requestAnimationFrame(draw);
  }).observe(canvas);

  canvas.parentElement.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.parentElement.addEventListener("mouseleave", () => {
    mouse.x = mouse.y = -1e4;
  });

  // Re-read colours when the light/dark toggle flips the theme.
  new MutationObserver(() => {
    readColors();
    if (reduceMotion) draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reduceMotion) draw();
    }, 150);
  });

  readColors();
  resize();
  requestAnimationFrame(draw);
})();

// Typewriter for the hero role line.
(function () {
  const el = document.getElementById("hero-role-text");
  if (!el) return;
  let roles;
  try {
    roles = JSON.parse(el.dataset.roles);
  } catch (e) {
    return;
  }
  if (!roles.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let i = 0,
    pos = roles[0].length,
    deleting = true;
  function tick() {
    const word = roles[i];
    if (deleting) {
      pos--;
      el.textContent = word.slice(0, pos);
      if (pos === 0) {
        deleting = false;
        i = (i + 1) % roles.length;
      }
      setTimeout(tick, 35);
    } else {
      pos++;
      el.textContent = roles[i].slice(0, pos);
      if (pos === roles[i].length) {
        deleting = true;
        setTimeout(tick, 2200);
      } else setTimeout(tick, 60);
    }
  }
  setTimeout(tick, 2400);
})();

// Fade sections in as they scroll into view.
(function () {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    els.forEach((e) => e.classList.add("visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("visible");
          io.unobserve(en.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  els.forEach((e) => io.observe(e));
})();
