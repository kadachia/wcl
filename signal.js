const stage = document.querySelector('#signal-stage');
const canvas = document.querySelector('#signal-canvas');
const context = canvas.getContext('2d');

if (context) {
  const motion = document.querySelector('#signal-motion');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const rest = { x: 0.53, y: 0.46 };
  const pointer = { ...rest };
  const target = { ...rest };
  const pulses = [];
  const bandHeights = [];
  let paused = preference.matches;
  let onScreen = false;
  let frame = null;
  let elapsed = 0;
  let previousTime = null;
  let width = 0;
  let height = 0;

  function paintSpectrum(clock, delta) {
    const bandCount = Math.max(28, Math.floor(width / 9));
    const spacing = width / bandCount;
    const baseline = height * 0.86;
    const spectrum = context.createLinearGradient(0, height * 0.51, 0, baseline);
    spectrum.addColorStop(0, '#f2c27f8c');
    spectrum.addColorStop(0.4, '#d6a45e66');
    spectrum.addColorStop(1, '#95622b12');
    const litTips = [];
    context.fillStyle = spectrum;

    for (let band = 0; band < bandCount; band++) {
      const u = (band + 0.5) / bandCount;
      const envelope = Math.sin(Math.PI * u) ** 0.75;
      const swell = 0.54 + 0.25 * Math.sin(u * 18 - clock * 1.35) +
        0.17 * Math.sin(u * 37 + clock * 0.85);
      const detail = 0.73 + 0.27 * Math.sin(band * 2.4 + clock * 0.9) ** 2;
      let energy = 0.035 + envelope * swell * detail * 0.32;
      energy += Math.exp(-34 * (u - pointer.x) ** 2) *
        (0.028 + Math.abs(pointer.y - rest.y) * 0.12);
      for (const pulse of pulses) {
        const age = (elapsed - pulse.at) / 1000;
        const front = Math.abs(u - pulse.x) - age * 0.58;
        energy += 0.1 * Math.exp(-160 * front ** 2) * (1 - age / 1.5);
      }
      const barHeight = Math.min(0.39, energy) * height;
      const x = (band + 0.2) * spacing;
      const top = baseline - barHeight;
      context.fillRect(x, top, spacing * 0.6, barHeight);
      const rise = delta > 0 ? (barHeight - (bandHeights[band] ?? barHeight)) / delta : 0;
      bandHeights[band] = barHeight;
      if (band % 3 === 1 && rise > 0.005) {
        litTips.push({ x, top, opacity: Math.min(1, rise * 9) });
      }
    }

    context.globalCompositeOperation = 'lighter';
    for (const tip of litTips) {
      context.globalAlpha = tip.opacity;
      paintGlow(tip.x + spacing * 0.3, tip.top, 12 + tip.opacity * 10, '#ffc36de6', '#e572286e');
      context.fillStyle = '#fff1ce';
      context.fillRect(tip.x, tip.top - 0.5, spacing * 0.6, 2);
    }
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  }

  function paintGlow(x, y, radius, innerColor, outerColor) {
    const halo = context.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, innerColor);
    halo.addColorStop(0.26, outerColor);
    halo.addColorStop(1, 'transparent');
    context.fillStyle = halo;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function waveHeight(u, across, clock) {
    const direction = u * 2 * Math.PI;
    const focused = Math.exp(-22 * (u - pointer.x) ** 2);
    let y = 0.51 + (across - 0.5) * (0.47 + 0.19 * Math.cos(direction - 1));
    y += Math.sin(direction * 1.22 + across * 4.1 - clock * 0.75) * 0.155;
    y += Math.cos(direction * 2.27 - across * 3.4 + clock * 0.48) * 0.048;
    y += (pointer.y - rest.y) * focused * 0.8;
    for (const pulse of pulses) {
      const distance = Math.hypot(u - pulse.x, y - pulse.y);
      const age = (elapsed - pulse.at) / 1000;
      const front = distance - age * 0.65;
      y += Math.sin(front * 65) * Math.exp(-110 * front ** 2) * 0.048 * (1 - age / 1.5);
    }
    return y * height;
  }

  function paintLightPoints(clock, lineCount) {
    const count = width < 600 ? 13 : 21;
    context.globalCompositeOperation = 'lighter';
    for (let point = 0; point < count; point++) {
      const speed = 0.022 + (point % 4) * 0.005;
      const u = (point / count + clock * speed) % 1;
      const across = ((point * 7 + 5) % lineCount) / (lineCount - 1);
      const fade = Math.min(1, u * 8, (1 - u) * 8);
      const nearPointer = Math.exp(-28 * (u - pointer.x) ** 2);
      const core = 1.65 + (point % 3) * 0.55;
      const x = (u * 1.1 - 0.05) * width;
      const y = waveHeight(u, across, clock);
      context.globalAlpha = fade * (0.78 + 0.22 * nearPointer);
      paintGlow(x, y, core * 7.5, '#b5fff7ed', '#24baeb80');
      context.fillStyle = '#f4fffc';
      context.beginPath();
      context.arc(x, y, core, 0, 2 * Math.PI);
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  }

  function paint(delta = 0) {
    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, '#111913');
    background.addColorStop(0.62, '#0c1717');
    background.addColorStop(1, '#152216');
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    context.fillStyle = '#a4b38b32';
    for (let x = 10; x < width; x += 22) {
      for (let y = 10; y < height; y += 22) {
        context.fillRect(x, y, 1, 1);
      }
    }

    const clock = elapsed * 0.001;
    paintSpectrum(clock, delta);

    const colors = context.createLinearGradient(0, height, width, 0);
    colors.addColorStop(0, '#4ee9ac');
    colors.addColorStop(0.43, '#e7fb99');
    colors.addColorStop(0.72, '#c4eb72');
    colors.addColorStop(1, '#83dbe5');
    context.strokeStyle = colors;

    const lineCount = 45;
    const steps = 132;
    for (let line = 0; line < lineCount; line++) {
      const across = line / (lineCount - 1);
      context.globalAlpha = 0.24 + 0.61 * Math.sin(Math.PI * across);
      context.lineWidth = line % 6 === 0 ? 1.35 : 0.72;
      context.beginPath();
      for (let step = 0; step <= steps; step++) {
        const u = step / steps;
        const x = (u * 1.1 - 0.05) * width;
        const y = waveHeight(u, across, clock);
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    context.globalAlpha = 1;
    paintLightPoints(clock, lineCount);
  }

  function requestFrame() {
    if (frame === null && onScreen && !paused && !document.hidden) {
      frame = requestAnimationFrame(animate);
    }
  }

  function animate(timestamp) {
    frame = null;
    if (paused || !onScreen || document.hidden) {
      previousTime = null;
      return;
    }
    const delta = previousTime === null ? 0 : Math.min(timestamp - previousTime, 40);
    elapsed += delta;
    previousTime = timestamp;
    pointer.x += (target.x - pointer.x) * 0.095;
    pointer.y += (target.y - pointer.y) * 0.095;
    while (pulses.length && elapsed - pulses[0].at > 1500) pulses.shift();
    paint(delta);
    requestFrame();
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    bandHeights.length = 0;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint();
  }

  function updateMotion() {
    motion.firstElementChild.textContent = paused ? '播放動態' : '暫停動態';
    motion.lastElementChild.textContent = paused ? 'Play motion' : 'Pause motion';
    motion.setAttribute('aria-pressed', String(paused));
    previousTime = null;
    requestFrame();
  }

  function track(event) {
    const bounds = canvas.getBoundingClientRect();
    target.x = (event.clientX - bounds.left) / bounds.width;
    target.y = (event.clientY - bounds.top) / bounds.height;
  }

  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerleave', () => Object.assign(target, rest));
  canvas.addEventListener('pointercancel', () => Object.assign(target, rest));
  canvas.addEventListener('pointerdown', event => {
    track(event);
    if (!paused) {
      if (pulses.length === 5) pulses.shift();
      pulses.push({ ...target, at: elapsed });
    }
  });
  motion.addEventListener('click', () => {
    paused = !paused;
    updateMotion();
  });
  preference.addEventListener('change', event => {
    paused = event.matches;
    updateMotion();
  });
  document.addEventListener('visibilitychange', () => {
    previousTime = null;
    requestFrame();
  });
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    previousTime = null;
    requestFrame();
  }).observe(stage);
  new ResizeObserver(resize).observe(stage);

  resize();
  stage.classList.add('is-ready');
  stage.querySelector('.signal-overlay').hidden = false;
  const hint = document.querySelector('#signal-hint');
  hint.firstElementChild.textContent = '移動滑鼠或在圖面橫向滑動，點一下激發波紋。';
  hint.lastElementChild.textContent = 'Move your pointer or swipe sideways. Click or tap to send a ripple.';
  updateMotion();
}
