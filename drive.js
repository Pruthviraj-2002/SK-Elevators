import * as T from "./three.module.min.js";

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

function roundedBox(width, height, depth, radius) {
  const edgeSteps = 4;
  const segments = edgeSteps * 2 + 1;
  const verticesPerFace = (segments + 1) ** 2;
  const geometry = new T.BoxGeometry(width, height, depth, segments, segments, segments);
  const { position, normal, uv } = geometry.attributes;
  const inner = new T.Vector3(width / 2 - radius, height / 2 - radius, depth / 2 - radius);
  const lower = inner.clone().negate();
  const point = new T.Vector3(), nearest = new T.Vector3(), direction = new T.Vector3();

  // Pack subdivisions into the bevel and keep the broad photo surfaces flat.
  function coordinate(value, size) {
    const step = Math.round(value * segments);
    return step <= edgeSteps
      ? step * radius / edgeSteps
      : size - (segments - step) * radius / edgeSteps;
  }

  for (let i = 0; i < position.count; i++) {
    point.set(
      coordinate(position.getX(i) / width + .5, width) - width / 2,
      coordinate(position.getY(i) / height + .5, height) - height / 2,
      coordinate(position.getZ(i) / depth + .5, depth) - depth / 2
    );
    nearest.copy(point).clamp(lower, inner);
    direction.subVectors(point, nearest).normalize();
    point.copy(nearest).addScaledVector(direction, radius);
    position.setXYZ(i, point.x, point.y, point.z);
    normal.setXYZ(i, direction.x, direction.y, direction.z);
    const face = Math.floor(i / verticesPerFace);
    const uSize = face < 2 ? depth : width;
    const vSize = face === 2 || face === 3 ? depth : height;
    uv.setXY(i, coordinate(uv.getX(i), uSize) / uSize, coordinate(uv.getY(i), vSize) / vSize);
  }
  return geometry;
}

function photoMaterial(canvas, alphaTest = 0) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({ map, color: 0xdedede, roughness: .83, alphaTest, toneMapped: false });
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

function section(source, x, y, width, height) {
  const canvas = photoCanvas(Math.round(width), Math.round(height));
  canvas.getContext("2d").drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);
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

const width = 1.60, height = 2.48, depth = 1.83;
const split = [0, .43, .90, 1];

export function prepareDrivePhotos({ front, side, rear, vents }) {
  const left = oppositeSide(side);
  const top = photoCanvas(vents.naturalHeight, vents.naturalWidth);
  const topContext = top.getContext("2d");
  // The front lip is at the right of the vent photo and the bottom of the top UV.
  topContext.translate(top.width, 0);
  topContext.rotate(Math.PI / 2);
  topContext.drawImage(vents, 0, 0);

  const { naturalWidth: fw, naturalHeight: fh } = front;
  const face = section(front, 0, 0, fw, fh);
  // Bounds of the keypad in the studio front photo, normalized to the image.
  const pad = { x: 366 / 723, y: 98 / 960, w: 293 / 723, h: 394 / 960 };
  const padPixels = [fw * pad.x, fh * pad.y, fw * pad.w, fh * pad.h];
  const keypad = photoMaterial(section(front, ...padPixels));
  face.getContext("2d").clearRect(...padPixels);

  const panels = split.slice(1).map((end, index) => {
    const start = split[index], length = end - start;
    return [
      photoMaterial(section(side, side.naturalWidth * start, 0, side.naturalWidth * length, side.naturalHeight)),
      photoMaterial(section(left, left.width * (1 - end), 0, left.width * length, left.height)),
      photoMaterial(section(top, 0, top.height * (1 - end), top.width, top.height * length)),
      materials.housing,
      index === 0 ? photoMaterial(face, .5) : materials.cavity,
      index === split.length - 2
        ? photoMaterial(section(rear, 0, 0, rear.naturalWidth, rear.naturalHeight))
        : materials.housing
    ];
  });
  return { panels, keypad, pad };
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
    const bevel = index === 0 ? .05 : .014;
    const partDepth = (end - start) * depth - .003;
    mesh(part, roundedBox(width, height, partDepth, bevel), photos.panels[index], 0, 0, (.5 - (start + end) / 2) * depth);
  }

  const { x, y, w, h } = photos.pad;
  const padX = (x + w / 2 - .5) * width;
  const padY = (.5 - y - h / 2) * height;
  box(keypad, w * width, h * height, .034, materials.bezel, padX, padY, depth / 2 - .016);
  mesh(keypad, new T.PlaneGeometry(w * width, h * height), photos.keypad, padX, padY, depth / 2 + .002);

  if (explorer) {
    addCooling(sink);
    addElectronics(electronics);
  }

  function explode(amount) {
    cover.position.set(-.89 * amount, .26 * amount, 1.18 * amount);
    keypad.position.set(.48 * amount, 1.73 * amount, 1.5 * amount);
    const sinkCenter = (.5 - (split[2] + 1) / 2) * depth;
    const angle = .72 * amount;
    sink.rotation.y = angle;
    sink.position.set(1.05 * amount - Math.sin(angle) * sinkCenter, -.06 * amount, -.91 * amount + (1 - Math.cos(angle)) * sinkCenter);
  }

  return { root, explode };
}

function addCooling(sink) {
  for (let i = 0; i < 16; i++) {
    box(sink, .023, 1.97, .31, materials.steel, -.68 + i * .09, -.03, -.59);
  }
  for (const y of [-1.1, 1.1]) {
    box(sink, 1.51, .11, .14, materials.steel, 0, y, -.66);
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
  for (let i = 0; i < 5; i++) {
    box(board, .043, 1.38 - i * .07, .005, materials.copper, -.46 + i * .071, .08, .363);
  }
  for (const x of [-.3, -.02, .26]) {
    const capacitor = mesh(board, new T.CylinderGeometry(.11, .11, .2, 24), materials.bezel, x, -.15, .45);
    capacitor.rotation.x = Math.PI / 2;
    mesh(board, new T.CircleGeometry(.096, 24), materials.alloy, x, -.15, .551);
    box(board, .14, .075, .12, materials.rubber, x, .41, .416);
  }
  for (let i = 0; i < 7; i++) {
    box(board, .13, .19, .14, materials.bezel, -.48 + i * .16, -.87, .43);
    fastener(board, -.48 + i * .16, -.86, .502);
  }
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

export function createStudio(canvas, photos, { explorer = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.17;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));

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
    shadow.position.x = slide;
    shadow.material.opacity = .61 - spread * .23;
    renderer.render(scene, camera);
  }

  return { resize, render };
}
