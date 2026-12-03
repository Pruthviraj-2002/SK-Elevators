import * as T from "./three.module.min.js";

export const width = 1.60;
export const height = 2.48;
export const depth = 1.83;
export const noseDepth = .19;

export function roundedBox(width, height, depth, radius, frontTrim = 0) {
  const edgeSteps = 4;
  const segments = edgeSteps * 2 + 1;
  const verticesPerFace = (segments + 1) ** 2;
  const geometry = new T.BoxGeometry(width, height, depth, segments, segments, segments);
  const { position, normal, uv } = geometry.attributes;
  const inner = new T.Vector3(width / 2 - radius, height / 2 - radius, depth / 2 - radius);
  const lower = inner.clone().negate();
  const point = new T.Vector3(), nearest = new T.Vector3(), direction = new T.Vector3();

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
    let u = coordinate(uv.getX(i), uSize) / uSize;
    let v = coordinate(uv.getY(i), vSize) / vSize;
    if (face === 0) u = T.MathUtils.lerp(frontTrim, 1, u);
    if (face === 1) u *= 1 - frontTrim;
    if (face === 2) v = T.MathUtils.lerp(frontTrim, 1, v);
    uv.setXY(i, u, v);
  }
  return geometry;
}

const smooth = T.MathUtils.smoothstep;

export function frontDepth(u, v) {
  const edge = smooth(Math.min(u, 1 - u, v, 1 - v), 0, .067);
  const rib = Math.exp(-(((u - .437) / .031) ** 2)) * smooth(v, 0, .12) * (1 - smooth(v, .88, 1));
  const inset = smooth(u, .46, .52) * (1 - smooth(u, .92, .96))
    * smooth(v, .058, .095) * (1 - smooth(v, .90, .965));
  return depth / 2 - .045 * (1 - edge) + .027 * rib - .023 * inset;
}

const directions = 128;
const faceRings = 34;

function frontOutline(image) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  const outline = [];
  for (let i = 0; i < directions; i++) {
    const angle = i * 2 * Math.PI / directions;
    const x = Math.cos(angle), y = Math.sin(angle);
    const limit = Math.min(width / (2 * Math.abs(x)), height / (2 * Math.abs(y)));
    let distance = limit;
    for (let step = 0; step < 40; step++) {
      distance = limit * (1 - step * .004);
      const px = Math.round((w - 1) * (.5 + x * distance / width));
      const py = Math.round((h - 1) * (.5 - y * distance / height));
      if (data[4 * (py * w + px) + 3] > 160) break;
    }
    outline.push(new T.Vector2(x * distance, y * distance));
  }
  return outline.map((point, i) => point.clone().multiplyScalar(.72)
    .addScaledVector(outline[(i + directions - 1) % directions], .14)
    .addScaledVector(outline[(i + 1) % directions], .14));
}

function surfaceGeometry(outline) {
  const positions = [0, 0, frontDepth(.5, .5)];
  const uv = [.5, .5], indices = [];
  for (let band = 1; band <= faceRings; band++) {
    const fraction = band / faceRings;
    for (let i = 0; i < directions; i++) {
      const x = outline[i].x * fraction, y = outline[i].y * fraction;
      const u = .5 + x / width, v = .5 + y / height;
      positions.push(x, y, frontDepth(u, v));
      uv.push(u, v);
      const start = 1 + (band - 1) * directions;
      const a = start + i, b = start + (i + 1) % directions;
      if (band === 1) indices.push(0, a, b);
      else indices.push(a - directions, a, b, a - directions, b, b - directions);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function skirtGeometry(outline, coverDepth) {
  const profiles = [
    [noseDepth + .012, 0], [.15, .12], [.099, .37], [.056, .72], [0, 1]
  ];
  const levels = profiles.map(([distance, blend]) => outline.map((point, i) => {
    const angle = i * 2 * Math.PI / directions;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const limit = Math.min(width / (2 * Math.abs(dx)), height / (2 * Math.abs(dy)));
    const x = T.MathUtils.lerp(dx * limit, point.x, blend);
    const y = T.MathUtils.lerp(dy * limit, point.y, blend);
    const z = blend === 1 ? frontDepth(.5 + x / width, .5 + y / height) : depth / 2 - distance;
    return new T.Vector3(x, y, z);
  }));
  const geometry = new T.BufferGeometry();
  const positions = [], normals = [], uv = [];
  function append(face, level, i) {
    const point = levels[level][i];
    const tangent = levels[level][(i + 1) % directions].clone()
      .sub(levels[level][(i + directions - 1) % directions]);
    const along = levels[Math.min(level + 1, levels.length - 1)][i].clone()
      .sub(levels[Math.max(level - 1, 0)][i]);
    const normal = tangent.cross(along).normalize();
    const longitudinal = (depth / 2 - point.z) / coverDepth;
    positions.push(point.x, point.y, point.z);
    normals.push(normal.x, normal.y, normal.z);
    if (face === 0 || face === 1) uv.push(face === 0 ? longitudinal : 1 - longitudinal, .5 + point.y / height);
    else uv.push(.5 + point.x / width, face === 2 ? longitudinal : 1 - longitudinal);
  }
  for (const face of [0, 1, 2, 3]) {
    const start = positions.length / 3;
    for (let i = 0; i < directions; i++) {
      const angle = (i + .5) * 2 * Math.PI / directions;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const side = Math.abs(dx / width) > Math.abs(dy / height) ? Number(dx < 0) : 2 + Number(dy < 0);
      if (side !== face) continue;
      const next = (i + 1) % directions;
      for (let level = 0; level < levels.length - 1; level++) {
        append(face, level, i);
        append(face, level, next);
        append(face, level + 1, next);
        append(face, level, i);
        append(face, level + 1, next);
        append(face, level + 1, i);
      }
    }
    geometry.addGroup(start, positions.length / 3 - start, face);
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return geometry;
}

export function frontHousing(image, coverDepth) {
  const outline = frontOutline(image);
  return { face: surfaceGeometry(outline), skirt: skirtGeometry(outline, coverDepth) };
}
