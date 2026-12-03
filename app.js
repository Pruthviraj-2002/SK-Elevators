const models = {
  "3.7": { power: "3.7", id: "MD380L-T3.7GB", rating: "3.7 kW / 5 hp", input: "10.5 A", output: "9 A", capacity: "5.9 kVA" },
  "5.5": { power: "5.5", id: "MD380L-T5.5GB", rating: "5.5 kW / 7.5 hp", input: "14.6 A", output: "13 A", capacity: "8.9 kVA" }
};
const selectors = [...document.querySelectorAll("[data-select]")];
const displayFields = [...document.querySelectorAll("[data-model-value]")];
const menu = document.querySelector(".menu-button");
const nav = document.querySelector("#nav");
let selected = models["3.7"];
let heroStudio, insideStudio, contactStudio;

function selectPower(power) {
  selected = models[power];
  for (const field of displayFields) field.textContent = selected[field.dataset.modelValue];
  for (const button of selectors) {
    if (button instanceof HTMLButtonElement) button.setAttribute("aria-pressed", String(button.dataset.select === power));
  }
  queueFrame();
}
for (const selector of selectors) selector.addEventListener("click", () => selectPower(selector.dataset.select));

function closeMenu() {
  menu.setAttribute("aria-expanded", "false");
  nav.classList.remove("open");
}
menu.addEventListener("click", () => {
  if (nav.classList.contains("open")) {
    closeMenu();
  } else {
    menu.setAttribute("aria-expanded", "true");
    nav.classList.add("open");
  }
});
nav.addEventListener("click", event => {
  if (event.target.closest("a")) closeMenu();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    closeMenu();
    menu.focus();
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motionButtons = [...document.querySelectorAll(".motion-control")];
const contactMotion = document.querySelector(".contact-motion");
const revealObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("visible");
    revealObserver.unobserve(entry.target);
  }
}, { threshold: .12 });
for (const item of document.querySelectorAll(".reveal")) revealObserver.observe(item);

const hero = document.querySelector(".hero");
const inside = document.querySelector(".inside");
const sticky = document.querySelector(".inside-sticky");
const heroCanvas = document.querySelector("#hero-model");
const contactCanvas = document.querySelector("#contact-model");
const insideCanvas = document.querySelector("#inside-model");
const partButtons = [...document.querySelectorAll("[data-part]")];
const partTitle = document.querySelector("#part-title");
const partDescription = document.querySelector("#part-description");
const progressBar = document.querySelector(".progress i");
let paused = reduced.matches;
let heroVisible = true;
let insideVisible = false;
let contactVisible = false;
let manualPart = null;
let lastPart = -1;
let spread = 0;
let frame = 0;
let lastTime = 0;
let motionTime = 0;
let offsetYaw = 0;
let offsetPitch = 0;
let pointer = null;
let hasRotated = false;

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const smooth = value => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const parts = [
  ["Drive enclosure", "A compact, fan-cooled housing with an integrated operator keypad."],
  ["Operator keypad", "The front panel provides access to drive parameters and operating status."],
  ["Cooling assembly", "Vented surfaces and a finned heat sink help move heat away from the drive."]
];

function updateMotion() {
  document.documentElement.classList.toggle("motion-paused", paused);
  document.documentElement.classList.toggle("motion-enabled", !paused);
  for (const button of motionButtons) {
    button.setAttribute("aria-pressed", String(paused));
    button.querySelector("b").textContent = paused ? "Resume motion" : "Pause motion";
  }
  lastTime = 0;
  queueFrame();
}
for (const button of motionButtons) {
  button.addEventListener("click", () => {
    paused = !paused;
    updateMotion();
  });
}
reduced.addEventListener("change", event => {
  paused = event.matches;
  updateMotion();
});

for (const button of partButtons) {
  button.addEventListener("click", () => {
    manualPart = { value: Number(button.dataset.part), scroll: window.scrollY };
    queueFrame();
  });
}
function setPart(index, exploded) {
  if (setPart.exploded !== exploded) {
    setPart.exploded = exploded;
    for (const button of partButtons) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.part) === Number(exploded)));
    }
  }
  if (index === lastPart) return;
  lastPart = index;
  [partTitle.textContent, partDescription.textContent] = parts[index];
}

heroCanvas.addEventListener("pointerdown", event => {
  if (!heroStudio || event.button !== 0 || pointer) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  heroCanvas.setPointerCapture(event.pointerId);
});
heroCanvas.addEventListener("pointermove", event => {
  if (!pointer || event.pointerId !== pointer.id) return;
  const deltaX = event.clientX - pointer.x;
  const deltaY = event.clientY - pointer.y;
  if (deltaX || deltaY) hasRotated = true;
  offsetYaw += deltaX * .009;
  offsetPitch = clamp(offsetPitch + deltaY * .006, -.95, .95);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  queueFrame();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  heroCanvas.addEventListener(type, event => {
    if (pointer?.id === event.pointerId) pointer = null;
  });
}
heroCanvas.addEventListener("keydown", event => {
  const rotation = { ArrowLeft: [.2, 0], ArrowRight: [-.2, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15] };
  if (event.key === "Home") {
    offsetYaw = 0;
    offsetPitch = 0;
    hasRotated = false;
  } else if (Object.hasOwn(rotation, event.key)) {
    hasRotated = true;
    const [yaw, pitch] = rotation[event.key];
    offsetYaw += yaw;
    offsetPitch = clamp(offsetPitch + pitch, -.95, .95);
  } else {
    return;
  }
  event.preventDefault();
  queueFrame();
});

function queueFrame() {
  if (!frame) frame = requestAnimationFrame(updateFrame);
}

function updateFrame(now) {
  frame = 0;
  const elapsed = lastTime ? Math.min(now - lastTime, 45) : 16;
  lastTime = now;
  if (!paused) motionTime += elapsed;
  const scroll = window.scrollY;

  if (heroVisible && heroStudio) {
    const scrollProgress = paused ? 0 : clamp((scroll - hero.offsetTop) / (hero.clientHeight * .8));
    const drift = paused || hasRotated ? 0 : Math.sin(motionTime / 2550) * .19;
    const narrow = heroCanvas.clientWidth < 530;
    heroStudio.render({
      yaw: -.43 + drift + smooth(scrollProgress) * 1.13 + offsetYaw,
      pitch: .025 + scrollProgress * .20 + offsetPitch,
      roll: -.035 + scrollProgress * .14,
      lift: (paused ? 0 : Math.sin(motionTime / 1200) * .05) - scrollProgress * .33,
      zoom: (narrow ? Math.min(1.22, heroCanvas.clientWidth / 260) : 1.06) + scrollProgress * .17
    });
  }

  const availableTravel = Math.max(1, inside.clientHeight - sticky.clientHeight);
  const story = paused ? 0 : clamp((scroll - inside.offsetTop) / availableTravel);
  if (!paused && manualPart && Math.abs(scroll - manualPart.scroll) > 80 && story > 0 && story < 1) manualPart = null;
  const target = manualPart?.value ?? smooth((story - .13) / .64);
  spread = paused ? target : mix(spread, target, 1 - Math.exp(-elapsed / 100));
  if (Math.abs(spread - target) < .002) spread = target;
  inside.style.setProperty("--assembly", spread);
  const part = target < .2 ? 0 : story < .57 && !manualPart ? 1 : 2;
  setPart(part, target >= .5);
  progressBar.style.transform = "scaleX(" + (paused ? target : story) + ")";

  if (insideVisible && insideStudio) {
    const aspect = insideCanvas.clientWidth / Math.max(1, insideCanvas.clientHeight);
    insideStudio.render({
      yaw: mix(-.43, -.95, spread),
      pitch: mix(.025, .17, spread),
      roll: mix(-.035, .11, spread),
      lift: .035 + spread * .1,
      zoom: mix(Math.min(1.04, 1.45 * aspect), Math.min(.61, .61 * aspect), spread),
      spread
    });
  }
  if (contactVisible && contactStudio) {
    const sweep = paused ? 0 : motionTime / 3200;
    contactStudio.render({
      yaw: -.37 - sweep,
      pitch: .095,
      roll: -.045,
      lift: Math.sin(sweep) * .045,
      zoom: Math.min(1.13, contactCanvas.clientWidth / 230)
    });
  }
  if (!paused && ((heroVisible && heroStudio) || (contactVisible && contactStudio) || (insideVisible && insideStudio && spread !== target))) queueFrame();
}

const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === hero) heroVisible = entry.isIntersecting;
    if (entry.target === inside) insideVisible = entry.isIntersecting;
    if (entry.target === contactCanvas) contactVisible = entry.isIntersecting;
  }
  if (!heroVisible && !insideVisible && !contactVisible) lastTime = 0;
  queueFrame();
});
visibility.observe(hero);
visibility.observe(inside);
visibility.observe(contactCanvas);
window.addEventListener("scroll", queueFrame, { passive: true });
updateMotion();

function setPoster(canvas, show) {
  const stage = canvas.closest(".stage");
  stage.classList.remove("is-loading");
  stage.classList.toggle("has-poster", show);
  const message = stage.querySelector(".render-message");
  if (message) message.hidden = !show;
  if (canvas === contactCanvas) {
    contactMotion.hidden = show;
  } else if (canvas === heroCanvas) {
    canvas.tabIndex = show ? -1 : 0;
  } else {
    for (const button of partButtons) button.disabled = show;
  }
}

async function loadPhoto(view) {
  const image = new Image();
  image.src = "./studio/" + view + ".webp";
  await image.decode();
  return [view, image];
}

try {
  const [{ createStudio, prepareDrivePhotos }, images] = await Promise.all([
    import("./drive.js"),
    Promise.all(["front", "side", "rear", "vents"].map(loadPhoto))
  ]);
  const photos = prepareDrivePhotos(Object.fromEntries(images));
  function connectStudio(canvas) {
    try {
      const explorer = canvas === insideCanvas;
      const studio = createStudio(canvas, photos, { explorer, surroundLighting: canvas === contactCanvas });
      function setActive(active) {
        if (canvas === contactCanvas) contactStudio = active ? studio : null;
        else if (explorer) insideStudio = active ? studio : null;
        else heroStudio = active ? studio : null;
        setPoster(canvas, !active);
        queueFrame();
      }
      studio.resize(canvas.clientWidth, canvas.clientHeight);
      setActive(true);
      new ResizeObserver(([entry]) => {
        studio.resize(entry.contentRect.width, entry.contentRect.height);
        queueFrame();
      }).observe(canvas);
      canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        setActive(false);
      });
      canvas.addEventListener("webglcontextrestored", () => setActive(true));
    } catch (error) {
      console.warn("3D renderer unavailable", error);
      setPoster(canvas, true);
    }
  }
  connectStudio(heroCanvas);
  connectStudio(insideCanvas);
  const contactLoader = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    contactLoader.disconnect();
    connectStudio(contactCanvas);
  });
  contactLoader.observe(contactCanvas);
} catch (error) {
  console.warn("3D photos unavailable", error);
  setPoster(heroCanvas, true);
  setPoster(insideCanvas, true);
  setPoster(contactCanvas, true);
}
