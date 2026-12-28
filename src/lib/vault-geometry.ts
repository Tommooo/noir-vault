import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const DOOR_RADIUS = 1.16;
export const DOOR_THICKNESS = 0.38;
export const HINGE_X = -1.22;
export const BOLT_COUNT = 16;
export const BOLT_RADIUS = 1.46;

function withAoUv(geometry: BufferGeometry) {
  const uv = geometry.getAttribute("uv");
  if (uv && !geometry.getAttribute("uv2")) geometry.setAttribute("uv2", uv);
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

function merge(parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge vault geometry");
  merged.computeVertexNormals();
  return withAoUv(merged);
}

function chamferRing(radius: number, tube: number, z = 0) {
  return place(new TorusGeometry(radius, tube, 18, 128), [0, 0, z]);
}

function createChamberTunnel() {
  const profile = [
    new Vector2(1.15, 0.04),
    new Vector2(1.15, -0.18),
    new Vector2(1.09, -0.24),
    new Vector2(1.09, -0.58),
    new Vector2(1.02, -0.64),
    new Vector2(1.02, -1.02),
    new Vector2(0.94, -1.08),
    new Vector2(0.94, -1.5),
    new Vector2(0.85, -1.56),
    new Vector2(0.85, -2.02),
    new Vector2(0.74, -2.1),
    new Vector2(0.74, -2.52),
    new Vector2(0.62, -2.62),
    new Vector2(0.62, -3.05),
    new Vector2(0.48, -3.18),
    new Vector2(0.48, -3.28),
    new Vector2(0.36, -3.34),
    new Vector2(0.18, -3.38),
    new Vector2(0.0, -3.4),
  ];
  const geometry = new LatheGeometry(profile, 96);
  geometry.rotateX(Math.PI / 2);
  return withAoUv(geometry);
}

function ribBand(radius: number, z: number) {
  return [
    place(new CylinderGeometry(radius - 0.078, radius - 0.012, 0.15, 96, 1, true), [0, 0, z], [Math.PI / 2, 0, 0]),
    chamferRing(radius - 0.046, 0.024, z),
  ];
}

export function createBoltGeometry() {
  const head = new CylinderGeometry(0.096, 0.104, 0.052, 6);
  head.rotateX(Math.PI / 2);
  const chamfer = new CylinderGeometry(0.078, 0.096, 0.016, 6);
  chamfer.rotateX(Math.PI / 2);
  chamfer.translate(0, 0, 0.03);
  const socket = new CylinderGeometry(0.034, 0.034, 0.028, 6);
  socket.rotateX(Math.PI / 2);
  socket.translate(0, 0, 0.028);
  const washer = new CylinderGeometry(0.128, 0.128, 0.016, 24);
  washer.rotateX(Math.PI / 2);
  washer.translate(0, 0, -0.024);
  return merge([head, chamfer, socket, washer]);
}

export function createVaultGeometries() {
  const boltWells: BufferGeometry[] = [];
  for (let i = 0; i < BOLT_COUNT; i += 1) {
    const angle = (i / BOLT_COUNT) * Math.PI * 2 - Math.PI / 2;
    boltWells.push(
      place(
        new CylinderGeometry(0.148, 0.156, 0.046, 24),
        [Math.cos(angle) * BOLT_RADIUS, Math.sin(angle) * BOLT_RADIUS, 0.042],
        [Math.PI / 2, 0, 0],
      ),
    );
  }

  const frameSteel = merge([
    place(new CylinderGeometry(1.58, 1.64, 0.26, 128, 1, true), [0, 0, -0.05], [Math.PI / 2, 0, 0]),
    chamferRing(1.55, 0.078, -0.02),
    chamferRing(1.41, 0.058, 0.034),
    chamferRing(1.29, 0.04, 0.056),
    place(new CylinderGeometry(1.5, 1.5, 0.09, 128, 1, true), [0, 0, -0.09], [Math.PI / 2, 0, 0]),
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
  for (const y of [-0.56, -0.28, 0, 0.28, 0.56]) {
    hingeSteelParts.push(
      place(new CylinderGeometry(0.132, 0.132, 0.2, 32), [HINGE_X - 0.13, y, 0.06]),
      place(new CylinderGeometry(0.046, 0.046, 0.24, 18), [HINGE_X - 0.12, y, 0.05]),
      place(new CylinderGeometry(0.07, 0.07, 0.16, 20), [HINGE_X + 0.04, y, 0.05], [0, 0, Math.PI / 2]),
    );
    hingeGoldParts.push(
      place(new CylinderGeometry(0.126, 0.126, 0.028, 32), [HINGE_X - 0.12, y + 0.108, 0.05]),
      place(new CylinderGeometry(0.126, 0.126, 0.028, 32), [HINGE_X - 0.12, y - 0.108, 0.05]),
    );
  }

  const doorFace = place(
    new CylinderGeometry(DOOR_RADIUS, DOOR_RADIUS, DOOR_THICKNESS, 128),
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
  );

  const doorSteel = merge([
    place(new CylinderGeometry(1.05, 1.05, 0.04, 96), [0, 0, 0.168], [Math.PI / 2, 0, 0]),
    chamferRing(0.92, 0.024, 0.182),
    chamferRing(DOOR_RADIUS - 0.01, 0.034, 0.03),
    chamferRing(0.72, 0.018, 0.184),
    place(new CylinderGeometry(0.5, 0.54, 0.03, 64), [0, 0, 0.176], [Math.PI / 2, 0, 0]),
    place(new BoxGeometry(0.32, 0.13, 0.12), [HINGE_X + 0.18, -0.48, 0.04]),
    place(new BoxGeometry(0.32, 0.13, 0.12), [HINGE_X + 0.18, 0.48, 0.04]),
    place(new BoxGeometry(0.32, 0.13, 0.12), [HINGE_X + 0.18, 0, 0.04]),
    place(new CylinderGeometry(1.08, 1.08, 0.028, 96), [0, 0, -0.198], [Math.PI / 2, 0, 0]),
    chamferRing(0.98, 0.02, -0.214),
    chamferRing(0.74, 0.016, -0.216),
    chamferRing(0.46, 0.014, -0.216),
    place(new CylinderGeometry(0.22, 0.24, 0.03, 48), [0, 0, -0.208], [Math.PI / 2, 0, 0]),
  ]);

  const doorGold = merge([
    chamferRing(1.06, 0.013, 0.188),
    chamferRing(0.82, 0.009, 0.19),
    chamferRing(0.58, 0.008, 0.19),
  ]);

  const wheelSteelParts: BufferGeometry[] = [];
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

  const ribs = merge([
    ...ribBand(1.08, -0.45),
    ...ribBand(1.01, -0.9),
    ...ribBand(0.93, -1.36),
    ...ribBand(0.84, -1.86),
  ]);

  return {
    frameSteel,
    frameGold,
    gasket,
    hingeSteel: merge(hingeSteelParts),
    hingeGold: merge(hingeGoldParts),
    doorFace,
    doorSteel,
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
