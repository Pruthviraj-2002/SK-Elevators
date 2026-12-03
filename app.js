const models = {
  "3.7": { power: "3.7", id: "MD380L-T3.7GB", rating: "3.7 kW / 5 hp", input: "10.5 A", output: "9 A", capacity: "5.9 kVA" },
  "5.5": { power: "5.5", id: "MD380L-T5.5GB", rating: "5.5 kW / 7.5 hp", input: "14.6 A", output: "13 A", capacity: "8.9 kVA" }
};
const selectors = [...document.querySelectorAll("[data-select]")];
const displayFields = [...document.querySelectorAll("[data-model-value]")];
const quotePower = document.querySelector("#quote-power");
const form = document.querySelector("#quote-form");
const quoteStatus = document.querySelector("#quote-status");
const menu = document.querySelector(".menu-button");
const nav = document.querySelector("#nav");
let selected = models["3.7"];
let insideStudio;

function selectPower(power) {
  selected = models[power];
  for (const field of displayFields) field.textContent = selected[field.dataset.modelValue];
  for (const button of selectors) {
    if (button instanceof HTMLButtonElement) button.setAttribute("aria-pressed", String(button.dataset.select === power));
  }
  quotePower.value = power;
  quoteStatus.textContent = "";
  queueFrame();
}
for (const selector of selectors) selector.addEventListener("click", () => selectPower(selector.dataset.select));
quotePower.addEventListener("change", () => selectPower(quotePower.value));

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

form.addEventListener("submit", event => {
  event.preventDefault();
  const fields = new FormData(form);
  const model = models[fields.get("power")];
  const details = fields.get("details").trim();
  const text = [
    "Quote request for SK Elevators",
    "Product: Inovance " + model.id,
    "Motor rating: " + model.rating,
    "Quantity: " + fields.get("quantity"),
    ...(details ? ["", "Project details:", details] : [])
  ].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const download = document.createElement("a");
  download.href = url;
  download.download = "SK-Elevators-" + model.id + "-quote-request.txt";
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  quoteStatus.textContent = "Quote request prepared for " + model.id + ".";
});
document.querySelector("#year").textContent = new Date().getFullYear();

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motionButton = document.querySelector("#motion-control");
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
const photoStage = document.querySelector("#hero-photos");
const photos = [...photoStage.querySelectorAll(".hero-photo")];
const photoControls = document.querySelector(".photo-controls");
const viewButtons = [...photoControls.querySelectorAll("[data-view]")];
const insideCanvas = document.querySelector("#inside-model");
const partButtons = [...document.querySelectorAll("[data-part]")];
const partTitle = document.querySelector("#part-title");
const partDescription = document.querySelector("#part-description");
const progressBar = document.querySelector(".progress i");
let paused = reduced.matches;
let heroVisible = true;
let insideVisible = false;
let manualPart = null;
let lastPart = -1;
let spread = 0;
let frame = 0;
let lastTime = 0;
let photoIndex = 0;
let photoTimer;
let manualView = false;
let pointer = null;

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
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.querySelector("b").textContent = paused ? "Resume motion" : "Pause motion";
  lastTime = 0;
  restartPhotoCycle();
  queueFrame();
}
motionButton.addEventListener("click", () => {
  paused = !paused;
  if (!paused) manualView = false;
  updateMotion();
});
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

function showView(index, isManual = true) {
  if (isManual) {
    manualView = true;
    clearTimeout(photoTimer);
  }
  const next = (index + photos.length) % photos.length;
  if (next === photoIndex) return;
  photos[photoIndex].classList.remove("current");
  photos[photoIndex].setAttribute("aria-hidden", "true");
  viewButtons[photoIndex].setAttribute("aria-pressed", "false");
  photoIndex = next;
  photos[photoIndex].classList.add("current");
  photos[photoIndex].removeAttribute("aria-hidden");
  viewButtons[photoIndex].setAttribute("aria-pressed", "true");
}

function restartPhotoCycle() {
  clearTimeout(photoTimer);
  if (paused || manualView || !heroVisible || document.hidden || photoStage.parentElement.matches(":focus-within")) return;
  photoTimer = setTimeout(() => {
    showView(photoIndex + 1, false);
    restartPhotoCycle();
  }, 5000);
}

for (const button of viewButtons) {
  button.addEventListener("click", () => showView(Number(button.dataset.view)));
}
photoControls.hidden = false;
photoStage.parentElement.addEventListener("focusin", restartPhotoCycle);
photoStage.parentElement.addEventListener("focusout", () => queueMicrotask(restartPhotoCycle));
document.addEventListener("visibilitychange", restartPhotoCycle);

photoStage.addEventListener("pointerdown", event => {
  if (event.button !== 0 || pointer) return;
  pointer = { id: event.pointerId, x: event.clientX };
  photoStage.setPointerCapture(event.pointerId);
});
photoStage.addEventListener("pointermove", event => {
  if (!pointer || event.pointerId !== pointer.id) return;
  const delta = event.clientX - pointer.x;
  if (Math.abs(delta) < 64) return;
  showView(photoIndex - Math.sign(delta));
  pointer.x = event.clientX;
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  photoStage.addEventListener(type, event => {
    if (pointer?.id === event.pointerId) pointer = null;
  });
}
photoStage.addEventListener("keydown", event => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
  if (event.key === "Home") {
    showView(0);
  } else if (Object.hasOwn(step, event.key)) {
    showView(photoIndex + step[event.key]);
  } else {
    return;
  }
  event.preventDefault();
});

function queueFrame() {
  if (!frame) frame = requestAnimationFrame(updateFrame);
}

function updateFrame(now) {
  frame = 0;
  const elapsed = lastTime ? Math.min(now - lastTime, 45) : 16;
  lastTime = now;
  const scroll = window.scrollY;

  if (heroVisible) {
    const scrollProgress = paused ? 0 : clamp((scroll - hero.offsetTop) / (hero.clientHeight * .8));
    photoStage.style.setProperty("--photo-lift", -28 * scrollProgress + "px");
    photoStage.style.setProperty("--photo-scale", 1 + scrollProgress * .07);
  }

  const availableTravel = Math.max(1, inside.clientHeight - sticky.clientHeight);
  const story = paused ? 0 : clamp((scroll - inside.offsetTop) / availableTravel);
  if (!paused && manualPart && Math.abs(scroll - manualPart.scroll) > 80 && story > 0 && story < 1) manualPart = null;
  const target = manualPart?.value ?? smooth((story - .13) / .64);
  spread = paused ? target : mix(spread, target, 1 - Math.exp(-elapsed / 100));
  if (Math.abs(spread - target) < .002) spread = target;
  const part = target < .2 ? 0 : story < .57 && !manualPart ? 1 : 2;
  setPart(part, target >= .5);
  progressBar.style.transform = "scaleX(" + (paused ? target : story) + ")";

  if (insideVisible && insideStudio) {
    const smallStage = insideCanvas.clientWidth < 570;
    const fit = Math.min(.58, .65 * insideCanvas.clientWidth / insideCanvas.clientHeight);
    insideStudio.render({
      yaw: mix(-.57, -.95, spread),
      pitch: mix(.035, .17, spread),
      roll: mix(-.09, .11, spread),
      lift: .035 + spread * .1,
      zoom: mix(smallStage ? 1.00 : 1.04, smallStage ? fit : .70, spread),
      spread
    });
  }
  if (!paused && insideVisible && insideStudio && spread !== target) queueFrame();
}

const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === hero) {
      heroVisible = entry.isIntersecting;
      restartPhotoCycle();
    }
    if (entry.target === inside) insideVisible = entry.isIntersecting;
  }
  if (!heroVisible && !insideVisible) lastTime = 0;
  queueFrame();
});
visibility.observe(hero);
visibility.observe(inside);
window.addEventListener("scroll", queueFrame, { passive: true });
updateMotion();

function setPoster(show) {
  insideCanvas.closest(".stage").classList.toggle("has-poster", show);
  insideCanvas.nextElementSibling.hidden = !show;
  for (const button of partButtons) button.disabled = show;
}
try {
  const { createStudio } = await import("./drive.js");
  await photos[0].decode();
  insideStudio = createStudio(insideCanvas, photos[0]);
  new ResizeObserver(([entry]) => {
    insideStudio.resize(entry.contentRect.width, entry.contentRect.height);
    queueFrame();
  }).observe(insideCanvas);
  insideCanvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    setPoster(true);
  });
  insideCanvas.addEventListener("webglcontextrestored", () => {
    setPoster(false);
    queueFrame();
  });
} catch (error) {
  console.warn("3D renderer unavailable", error);
  setPoster(true);
}
