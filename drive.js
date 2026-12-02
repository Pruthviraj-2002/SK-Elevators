import * as T from "./three.module.min.js";

const materials = {
  housing: new T.MeshStandardMaterial({ color: 0x292c2d, roughness: .62, metalness: .12 }),
  cover: new T.MeshStandardMaterial({ color: 0x3a3c3e, roughness: .52, metalness: .17 }),
  bezel: new T.MeshStandardMaterial({ color: 0x181a1b, roughness: .51, metalness: .18 }),
  rubber: new T.MeshStandardMaterial({ color: 0x141618, roughness: .89 }),
  cavity: new T.MeshStandardMaterial({ color: 0x0b0d0d, roughness: .96 }),
  steel: new T.MeshStandardMaterial({ color: 0x888d90, roughness: .4, metalness: .82 }),
  alloy: new T.MeshStandardMaterial({ color: 0x565c61, roughness: .43, metalness: .72 }),
  screw: new T.MeshStandardMaterial({ color: 0xa8aeb1, roughness: .28, metalness: .85 }),
  pcb: new T.MeshStandardMaterial({ color: 0x214835, roughness: .49, metalness: .2 }),
  copper: new T.MeshStandardMaterial({ color: 0xa66c39, roughness: .38, metalness: .66 }),
  green: new T.MeshStandardMaterial({ color: 0x318163, roughness: .72 }),
  red: new T.MeshStandardMaterial({ color: 0x9f3931, roughness: .72 })
};

function mesh(parent, geometry, material, x, y, z) {
  const item = new T.Mesh(geometry, material);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function box(parent, width, height, depth, material, x, y, z) {
  return mesh(parent, new T.BoxGeometry(width, height, depth), material, x, y, z);
}

function shell(parent, w, h, d, b, material, x, y, z) {
  const a = w / 2 - b, c = h / 2 - b;
  const shape = new T.Shape();
  shape.moveTo(-a, -c);
  shape.lineTo(a, -c);
  shape.lineTo(a, c);
  shape.lineTo(-a, c);
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: d - 2 * b, bevelEnabled: true, bevelSegments: 3, bevelSize: b, bevelThickness: b, steps: 1
  });
  geometry.translate(0, 0, -(d - 2 * b) / 2);
  return mesh(parent, geometry, material, x, y, z);
}

function textPlane(parent, w, h, x, y, z, draw, bright = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = Math.round(768 * h / w);
  const ctx = canvas.getContext("2d");
  draw(ctx, canvas.width, canvas.height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const material = bright
    ? new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    : new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .65 });
  const plane = mesh(parent, new T.PlaneGeometry(w, h), material, x, y, z);
  plane.renderOrder = 1;
  return plane;
}

function fastener(parent, x, y, z, angle = 0) {
  const screw = new T.Group();
  screw.position.set(x, y, z);
  screw.rotation.x = angle;
  parent.add(screw);
  mesh(screw, new T.CircleGeometry(.032, 20), materials.cavity, 0, 0, 0);
  mesh(screw, new T.CircleGeometry(.023, 20), materials.screw, 0, 0, .001);
  box(screw, .031, .005, .002, materials.bezel, 0, 0, .003).rotation.z = .35;
}

function faceLabel(ctx, w) {
  ctx.fillStyle = "#ededdf";
  ctx.font = "italic 700 132px Arial";
  ctx.fillText("Inovance", 12, 130);
  ctx.fillStyle = "#cecbbc";
  ctx.font = "500 62px monospace";
  ctx.fillText("MD380L", 19, 228);
  ctx.font = "38px Arial";
  ctx.fillText("ELEVATOR AC DRIVE", 19, 294, w - 32);
}

function screen(ctx, w, h) {
  ctx.fillStyle = "#151b1b";
  ctx.fillRect(0, 0, w, h);
  const glare = ctx.createLinearGradient(0, 0, w, h);
  glare.addColorStop(0, "#636f7027");
  glare.addColorStop(.65, "#75858505");
  ctx.fillStyle = glare;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.font = "700 140px monospace";
  ctx.fillStyle = "#df6956";
  ctx.shadowColor = "#ff392a";
  ctx.shadowBlur = 11;
  ctx.fillText("50.00", w / 2, h * .72, w * .73);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#9baba0";
  ctx.font = "35px monospace";
  ctx.fillText("RUN     Hz     A", w / 2, h * .91);
}

export function createDrive() {
  const root = new T.Group();
  const cover = new T.Group(), keypad = new T.Group(), sink = new T.Group(), electronics = new T.Group();
  const sinkPivot = new T.Group();
  sink.position.z = .64;
  sinkPivot.add(sink);
  root.add(cover, keypad, electronics, sinkPivot);

  shell(sink, 1.59, 2.44, .48, .04, materials.alloy, 0, 0, -.64);
  for (let i = 0; i < 16; i++) {
    box(sink, .023, 1.97, .31, materials.steel, -.68 + i * .09, -.03, -.91);
  }
  for (const y of [-1.1, 1.1]) {
    box(sink, 1.51, .11, .14, materials.steel, 0, y, -.896);
  }
  for (const x of [-.34, .34]) {
    const fan = new T.Group();
    fan.position.set(x, -1.219, -.65);
    fan.rotation.x = Math.PI / 2;
    sink.add(fan);
    mesh(fan, new T.CircleGeometry(.185, 34), materials.cavity, 0, 0, 0);
    mesh(fan, new T.RingGeometry(.172, .196, 34), materials.alloy, 0, 0, .008);
    for (let i = 0; i < 7; i++) {
      const blade = new T.Group();
      blade.rotation.z = i * 2 * Math.PI / 7;
      fan.add(blade);
      box(blade, .058, .111, .016, materials.housing, .022, .105, .01).rotation.z = -.38;
    }
    mesh(fan, new T.CircleGeometry(.063, 24), materials.alloy, 0, 0, .024);
  }

  shell(electronics, 1.57, 2.39, .95, .064, materials.housing, 0, 0, -.16);
  for (const side of [-1, 1]) {
    const x = side * .782;
    box(electronics, .015, 1.49, .69, materials.cavity, x, .055, -.13);
    for (let i = 0; i < 22; i++) {
      box(electronics, .047, .026, .735, materials.cover, x, -.67 + i * .069, -.13);
    }
    for (const z of [-.29, .065]) {
      box(electronics, .049, 1.49, .034, materials.cover, x, .055, z);
    }
  }

  // Heat-dissipation grilles sit over a recessed top panel.
  box(electronics, 1.36, .024, .74, materials.cavity, 0, 1.195, -.16);
  for (let i = 0; i < 17; i++) {
    box(electronics, .027, .03, .75, materials.cover, -.645 + i * .081, 1.207, -.16);
  }
  for (const z of [-.54, -.17, .22]) {
    box(electronics, 1.41, .036, .026, materials.cover, 0, 1.212, z);
  }

  // The internal layout is an illustrative assembly for the exploded view.
  box(electronics, 1.34, 1.86, .036, materials.pcb, 0, .055, .34);
  for (let i = 0; i < 5; i++) {
    box(electronics, .043, 1.38 - i * .07, .005, materials.copper, -.46 + i * .071, .08, .363);
  }
  for (const x of [-.3, -.02, .26]) {
    const capacitor = mesh(electronics, new T.CylinderGeometry(.11, .11, .2, 24), materials.bezel, x, -.15, .45);
    capacitor.rotation.x = Math.PI / 2;
    mesh(electronics, new T.CircleGeometry(.096, 24), materials.alloy, x, -.15, .551);
    box(electronics, .14, .075, .12, materials.rubber, x, .41, .416);
  }
  for (let i = 0; i < 7; i++) {
    box(electronics, .13, .19, .14, materials.bezel, -.48 + i * .16, -.87, .43);
    fastener(electronics, -.48 + i * .16, -.86, .502);
  }

  shell(cover, 1.62, 2.42, .52, .08, materials.cover, 0, .01, .6);
  shell(cover, 1.51, .57, .085, .025, materials.housing, 0, -.865, .854);
  for (const x of [-.61, .61]) {
    fastener(cover, x, -.94, .898);
  }
  box(cover, 1.49, .014, .018, materials.cavity, 0, -.56, .867);
  box(cover, .55, .43, .012, materials.cavity, -.39, .21, .865);
  for (let i = 0; i < 7; i++) {
    box(cover, .564, .022, .028, materials.bezel, -.39, .03 + i * .058, .877);
  }
  textPlane(cover, .6, .26, -.369, .858, .863, faceLabel);
  textPlane(cover, .65, .25, -.17, -.862, .901, (ctx, w, h) => {
    ctx.fillStyle = "#c7af68";
    ctx.beginPath();
    ctx.moveTo(67, 35);
    ctx.lineTo(123, 138);
    ctx.lineTo(11, 138);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#282922";
    ctx.font = "bold 78px Arial";
    ctx.fillText("!", 55, 124);
    ctx.fillStyle = "#d5d3c5";
    ctx.font = "bold 59px Arial";
    ctx.fillText("CAUTION", 150, 129);
    ctx.font = "33px Arial";
    ctx.fillText("Read the instruction manual", 15, h - 78, w - 19);
    ctx.fillText("before servicing the drive.", 15, h - 30, w - 19);
  });

  shell(keypad, .647, 1.184, .118, .023, materials.bezel, .365, .454, .9);
  shell(keypad, .563, 1.083, .033, .011, materials.housing, .365, .453, .965);
  textPlane(keypad, .477, .238, .365, .763, .986, screen, true);
  const keys = [
    [-.142, .515, "PRG", materials.alloy], [0, .515, "▲", materials.rubber], [.142, .515, "ENT", materials.alloy],
    [-.142, .365, "MF", materials.rubber], [0, .365, "▼", materials.rubber], [.142, .365, "▶", materials.rubber],
    [-.114, .151, "RUN", materials.green], [.114, .151, "STOP", materials.red]
  ];
  for (const [x, y, name, material] of keys) {
    const cap = mesh(keypad, new T.CylinderGeometry(.059, .064, .021, 20), material, .365 + x, y, .987);
    cap.rotation.x = Math.PI / 2;
    textPlane(keypad, .108, .05, .365 + x, y, 1.0, (ctx, w, h) => {
      ctx.fillStyle = "#f4ede1";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 222px Arial";
      ctx.fillText(name, w / 2, h / 2, w - 45);
    }, true);
  }

  let labelPower = "";
  let label;
  function setPower(power) {
    if (power === labelPower) return;
    labelPower = power;
    if (label) {
      cover.remove(label);
      label.geometry.dispose();
      label.material.map.dispose();
      label.material.dispose();
    }
    label = textPlane(cover, .64, .12, -.355, -.37, .863, (ctx, w, h) => {
      ctx.fillStyle = "#1a1d1cd9";
      ctx.fillRect(0, 6, w, h - 12);
      ctx.fillStyle = "#d8d4c9";
      ctx.font = "48px monospace";
      ctx.fillText("MD380L-T" + power + "GB", 26, 58);
      ctx.font = "35px Arial";
      ctx.fillText("3 PHASE  ·  " + power + " kW", 26, 112);
    });
  }

  function explode(amount) {
    cover.position.set(-.89 * amount, .26 * amount, 1.18 * amount);
    keypad.position.set(-.36 * amount, 1.07 * amount, 1.7 * amount);
    sinkPivot.position.set(.91 * amount, -.06 * amount, -.64 - .98 * amount);
    sinkPivot.rotation.y = -1.25 * amount;
  }

  setPower("3.7");
  return { root, explode, setPower };
}

function softShadow(scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  gradient.addColorStop(0, "#29251ec2");
  gradient.addColorStop(.37, "#29251e62");
  gradient.addColorStop(1, "#29251e00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const item = mesh(scene, new T.PlaneGeometry(4.8, 3.05), new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, opacity: .6
  }), 0, -1.61, 0);
  item.rotation.x = -Math.PI / 2;
  return item;
}

export function createStudio(canvas, { still = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: still });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.17;
  renderer.setPixelRatio(still ? 1 : Math.min(devicePixelRatio || 1, 1.6));

  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xf9eee4, 0xadaebf, 2.1));
  const lights = [
    [0xffecda, 3.2, -3, 5, 6],
    [0xe1eafa, 2.6, 4, 3, -3],
    [0xffffff, 1.2, 4, 0, 4]
  ];
  for (const [color, intensity, x, y, z] of lights) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const camera = new T.PerspectiveCamera(31, 1, .1, 35);
  camera.position.set(0, 1.15, 7.95);
  camera.lookAt(0, -.06, 0);
  const shadow = softShadow(scene);
  const drive = createDrive();
  scene.add(drive.root);

  function resize(width, height) {
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function render({ yaw = -.56, pitch = -.02, roll = -.10, lift = 0, slide = 0, spread = 0, zoom = 1 }) {
    drive.root.rotation.set(pitch, yaw, roll);
    drive.root.position.set(slide, lift, 0);
    drive.root.scale.setScalar(zoom);
    drive.explode(spread);
    shadow.position.x = slide;
    shadow.material.opacity = .61 - spread * .23;
    renderer.render(scene, camera);
  }

  return { resize, render, setPower: drive.setPower };
}
