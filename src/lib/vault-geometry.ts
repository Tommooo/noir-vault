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
export const DOOR_THICKNESS = 0.32;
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
    new Vector2(1.15, -0.22),
    new Vector2(1.08, -0.28),
    new Vector2(1.08, -0.62),
    new Vector2(1.01, -0.68),
    new Vector2(1.01, -1.08),
    new Vector2(0.93, -1.14),
    new Vector2(0.93, -1.56),
    new Vector2(0.84, -1.62),
    new Vector2(0.84, -2.08),
    new Vector2(0.7, -2.18),
    new Vector2(0.7, -2.78),
  ];
  const geometry = new LatheGeometry(profile, 96);
  geometry.rotateX(Math.PI / 2);
  return withAoUv(geometry);
}

function ribBand(radius: number, z: number) {
  return [
    place(new CylinderGeometry(radius - 0.028, radius - 0.01, 0.07, 80, 1, true), [0, 0, z], [Math.PI / 2, 0, 0]),
    chamferRing(radius - 0.034, 0.012, z + 0.028),
    chamferRing(radius - 0.008, 0.01, z - 0.028),
  ];
}

export function createBoltGeometry() {
  const head = new CylinderGeometry(0.078, 0.084, 0.046, 6);
  head.rotateX(Math.PI / 2);
  const socket = new CylinderGeometry(0.03, 0.03, 0.05, 6);
  socket.rotateX(Math.PI / 2);
  socket.translate(0, 0, 0.01);
  const washer = new CylinderGeometry(0.102, 0.102, 0.014, 20);
  washer.rotateX(Math.PI / 2);
  washer.translate(0, 0, -0.02);
  return merge([head, socket, washer]);
}

export function createVaultGeometries() {
  const frameSteel = merge([
    place(new CylinderGeometry(1.58, 1.64, 0.26, 128, 1, true), [0, 0, -0.05], [Math.PI / 2, 0, 0]),
    chamferRing(1.55, 0.078, -0.02),
    chamferRing(1.41, 0.058, 0.034),
    chamferRing(1.29, 0.04, 0.056),
    place(new CylinderGeometry(1.5, 1.5, 0.09, 128, 1, true), [0, 0, -0.09], [Math.PI / 2, 0, 0]),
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
  ]);

  const doorGold = merge([
    chamferRing(1.06, 0.013, 0.188),
    chamferRing(0.82, 0.009, 0.19),
    chamferRing(0.58, 0.008, 0.19),
  ]);

  const wheelHardware: BufferGeometry[] = [];
  for (let index = 0; index < 6; index += 1) {
    const angle = (index * Math.PI) / 3;
    const spoke = new CylinderGeometry(0.058, 0.09, 0.54, 22);
    spoke.translate(0, 0.43, 0);
    spoke.rotateZ(angle);
    spoke.translate(0, 0, 0.27);
    wheelHardware.push(spoke);

    const collar = new TorusGeometry(0.086, 0.02, 12, 28);
    collar.rotateX(Math.PI / 2);
    collar.translate(0, 0.68, 0.29);
    collar.rotateZ(angle);
    wheelHardware.push(collar);

    const grip = new CylinderGeometry(0.094, 0.086, 0.19, 24);
    grip.translate(0, 0.8, 0);
    grip.rotateZ(angle);
    grip.translate(0, 0, 0.3);
    wheelHardware.push(grip);

    if (index === 0) {
      const hubRing = new TorusGeometry(0.24, 0.024, 14, 96);
      hubRing.translate(0, 0, 0.22);
      wheelHardware.push(hubRing);
    }

    for (let flute = 0; flute < 12; flute += 1) {
      const knurl = new BoxGeometry(0.014, 0.168, 0.022);
      const spin = (flute * Math.PI) / 6;
      knurl.translate(Math.cos(spin) * 0.09, 0.8, Math.sin(spin) * 0.09);
      knurl.rotateZ(angle);
      knurl.translate(0, 0, 0.3);
      wheelHardware.push(knurl);
    }
  }

  const chamber = createChamberTunnel();

  const ribs = merge([
    ...ribBand(1.08, -0.45),
    ...ribBand(1.01, -0.9),
    ...ribBand(0.93, -1.36),
    ...ribBand(0.84, -1.86),
  ]);

  const chamberBack = place(new CylinderGeometry(0.28, 0.28, 0.03, 64), [0, 0, -2.84], [Math.PI / 2, 0, 0]);

  return {
    frameSteel,
    frameGold,
    gasket,
    hingeSteel: merge(hingeSteelParts),
    hingeGold: merge(hingeGoldParts),
    doorFace,
    doorSteel,
    doorGold,
    wheelHardware: merge(wheelHardware),
    chamber,
    ribs,
    chamberBack,
    bolt: createBoltGeometry(),
  };
}

export function disposeVaultGeometries(geometries: ReturnType<typeof createVaultGeometries>) {
  for (const geometry of Object.values(geometries)) geometry.dispose();
}
