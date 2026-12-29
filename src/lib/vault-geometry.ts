import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  RingGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const DOOR_RADIUS = 1.16;
export const DOOR_THICKNESS = 0.38;
export const HINGE_X = -1.35;
export const BOLT_COUNT = 16;
export const BOLT_RADIUS = 1.46;

function hash01(value: number) {
  const n = Math.sin(value * 127.1) * 43758.5453;
  return n - Math.floor(n);
}

function withAoUv(geometry: BufferGeometry) {
  const uv = geometry.getAttribute("uv");
  if (uv && !geometry.getAttribute("uv2")) geometry.setAttribute("uv2", uv);
  return geometry;
}

function paintByDepth(geometry: BufferGeometry, nearShade: number, farShade: number, nearZ: number, farZ: number) {
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const span = nearZ - farZ || 1;
  for (let i = 0; i < position.count; i += 1) {
    const t = Math.min(1, Math.max(0, (nearZ - position.getZ(i)) / span));
    const dither = (hash01(i * 0.173 + position.getZ(i) * 19.7) - 0.5) * 0.045;
    const shade = Math.min(1, Math.max(0, nearShade + (farShade - nearShade) * t + dither));
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

function orientTunnelInward(geometry: BufferGeometry) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  if (!normal) return geometry;
  let outward = 0;
  let inward = 0;
  for (let i = 0; i < position.count; i += 1) {
    const radial = position.getX(i) * normal.getX(i) + position.getY(i) * normal.getY(i);
    if (radial > 0.0001) outward += 1;
    else if (radial < -0.0001) inward += 1;
  }
  if (outward <= inward) return geometry;
  for (let i = 0; i < normal.count; i += 1) {
    normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  }
  const index = geometry.getIndex();
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 2));
      index.setX(i + 2, a);
    }
    index.needsUpdate = true;
  }
  normal.needsUpdate = true;
  return geometry;
}

function place(
  geometry: BufferGeometry,
  position: [number, number, number] = [0, 0, 0],
  rotation: [number, number, number] = [0, 0, 0],
) {
  if (rotation[0]) geometry.rotateX(rotation[0]);
  if (rotation[1]) geometry.rotateY(rotation[1]);
  if (rotation[2]) geometry.rotateZ(rotation[2]);
  geometry.translate(position[0], position[1], position[2]);
  return withAoUv(geometry);
}

function merge(parts: BufferGeometry[], recomputeNormals = true) {
  for (const part of parts) withAoUv(part);
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge vault geometry");
  if (recomputeNormals) merged.computeVertexNormals();
  return withAoUv(merged);
}

function chamferRing(radius: number, tube: number, z = 0) {
  return place(new TorusGeometry(radius, tube, 12, 80), [0, 0, z]);
}

function createChamberTunnel() {
  const profile = [
    new Vector2(1.16, 0.05),
    new Vector2(1.16, -0.18),
    new Vector2(1.1, -0.26),
    new Vector2(1.1, -0.5),
    new Vector2(1.02, -0.58),
    new Vector2(1.02, -0.92),
    new Vector2(0.93, -1.02),
    new Vector2(0.93, -1.4),
    new Vector2(0.83, -1.5),
    new Vector2(0.83, -1.96),
    new Vector2(0.72, -2.08),
    new Vector2(0.72, -2.62),
    new Vector2(0.62, -2.74),
    new Vector2(0.62, -3.42),
    new Vector2(0.56, -3.54),
    new Vector2(0.56, -4.55),
    new Vector2(0.5, -4.7),
  ];
  const walls = new LatheGeometry(profile, 72);
  walls.rotateX(Math.PI / 2);
  orientTunnelInward(walls);
  return paintByDepth(withAoUv(walls), 0.62, 0.02, 0.05, -4.7);
}

function ribBand(radius: number, z: number) {
  return [
    place(new CylinderGeometry(radius, radius - 0.012, 0.11, 64, 1, true), [0, 0, z + 0.035], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(radius - 0.1, radius - 0.02, 0.2, 64, 1, true), [0, 0, z - 0.055], [Math.PI / 2, 0, 0]),
    chamferRing(radius - 0.006, 0.02, z + 0.07),
    chamferRing(radius - 0.09, 0.015, z - 0.12),
  ];
}

export function createBoltGeometry() {
  const head = new CylinderGeometry(0.084, 0.088, 0.028, 28);
  head.rotateX(Math.PI / 2);
  const chamfer = new CylinderGeometry(0.07, 0.084, 0.012, 28);
  chamfer.rotateX(Math.PI / 2);
  chamfer.translate(0, 0, 0.018);
  const socket = new CylinderGeometry(0.03, 0.03, 0.016, 6);
  socket.rotateX(Math.PI / 2);
  socket.translate(0, 0, 0.016);
  const collar = new CylinderGeometry(0.1, 0.104, 0.012, 28);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, 0, -0.014);
  return merge([head, chamfer, socket, collar]);
}

export function createVaultGeometries() {
  const boltWells: BufferGeometry[] = [];
  for (let i = 0; i < BOLT_COUNT; i += 1) {
    const angle = (i / BOLT_COUNT) * Math.PI * 2 - Math.PI / 2;
    boltWells.push(
      place(
        new CylinderGeometry(0.128, 0.134, 0.034, 28),
        [Math.cos(angle) * BOLT_RADIUS, Math.sin(angle) * BOLT_RADIUS, 0.03],
        [Math.PI / 2, 0, 0],
      ),
      place(
        new CylinderGeometry(0.1, 0.1, 0.016, 28),
        [Math.cos(angle) * BOLT_RADIUS, Math.sin(angle) * BOLT_RADIUS, 0.02],
        [Math.PI / 2, 0, 0],
      ),
    );
  }

  const frameSteel = merge([
    place(new CylinderGeometry(1.58, 1.64, 0.26, 80, 1, true), [0, 0, -0.05], [Math.PI / 2, 0, 0]),
    chamferRing(1.55, 0.078, -0.02),
    chamferRing(1.41, 0.058, 0.034),
    chamferRing(1.29, 0.04, 0.056),
    place(new CylinderGeometry(1.5, 1.5, 0.09, 80, 1, true), [0, 0, -0.09], [Math.PI / 2, 0, 0]),
    ...boltWells,
  ]);

  const frameGold = merge([
    chamferRing(1.34, 0.012, 0.06),
    chamferRing(1.22, 0.01, 0.064),
  ]);

  const gasket = merge([
    chamferRing(1.185, 0.018, 0.022),
    place(new CylinderGeometry(1.175, 1.175, 0.055, 96, 1, true), [0, 0, -0.012], [Math.PI / 2, 0, 0]),
  ]);

  const hingeSteelParts: BufferGeometry[] = [];
  const hingeGoldParts: BufferGeometry[] = [];
  const hingeArmParts: BufferGeometry[] = [];
  const hingeArmGoldParts: BufferGeometry[] = [];
  const hingeZ = 0.05;
  const barrelR = 0.128;
  // Frame knuckles keep the closed luxe3 stack, sitting on the pin axis and clear of the slab rim.
  for (const y of [-0.56, -0.28, 0, 0.28, 0.56]) {
    hingeSteelParts.push(
      place(new CylinderGeometry(barrelR, barrelR, 0.168, 48), [HINGE_X, y, hingeZ]),
      place(new CylinderGeometry(0.044, 0.044, 0.22, 20), [HINGE_X, y, hingeZ]),
      place(new BoxGeometry(0.11, 0.09, 0.078), [HINGE_X - 0.12, y, hingeZ - 0.028]),
      place(new BoxGeometry(0.09, 0.07, 0.07), [HINGE_X + 0.08, y, hingeZ - 0.01]),
    );
    hingeGoldParts.push(
      place(new CylinderGeometry(barrelR - 0.008, barrelR - 0.008, 0.024, 40), [HINGE_X, y + 0.096, hingeZ]),
      place(new CylinderGeometry(barrelR - 0.008, barrelR - 0.008, 0.024, 40), [HINGE_X, y - 0.096, hingeZ]),
    );
  }
  hingeSteelParts.push(place(new CylinderGeometry(0.028, 0.028, 1.42, 20), [HINGE_X, 0, hingeZ]));

  const armOuter = HINGE_X + barrelR - 0.012;
  const armInner = -DOOR_RADIUS + 0.2;
  const armLen = armInner - armOuter;
  const armMid = (armInner + armOuter) * 0.5;
  const wrapX = -DOOR_RADIUS + 0.02;
  for (const y of [-0.42, -0.14, 0.42]) {
    hingeArmParts.push(
      place(new CylinderGeometry(barrelR - 0.004, barrelR - 0.004, 0.118, 48), [HINGE_X, y, hingeZ]),
      place(new CylinderGeometry(0.034, 0.034, 0.168, 24), [HINGE_X, y, hingeZ]),
      place(new BoxGeometry(0.2, 0.2, 0.168), [HINGE_X + 0.12, y, -0.02]),
      place(new CylinderGeometry(0.028, 0.028, 0.2, 16), [HINGE_X + 0.12, y, 0.07], [Math.PI / 2, 0, 0]),
      place(new BoxGeometry(armLen + 0.08, 0.22, 0.188), [armMid, y, -0.04]),
      place(new CylinderGeometry(0.026, 0.026, armLen + 0.04, 16), [armMid, y + 0.1, 0.05], [0, 0, Math.PI / 2]),
      place(new CylinderGeometry(0.026, 0.026, armLen + 0.04, 16), [armMid, y - 0.1, 0.05], [0, 0, Math.PI / 2]),
      place(new BoxGeometry(0.14, 0.21, 0.24), [wrapX, y, -0.07]),
      place(new BoxGeometry(0.5, 0.2, 0.072), [-DOOR_RADIUS + 0.32, y, -0.214]),
      place(new CylinderGeometry(0.022, 0.022, 0.5, 14), [-DOOR_RADIUS + 0.32, y, -0.176], [0, 0, Math.PI / 2]),
      place(new CylinderGeometry(0.038, 0.042, 0.028, 6), [-DOOR_RADIUS + 0.18, y, -0.168], [Math.PI / 2, 0, 0]),
      place(new CylinderGeometry(0.038, 0.042, 0.028, 6), [-DOOR_RADIUS + 0.46, y, -0.168], [Math.PI / 2, 0, 0]),
    );
    hingeArmGoldParts.push(
      place(new CylinderGeometry(barrelR + 0.006, barrelR + 0.006, 0.028, 40), [HINGE_X, y + 0.072, hingeZ]),
      place(new CylinderGeometry(barrelR + 0.006, barrelR + 0.006, 0.028, 40), [HINGE_X, y - 0.072, hingeZ]),
      place(new TorusGeometry(barrelR - 0.01, 0.012, 10, 36), [HINGE_X, y + 0.072, hingeZ], [Math.PI / 2, 0, 0]),
      place(new TorusGeometry(barrelR - 0.01, 0.012, 10, 36), [HINGE_X, y - 0.072, hingeZ], [Math.PI / 2, 0, 0]),
    );
  }

  const doorFace = place(
    new CylinderGeometry(DOOR_RADIUS, DOOR_RADIUS, DOOR_THICKNESS, 128),
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
  );

  const doorRim = merge(
    [
      chamferRing(DOOR_RADIUS - 0.01, 0.01, DOOR_THICKNESS * 0.5 + 0.001),
      chamferRing(DOOR_RADIUS - 0.01, 0.009, -DOOR_THICKNESS * 0.5 - 0.001),
      place(new RingGeometry(DOOR_RADIUS - 0.028, DOOR_RADIUS + 0.001, 128), [0, 0, DOOR_THICKNESS * 0.5 + 0.0015]),
      place(new RingGeometry(DOOR_RADIUS - 0.028, DOOR_RADIUS + 0.001, 128), [0, 0, -DOOR_THICKNESS * 0.5 - 0.0015], [Math.PI, 0, 0]),
    ],
    true,
  );

  const doorSteel = merge([
    place(new CylinderGeometry(1.05, 1.05, 0.04, 96), [0, 0, 0.168], [Math.PI / 2, 0, 0]),
    chamferRing(0.92, 0.024, 0.182),
    chamferRing(0.72, 0.018, 0.184),
    place(new CylinderGeometry(0.5, 0.54, 0.03, 64), [0, 0, 0.176], [Math.PI / 2, 0, 0]),
  ]);

  const doorBack = merge([
    place(new CylinderGeometry(1.08, 1.08, 0.028, 96), [0, 0, -0.198], [Math.PI / 2, 0, 0]),
    chamferRing(0.98, 0.02, -0.214),
    chamferRing(0.86, 0.014, -0.22),
    chamferRing(0.74, 0.016, -0.216),
    chamferRing(0.58, 0.012, -0.222),
    chamferRing(0.46, 0.014, -0.216),
    place(new CylinderGeometry(0.22, 0.24, 0.03, 48), [0, 0, -0.208], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(0.2, 0.22, 0.046, 48), [0, 0, -0.236], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(0.09, 0.1, 0.03, 32), [0, 0, -0.268], [Math.PI / 2, 0, 0]),
    place(new BoxGeometry(0.72, 0.42, 0.028), [0.08, 0, -0.228]),
    place(new BoxGeometry(0.18, 0.34, 0.022), [-0.28, 0, -0.246]),
    place(new BoxGeometry(0.18, 0.34, 0.022), [0.34, 0, -0.246]),
    place(new CylinderGeometry(0.034, 0.034, 0.02, 16), [-0.28, 0.12, -0.26], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(0.034, 0.034, 0.02, 16), [-0.28, -0.12, -0.26], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(0.034, 0.034, 0.02, 16), [0.34, 0.12, -0.26], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(0.034, 0.034, 0.02, 16), [0.34, -0.12, -0.26], [Math.PI / 2, 0, 0]),
    place(new TorusGeometry(0.3, 0.012, 12, 64), [0, 0, -0.248]),
  ]);

  const doorBolt = withAoUv(new BoxGeometry(0.58, 0.048, 0.026));

  const doorGold = merge([
    chamferRing(1.06, 0.013, 0.188),
    chamferRing(0.82, 0.009, 0.19),
    chamferRing(0.58, 0.008, 0.19),
  ]);

  const wheelSteelParts: BufferGeometry[] = [
    place(new CylinderGeometry(0.24, 0.24, 0.058, 64), [0, 0, 0.22], [Math.PI / 2, 0, 0]),
  ];
  const wheelGoldParts: BufferGeometry[] = [];
  for (let index = 0; index < 6; index += 1) {
    const angle = (index * Math.PI) / 3;
    const spoke = new CylinderGeometry(0.086, 0.124, 0.56, 28);
    spoke.translate(0, 0.44, 0);
    spoke.rotateZ(angle);
    spoke.translate(0, 0, 0.268);
    wheelSteelParts.push(spoke);

    const collar = new TorusGeometry(0.112, 0.028, 14, 32);
    collar.rotateX(Math.PI / 2);
    collar.translate(0, 0.7, 0.292);
    collar.rotateZ(angle);
    wheelGoldParts.push(collar);

    const grip = new CylinderGeometry(0.118, 0.11, 0.22, 28);
    grip.translate(0, 0.82, 0);
    grip.rotateZ(angle);
    grip.translate(0, 0, 0.302);
    wheelGoldParts.push(grip);

    if (index === 0) {
      const hubRing = new TorusGeometry(0.248, 0.028, 16, 96);
      hubRing.translate(0, 0, 0.224);
      wheelGoldParts.push(hubRing);
      const dishRing = new TorusGeometry(0.3, 0.016, 12, 80);
      dishRing.translate(0, 0, 0.198);
      wheelSteelParts.push(dishRing);
    }

    for (let flute = 0; flute < 12; flute += 1) {
      const knurl = new BoxGeometry(0.022, 0.196, 0.034);
      const spin = (flute * Math.PI) / 6;
      knurl.translate(Math.cos(spin) * 0.114, 0.82, Math.sin(spin) * 0.114);
      knurl.rotateZ(angle);
      knurl.translate(0, 0, 0.302);
      wheelGoldParts.push(knurl);
    }
  }

  const chamber = createChamberTunnel();

  const ribs = paintByDepth(
    merge([
      ...ribBand(1.09, -0.54),
      ...ribBand(1.0, -1.0),
      ...ribBand(0.9, -1.48),
      ...ribBand(0.79, -2.06),
    ]),
    0.98,
    0.22,
    -0.42,
    -2.3,
  );

  return {
    frameSteel,
    frameGold,
    gasket,
    hingeSteel: merge(hingeSteelParts, false),
    hingeGold: merge(hingeGoldParts, false),
    hingeArms: merge(hingeArmParts, false),
    hingeArmGold: merge(hingeArmGoldParts, false),
    doorFace,
    doorRim,
    doorSteel,
    doorBack,
    doorBolt,
    doorGold,
    wheelSteel: merge(wheelSteelParts),
    wheelGold: merge(wheelGoldParts),
    chamber,
    ribs,
    bolt: createBoltGeometry(),
  };
}

export function disposeVaultGeometries(geometries: ReturnType<typeof createVaultGeometries>) {
  for (const geometry of Object.values(geometries)) geometry.dispose();
}
