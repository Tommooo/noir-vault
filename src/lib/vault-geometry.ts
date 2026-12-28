import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const DOOR_RADIUS = 1.16;
const DOOR_THICKNESS = 0.24;
const HINGE_X = -1.22;

function place(
  geometry: BufferGeometry,
  position: [number, number, number] = [0, 0, 0],
  rotation: [number, number, number] = [0, 0, 0],
) {
  if (rotation[0]) geometry.rotateX(rotation[0]);
  if (rotation[1]) geometry.rotateY(rotation[1]);
  if (rotation[2]) geometry.rotateZ(rotation[2]);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

function merge(parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge vault geometry");
  merged.computeVertexNormals();
  return merged;
}

export function createVaultGeometries() {
  const frameSteel = merge([
    place(new TorusGeometry(1.42, 0.1, 24, 128)),
    place(new TorusGeometry(1.27, 0.045, 18, 128), [0, 0, 0.02]),
    place(new TorusGeometry(1.5, 0.055, 18, 128), [0, 0, -0.04]),
    place(new CylinderGeometry(1.5, 1.5, 0.16, 128, 1, true), [0, 0, -0.02], [Math.PI / 2, 0, 0]),
  ]);

  const frameGold = merge([
    place(new TorusGeometry(1.34, 0.012, 16, 128)),
    place(new TorusGeometry(1.22, 0.01, 14, 128)),
  ]);

  const hingeSteelParts: BufferGeometry[] = [];
  const hingeGoldParts: BufferGeometry[] = [];
  for (const y of [-0.42, 0.42]) {
    hingeSteelParts.push(
      place(new CylinderGeometry(0.075, 0.075, 0.34, 20), [HINGE_X - 0.08, y, 0.02]),
      place(new BoxGeometry(0.08, 0.22, 0.16), [HINGE_X + 0.04, y, 0.02], [0, 0, Math.PI / 2]),
    );
    hingeGoldParts.push(
      place(new CylinderGeometry(0.082, 0.082, 0.045, 20), [HINGE_X - 0.08, y + 0.19, 0.02]),
      place(new CylinderGeometry(0.082, 0.082, 0.045, 20), [HINGE_X - 0.08, y - 0.19, 0.02]),
    );
  }

  const doorSteel = merge([
    place(new CylinderGeometry(DOOR_RADIUS, DOOR_RADIUS, DOOR_THICKNESS, 72), [0, 0, 0], [Math.PI / 2, 0, 0]),
    place(new CylinderGeometry(1.02, 1.02, 0.03, 72), [0, 0, 0.125], [Math.PI / 2, 0, 0]),
    place(new TorusGeometry(0.86, 0.018, 16, 128), [0, 0, 0.13]),
    place(new TorusGeometry(DOOR_RADIUS - 0.01, 0.028, 16, 128)),
    place(new BoxGeometry(0.28, 0.1, 0.08), [HINGE_X + 0.16, -0.42, 0.02]),
    place(new BoxGeometry(0.28, 0.1, 0.08), [HINGE_X + 0.16, 0.42, 0.02]),
  ]);

  const doorGold = merge([
    place(new TorusGeometry(1.04, 0.012, 14, 128), [0, 0, 0.13]),
    place(new TorusGeometry(0.78, 0.008, 12, 128), [0, 0, 0.13]),
  ]);

  const spokeParts: BufferGeometry[] = [];
  const knobParts: BufferGeometry[] = [];
  for (let index = 0; index < 6; index += 1) {
    const angle = (index * Math.PI) / 3;
    const spoke = new CylinderGeometry(0.018, 0.028, 0.46, 10);
    spoke.translate(0, 0.4, 0);
    spoke.rotateZ(angle);
    spoke.translate(0, 0, 0.2);
    spokeParts.push(spoke);
    const knob = new SphereGeometry(0.055, 16, 16);
    knob.translate(0, 0.66, 0.22);
    knob.rotateZ(angle);
    knobParts.push(knob);
  }

  return {
    frameSteel,
    frameGold,
    hingeSteel: merge(hingeSteelParts),
    hingeGold: merge(hingeGoldParts),
    doorSteel,
    doorGold,
    spokes: merge(spokeParts),
    knobs: merge(knobParts),
  };
}

export function disposeVaultGeometries(geometries: ReturnType<typeof createVaultGeometries>) {
  for (const geometry of Object.values(geometries)) geometry.dispose();
}
