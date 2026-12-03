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

function photoPlane(parent, canvas, width, height, x, y, z) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new T.MeshBasicMaterial({ map, transparent: true, alphaTest: .08, toneMapped: false });
  mesh(parent, new T.PlaneGeometry(width, height), material, x, y, z);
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

function addFrontPanel(cover, keypad, photo) {
  const width = 1.64, height = 2.44, centerY = .01;
  const photoWidth = photo.naturalWidth, photoHeight = photo.naturalHeight;
  // Pixel bounds of the keypad and bezel in studio/front.webp.
  const left = 366, top = 98, padWidth = 293, padHeight = 394;
  const face = document.createElement("canvas");
  face.width = photoWidth;
  face.height = photoHeight;
  const faceContext = face.getContext("2d");
  faceContext.drawImage(photo, 0, 0);
  faceContext.clearRect(left, top, padWidth, padHeight);
  photoPlane(cover, face, width, height, 0, centerY, .862);

  const pad = document.createElement("canvas");
  pad.width = padWidth;
  pad.height = padHeight;
  pad.getContext("2d").drawImage(photo, left, top, padWidth, padHeight, 0, 0, padWidth, padHeight);
  const padX = ((left + padWidth / 2) / photoWidth - .5) * width;
  const padY = centerY + (.5 - (top + padHeight / 2) / photoHeight) * height;
  const keypadWidth = padWidth / photoWidth * width;
  const keypadHeight = padHeight / photoHeight * height;
  shell(keypad, keypadWidth, keypadHeight, .048, .019, materials.bezel, padX, padY, .844);
  photoPlane(keypad, pad, keypadWidth, keypadHeight, padX, padY, .869);
}

function createDrive(frontPhoto) {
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
  addFrontPanel(cover, keypad, frontPhoto);

  function explode(amount) {
    cover.position.set(-.89 * amount, .26 * amount, 1.18 * amount);
    keypad.position.set(.48 * amount, 1.66 * amount, 1.5 * amount);
    sinkPivot.position.set(.91 * amount, -.06 * amount, -.64 - .98 * amount);
    sinkPivot.rotation.y = -1.25 * amount;
  }

  return { root, explode };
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

export function createStudio(canvas, frontPhoto) {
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
  const drive = createDrive(frontPhoto);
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
