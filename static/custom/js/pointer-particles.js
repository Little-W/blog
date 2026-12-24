(function () {
  "use strict";

  var effects = window.YusenEffects;
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var canvas = document.createElement("canvas");
  var context = canvas.getContext("2d");
  if (!effects || !context) return;

  // 彩色环绕效果参考 https://www.cnblogs.com/bujidao1128/p/18371160
  var colors = ["#e7549c", "#f5683e", "#f5c52e", "#89bd38", "#56c5a4", "#53aced", "#a690ea", "#eea7c2"];
  canvas.id = "pointer-particles";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "1"
  });
  document.body.appendChild(canvas);

  var cursor = null;
  var particles = [];
  var pressed = false;
  var expansion = 1;
  var frame = 0;
  var previousTime = null;
  var width = 0;
  var height = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = "round";
  }

  function enabled() {
    return effects.isEnabled("particles") && !motion.matches && !document.hidden;
  }

  function clear() {
    if (frame) effects.cancelAnimationFrame(frame);
    frame = 0;
    cursor = null;
    pressed = false;
    expansion = 1;
    particles = [];
    previousTime = null;
    context.clearRect(0, 0, width, height);
  }

  function addParticle(index) {
    var angle = Math.random() * Math.PI * 2;
    var radius = 35 + Math.random() * 35;
    return {
      angle: angle,
      radius: radius,
      speed: 0.65 + Math.random() * 2.1,
      follow: 0.85 + Math.random() * 1.7,
      size: 1.0 + Math.random() * 1.35,
      color: colors[index % colors.length],
      centerX: cursor.x,
      centerY: cursor.y,
      x: cursor.x + Math.cos(angle) * radius,
      y: cursor.y + Math.sin(angle) * radius
    };
  }

  function draw(now) {
    frame = 0;
    if (!cursor || !enabled()) {
      clear();
      return;
    }

    var elapsed = previousTime === null ? 1 / 60 : Math.min(0.1, Math.max(0, (now - previousTime) / 1000));
    previousTime = now;
    var targetScale = pressed ? 1.5 : 1;
    expansion += (targetScale - expansion) * (1 - Math.exp(-6 * elapsed));
    context.clearRect(0, 0, width, height);

    for (var index = 0; index < particles.length; index += 1) {
      var particle = particles[index];
      var smoothing = 1 - Math.exp(-particle.follow * elapsed);
      particle.centerX += (cursor.x - particle.centerX) * smoothing;
      particle.centerY += (cursor.y - particle.centerY) * smoothing;
      particle.angle += particle.speed * elapsed;

      var x = particle.centerX + Math.cos(particle.angle) * particle.radius * expansion;
      var y = particle.centerY + Math.sin(particle.angle) * particle.radius * expansion;
      var offsetX = x - particle.x;
      var offsetY = y - particle.y;
      var trail = Math.min(1, 5 / Math.max(1, Math.hypot(offsetX, offsetY)));
      context.strokeStyle = particle.color;
      context.globalAlpha = 0.66 + 0.18 * Math.cos(particle.angle);
      context.lineWidth = particle.size;
      context.beginPath();
      context.moveTo(x - offsetX * trail, y - offsetY * trail);
      context.lineTo(x, y);
      context.stroke();
      particle.x = x;
      particle.y = y;
    }

    context.globalAlpha = 1;
    frame = effects.requestAnimationFrame(draw);
  }

  window.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "mouse" || !enabled()) return;
    if (event.target instanceof Element && event.target.closest("dialog[open], [role='dialog'][aria-modal='true']")) {
      clear();
      return;
    }
    cursor = {x: event.clientX, y: event.clientY};
    pressed = (event.buttons & 1) !== 0;
    if (!particles.length) {
      var count = effects.getEffectComplexity("particles", 25, 12);
      particles = Array.from({length: count}, function (_, index) { return addParticle(index); });
    }
    if (!frame) frame = effects.requestAnimationFrame(draw);
  }, {passive: true});

  window.addEventListener("pointerdown", function (event) {
    if (cursor && event.pointerType === "mouse" && event.button === 0) pressed = true;
  }, {passive: true});
  window.addEventListener("pointerup", function (event) {
    if (event.pointerType === "mouse" && event.button === 0) pressed = false;
  }, {passive: true});
  document.addEventListener("pointerout", function (event) {
    if (event.pointerType === "mouse" && !event.relatedTarget) clear();
  }, {passive: true});
  window.addEventListener("pointercancel", clear, {passive: true});
  window.addEventListener("resize", resize, {passive: true});
  window.addEventListener("blur", clear);
  window.addEventListener("yusen:effects-settings-change", clear);
  document.addEventListener("visibilitychange", clear);
  motion.addEventListener("change", clear);
  resize();
})();
