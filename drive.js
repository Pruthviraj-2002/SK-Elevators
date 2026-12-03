import * as T from "./three.module.min.js";

import { width, height, depth, noseDepth, roundedBox, frontDepth, frontHousing } from "./drive-housing.js";

const materials = {
  housing: new T.MeshStandardMaterial({ color: 0x292c2d, roughness: .62, metalness: .12 }),
  bezel: new T.MeshStandardMaterial({ color: 0x181a1b, roughness: .51, metalness: .18 }),
  rubber: new T.MeshStandardMaterial({ color: 0x141618, roughness: .89 }),
  cavity: new T.MeshStandardMaterial({ color: 0x0b0d0d, roughness: .96 }),
  steel: new T.MeshStandardMaterial({ color: 0x888d90, roughness: .4, metalness: .82 }),
  alloy: new T.MeshStandardMaterial({ color: 0x565c61, roughness: .43, metalness: .72 }),
  screw: new T.MeshStandardMaterial({ color: 0xa8aeb1, roughness: .28, metalness: .85 }),
  pcb: new T.MeshStandardMaterial({ color: 0x214835, roughness: .49, metalness: .2 }),
  copper: new T.MeshStandardMaterial({ color: 0xa66c39, roughness: .38, metalness: .66 })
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

function photoMap(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function photoMaterial(canvas, { punch = false, relief = .003, roughness = .68, metalness = 0 } = {}) {
  const map = photoMap(canvas);
  return new T.MeshStandardMaterial({
    map, color: 0xd9dade, roughness, metalness,
    alphaTest: punch ? .5 : 0, bumpMap: map, bumpScale: relief, toneMapped: false
  });
}

function photoCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#292b2e";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function section(source, x, y, width, height, punch = false) {
  const canvas = photoCanvas(Math.round(width), Math.round(height));
  const ctx = canvas.getContext("2d");
  if (punch) ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function oppositeSide(side) {
  const { naturalWidth: width, naturalHeight: height } = side;
  const clean = photoCanvas(width, height);
  const context = clean.getContext("2d");
  context.translate(width, 0);
  context.scale(-1, 1);
  context.drawImage(side, 0, 0);
  // The opposite face is unphotographed. Use the mirrored housing without the rating stickers.
  const x = .55 * width, w = .36 * width;
  const patch = section(side, x, .15 * height, w, .31 * height);
  const patchContext = patch.getContext("2d");
  patchContext.globalCompositeOperation = "destination-in";
  for (const [endX, endY] of [[patch.width, 0], [0, patch.height]]) {
    const mask = patchContext.createLinearGradient(0, 0, endX, endY);
    mask.addColorStop(0, "transparent");
    mask.addColorStop(.08, "#000");
    mask.addColorStop(.92, "#000");
    mask.addColorStop(1, "transparent");
    patchContext.fillStyle = mask;
    patchContext.fillRect(0, 0, patch.width, patch.height);
  }
  context.drawImage(patch, x, .47 * height, w, .51 * height);
  return clean;
}

const split = [0, .435, .98, 1];

function ventTop(vents) {
  const { naturalWidth: w, naturalHeight: h } = vents;
  const ventSlots = [];
  for (const [top, bottom] of [[74, 227], [256, 406], [433, 582], [612, 761]]) {
    for (const left of [23, 65, 107, 148, 189, 231, 273, 314, 356, 398]) {
      ventSlots.push({ x: left / 960, y: top / 828, w: 23 / 960, h: (bottom - top) / 828 });
    }
  }
  const top = photoCanvas(h, w);
  const topContext = top.getContext("2d");
  // The front lip of the vent photo maps to the bottom of the top texture.
  topContext.translate(h, 0);
  topContext.rotate(Math.PI / 2);
  topContext.drawImage(vents, 0, 0);
  const grate = section(top, 0, 0, h, w);
  const ctx = grate.getContext("2d");
  ctx.translate(h, 0);
  ctx.rotate(Math.PI / 2);
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  for (const slot of ventSlots) ctx.roundRect(w * slot.x, h * slot.y, w * slot.w, h * slot.h, 6);
  ctx.fill();
  return { top, grate, ventSlots };
}

export function prepareDrivePhotos({ front, side, rear, vents }) {
  const left = oppositeSide(side);
  const { top, grate, ventSlots } = ventTop(vents);
  const { naturalWidth: fw, naturalHeight: fh } = front;
  const face = section(front, 0, 0, fw, fh);
  // Bounds of the keypad in the studio front photo, normalized to the image.
  const pad = { x: 369 / 723, y: 103 / 960, w: 290 / 723, h: 388 / 960 };
  const padPixels = [fw * pad.x, fh * pad.y, fw * pad.w, fh * pad.h];
  const padCanvas = section(front, ...padPixels);
  const glass = photoCanvas(padCanvas.width, padCanvas.height);
  const glassContext = glass.getContext("2d");
  glassContext.fillStyle = "#000";
  glassContext.fillRect(0, 0, glass.width, glass.height);
  glassContext.fillStyle = "#fff";
  glassContext.fillRect(glass.width * .094, glass.height * .158, glass.width * .796, glass.height * .17);
  const keypad = new T.MeshPhysicalMaterial({
    map: photoMap(padCanvas), roughness: .72, color: 0xd9dade, toneMapped: false,
    clearcoat: .46, clearcoatRoughness: .19, clearcoatMap: new T.CanvasTexture(glass)
  });
  const faceContext = face.getContext("2d");
  faceContext.globalCompositeOperation = "destination-out";
  faceContext.beginPath();
  faceContext.roundRect(...padPixels, 14 * fw / 723);
  faceContext.fill();

  const topStrip = (image, start, end, punch = false) =>
    section(image, 0, image.height * (1 - end), image.width, image.height * (end - start), punch);
  const panels = split.slice(1).map((end, index) => {
    const start = split[index], length = end - start;
    return [
      photoMaterial(section(side, side.naturalWidth * start, 0, side.naturalWidth * length, side.naturalHeight)),
      photoMaterial(section(left, left.width * (1 - end), 0, left.width * length, left.height)),
      photoMaterial(topStrip(grate, start, end, true), { punch: true, relief: .005 }),
      materials.housing,
      materials.cavity,
      index === split.length - 2
        ? photoMaterial(section(rear, 0, 0, rear.naturalWidth, rear.naturalHeight), { roughness: .47, metalness: .28 })
        : materials.housing
    ];
  });
  return {
    panels, keypad, pad, ventSlots,
    ventBacking: photoMaterial(topStrip(top, split[1], split[2]), { relief: .002, roughness: .59 }),
    moldedFront: frontHousing(front, split[1] * depth),
    frontMaterial: photoMaterial(face, { punch: true, relief: .004, roughness: .61 })
  };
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

function createDrive(photos, explorer) {
  const root = new T.Group();
  const cover = new T.Group(), keypad = new T.Group(), electronics = new T.Group(), sink = new T.Group();
  root.add(cover, keypad, electronics, sink);
  for (const [index, part] of [cover, electronics, sink].entries()) {
    const start = split[index], end = split[index + 1];
    const trim = index === 0 ? noseDepth : 0;
    const bevel = index === 0 ? .006 : .013;
    const fullDepth = (end - start) * depth;
    const partDepth = fullDepth - trim - .002;
    const centerZ = (.5 - (start + end) / 2) * depth - trim / 2;
    mesh(part, roundedBox(width, height, partDepth, bevel, trim / fullDepth), photos.panels[index], 0, 0, centerZ);
  }
  mesh(cover, photos.moldedFront.skirt, photos.panels[0], 0, 0, 0);
  mesh(cover, photos.moldedFront.face, photos.frontMaterial, 0, 0, 0);
  addVentRecess(electronics, photos);

  const { x, y, w, h } = photos.pad;
  const padX = (x + w / 2 - .5) * width;
  const padV = 1 - y - h / 2;
  const padZ = frontDepth(x + w / 2, padV);
  const padSides = Array(6).fill(materials.bezel);
  padSides[4] = photos.keypad;
  mesh(keypad, roundedBox(w * width, h * height, .062, .012), padSides, padX, (padV - .5) * height, padZ - .029);

  if (explorer) {
    addCooling(sink);
    addElectronics(electronics);
  }

  function explode(amount) {
    cover.position.set(-.89 * amount, .26 * amount, 1.18 * amount);
    keypad.position.set(.48 * amount, 1.60 * amount, 1.5 * amount);
    const sinkCenter = (.5 - (split[2] + 1) / 2) * depth;
    const angle = .72 * amount;
    sink.rotation.y = angle;
    sink.position.set(1.05 * amount - Math.sin(angle) * sinkCenter, -.06 * amount, -.91 * amount + (1 - Math.cos(angle)) * sinkCenter);
  }

  return { root, explode };
}

function addVentRecess(electronics, photos) {
  const recess = .037;
  const floor = height / 2 - recess;
  const length = (split[2] - split[1]) * depth;
  const center = (.5 - (split[1] + split[2]) / 2) * depth;
  const backing = mesh(electronics, new T.PlaneGeometry(width, length), photos.ventBacking, 0, floor, center);
  backing.rotation.x = -Math.PI / 2;

  const walls = new T.InstancedMesh(new T.BoxGeometry(), materials.housing, photos.ventSlots.length * 4);
  const matrix = new T.Matrix4();
  let index = 0;
  function wall(x, z, w, d) {
    matrix.makeScale(w, recess, d).setPosition(x, floor + recess / 2, z);
    walls.setMatrixAt(index++, matrix);
  }
  for (const slot of photos.ventSlots) {
    const x = (.5 - slot.y - slot.h / 2) * width, z = (slot.x + slot.w / 2 - .5) * depth;
    const w = slot.h * width, d = slot.w * depth;
    wall(x - w / 2, z, .006, d);
    wall(x + w / 2, z, .006, d);
    wall(x, z - d / 2, w, .006);
    wall(x, z + d / 2, w, .006);
  }
  electronics.add(walls);
}

function addCooling(sink) {
  for (let i = 0; i < 16; i++) {
    box(sink, .023, 1.97, .39, materials.steel, -.68 + i * .09, -.03, -.70);
  }
  for (const y of [-1.1, 1.1]) {
    box(sink, 1.51, .11, .19, materials.steel, 0, y, -.79);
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
}

function addElectronics(electronics) {
  // The internal layout is an illustrative assembly for the exploded view.
  const board = new T.Group();
  board.position.z = -.19;
  electronics.add(board);
  box(board, 1.34, 1.86, .036, materials.pcb, 0, .055, .34);
  for (let i = 0; i < 7; i++) {
    const x = -.50 + i * .049;
    const endY = .65 - i * .085;
    box(board, .010, endY + .53, .003, materials.copper, x, (endY - .53) / 2, .36);
    box(board, .23, .010, .003, materials.copper, x + .115, endY, .36);
    mesh(board, new T.CircleGeometry(.014, 12), materials.screw, x, -.53, .363);
  }
  for (const x of [-.32, -.035, .25]) {
    const capacitor = mesh(board, new T.CylinderGeometry(.11, .11, .2, 24), materials.bezel, x, -.15, .45);
    capacitor.rotation.x = Math.PI / 2;
    mesh(board, new T.CircleGeometry(.095, 24), materials.screw, x, -.15, .551);
    box(board, .111, .008, .002, materials.alloy, x, -.15, .553);
    box(board, .008, .111, .002, materials.alloy, x, -.15, .553);
    for (const y of [.39, .64]) {
      box(board, .158, .113, .048, materials.rubber, x + .048, y, .393);
      for (const pin of [-.052, -.026, 0, .026, .052]) {
        box(board, .011, .157, .008, materials.steel, x + .048 + pin, y, .374);
      }
    }
  }
  for (const x of [-.59, .59]) {
    for (const y of [-.78, .87]) fastener(board, x, y, .367);
  }
  for (let i = 0; i < 7; i++) {
    box(board, .13, .19, .14, materials.bezel, -.48 + i * .16, -.87, .43);
    fastener(board, -.48 + i * .16, -.86, .502);
  }
}

function studioEnvironment() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const backdrop = ctx.createLinearGradient(0, 0, 0, 256);
  backdrop.addColorStop(0, "#62615e");
  backdrop.addColorStop(.47, "#292a2c");
  backdrop.addColorStop(1, "#515252");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Large diffusers produce broad reflections on the plastic and display glass.
  for (const [x, y, w, h, color] of [
    [31, 33, 111, 67, "#fff4e6"],
    [198, 51, 58, 98, "#f3f6ff"],
    [365, 34, 101, 44, "#d4def0"]
  ]) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const map = photoMap(canvas);
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

function softShadow(scene, width, depth, tight = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  gradient.addColorStop(0, tight ? "#261e1ab8" : "#261e1a78");
  gradient.addColorStop(.52, tight ? "#261e1a52" : "#261e1a41");
  gradient.addColorStop(1, "#261e1a00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const item = mesh(scene, new T.PlaneGeometry(width, depth), new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false
  }), 0, -1.45, 0);
  item.rotation.x = -Math.PI / 2;
  return item;
}

export function createStudio(canvas, photos, { explorer = false, surroundLighting = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));

  const scene = new T.Scene();
  scene.environment = studioEnvironment();
  scene.environmentIntensity = surroundLighting ? .86 : .53;
  scene.add(new T.HemisphereLight(0xf5efe7, 0xa3a4ab, 1.55));
  const lights = surroundLighting ? [
    [0xfff1df, 2.15, -4, 5, 5],
    [0xe8efff, 1.35, 5, 2, 4],
    [0xe3eaff, 2.40, 3, 4, -5],
    [0xefe8e0, 1.45, -5, 2, -4],
    [0xfff8ee, .85, 0, 7, 0]
  ] : [
    [0xfff2e3, 2.45, -3, 5, 6],
    [0xe6edf9, 2.0, 4, 3, -3],
    [0xf8f7f4, .65, 4, 1, 4]
  ];
  for (const [color, intensity, x, y, z] of lights) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const camera = new T.PerspectiveCamera(27.5, 1, .1, 35);
  camera.position.set(0, .88, 8.7);
  camera.lookAt(0, -.05, 0);
  const shadow = softShadow(scene, 4.0, 3.05);
  const contact = softShadow(scene, 2.35, 2.20, true);
  const drive = createDrive(photos, explorer);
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
    drive.root.updateMatrix();
    const basis = drive.root.matrix.elements;
    const lowest = lift - (Math.abs(basis[1]) * width + Math.abs(basis[5]) * height + Math.abs(basis[9]) * depth) / 2;
    const floor = Math.min(-1.35, lowest - .018);
    shadow.position.set(slide + .2, floor, -.10);
    shadow.scale.x = explorer ? Math.min(1 + spread * .36, camera.aspect * .88) : 1;
    shadow.material.opacity = .87 - spread * .24;
    contact.position.set(slide, floor + .006, .08);
    contact.rotation.z = -yaw;
    contact.material.opacity = (1 - spread) * T.MathUtils.clamp(1 - (lowest - floor) * 1.9, .25, 1);
    renderer.render(scene, camera);
  }

  return { resize, render };
}
