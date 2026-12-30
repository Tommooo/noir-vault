import { buildMesh } from "./mesh";

// Working out a quarter of a million triangles takes a moment, so it happens off the page.
const mesh = buildMesh();
postMessage(mesh, { transfer: [mesh.data.buffer] });
