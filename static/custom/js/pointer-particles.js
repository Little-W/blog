(function () {
  "use strict";

  var effects = window.YusenEffects;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var canvas = document.createElement("canvas");
  var context = canvas.getContext("2d");
  if (!effects || !context) return;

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

  var points = [];
  var cursor = null;
  var frame = 0;
  var lastSeed = 0;
  var width = 0;
  var height = 0;
  var pixelRatio = 1;
  var color = "";

  function resize() {
    width = document.documentElement.clientWidth;
    height = document.documentElement.clientHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function updateColor() {
    color = getComputedStyle(document.documentElement).getPropertyValue("--ifm-color-primary").trim() || "#00a8e9";
  }

  function enabled() {
    return effects.isEnabled("particles") && !reducedMotion.matches && !document.hidden;
  }

  function clear() {
    if (frame) effects.cancelAnimationFrame(frame);
    frame = 0;
    points = [];
    cursor = null;
    lastSeed = 0;
    context.clearRect(0, 0, width, height);
  }

  function draw(now) {
    frame = 0;
    if (!enabled()) {
      clear();
      return;
    }
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;
    points = points.filter(function (point) {
      var age = Math.max(0, now - point.created) / point.life;
      if (age >= 1) return false;
      var elapsed = Math.min(80, Math.max(0, now - point.previous));
      var pull = 1 - Math.exp(-elapsed / 105);
      var remaining = 1 - age;
      point.previous = now;
      point.x += (cursor.x + point.offsetX * remaining - point.x) * pull;
      point.y += (cursor.y + point.offsetY * remaining - point.y) * pull;
      context.globalAlpha = point.opacity * Math.min(1, age * 7) * remaining;
      context.beginPath();
      context.arc(point.x, point.y, point.radius * (0.55 + remaining * 0.45), 0, Math.PI * 2);
      context.fill();
      return true;
    });
    context.globalAlpha = 1;
    if (points.length) frame = effects.requestAnimationFrame(draw);
  }

  window.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "mouse" || !enabled()) return;
    if (event.target instanceof Element && event.target.closest("dialog[open]")) {
      clear();
      return;
    }
    var now = performance.now();
    cursor = {x: event.clientX, y: event.clientY};
    if (lastSeed && now - lastSeed < 42) return;
    var maximum = Math.min(64, effects.getEffectComplexity("particles", 32, 12));
    var count = Math.min(points.length ? 3 : 10, maximum - points.length);
    for (var index = 0; index < count; index += 1) {
      var angle = Math.random() * Math.PI * 2;
      var distance = 30 + Math.random() * 85;
      points.push({
        x: cursor.x + Math.cos(angle) * distance,
        y: cursor.y + Math.sin(angle) * distance,
        offsetX: Math.cos(angle) * (4 + Math.random() * 11),
        offsetY: Math.sin(angle) * (4 + Math.random() * 11),
        opacity: 0.22 + Math.random() * 0.23,
        radius: 0.9 + Math.random() * 1.6,
        life: 380 + Math.random() * 410,
        created: now,
        previous: now
      });
    }
    lastSeed = now;
    if (!frame && points.length) frame = effects.requestAnimationFrame(draw);
  }, {passive: true});

  resize();
  updateColor();
  window.addEventListener("resize", resize, {passive: true});
  window.addEventListener("blur", clear);
  window.addEventListener("yusen:effects-settings-change", clear);
  document.addEventListener("visibilitychange", clear);
  reducedMotion.addEventListener("change", clear);
  new MutationObserver(updateColor).observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
})();
