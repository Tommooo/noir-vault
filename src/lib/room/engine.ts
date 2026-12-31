/**
 * The framed print on its wall, drawn live so the camera can move round it. The light was worked out once, by a
 * ray tracer, and is stored in the pictures; only what changes as you move is worked out here: the shine on the
 * black wood, and the window reflected in the clear front.
 *
 * Metres. The wall is z = 0, the middle of the print is x = y = 0, and z comes out into the room.
 * The room is described in ../artwork/franklin/scene.py. The numbers here have to match it.
 */
export type Camera = {
  /** What it looks at, where it stands round that point (radians), and how far off. */
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  pitch: number;
  dist: number;
  /** How long the lens is, in screen heights, and where on the screen the point lands: 0 is the middle, 1 the right or top edge. */
  lens: number;
  sx: number;
  sy: number;
  /** How quickly things out of focus go soft. */
  blur: number;
};

/** The large print. The frame's face, its depth, and how far back the paper sits. */
export const PRINT = { width: 0.5, height: 0.7, face: 0.02, deep: 0.03, paper: 0.022 } as const;
/** The middle of the shot, on the print, in metres. */
export const BULLET = { x: 0.0225, y: 0.1775 } as const;
const FOLDER = "/images/franklin/room/";
/** Where each wall picture sits: middle, then size. */
const WALLS = { wide: [0.2, 0, 4.4, 2.75], tall: [0, 0, 2, 2.7995] } as const;

const VERTEX = `#version 300 es
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aOut; layout(location=2) in vec3 aMore;
uniform mat4 uSee; out vec3 vAt; out vec3 vOut; out vec3 vMore;
void main(){ vAt = aAt; vOut = aOut; vMore = aMore; gl_Position = uSee * vec4(aAt, 1.); }`;

const LOOK = `#version 300 es
precision highp float;
in vec3 vAt; in vec3 vOut; in vec3 vMore; out vec4 o;
uniform sampler2D uWall, uPrint, uNear, uLight, uRoom;
uniform vec4 uPart; uniform vec3 uEye; uniform vec2 uSize; uniform float uFocus, uBlur, uSeed;
const vec3 SUN = normalize(vec3(-3.02, .66, 1.98));
const vec4 PANE = vec4(-.87, 1.45, 1.15, 2.30);
float lin(float v){ return pow(v, 2.2); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
/** How much of a point on the window wall is open sky. Its edges are as soft as asked. */
float pane(vec2 p, float soft){ float s = max(soft, .001);
  vec4 e = smoothstep(vec4(-s), vec4(s), vec4(p.x - PANE.x - .022, PANE.y - .022 - p.x, p.y - PANE.z - .022, PANE.w - .022 - p.y));
  float bar = clamp(.045 / s, 0., 1.) * (1. - smoothstep(0., s, abs(p.x - .29) - .0225));
  return e.x * e.y * e.z * e.w * (1. - bar); }
/** The light arriving along a line. Rough things see it blurred. */
float room(vec3 p, vec3 d, float rough, float crisp){
  if (d.z < -.001) { vec2 h = p.xy - d.xy * p.z / d.z; return lin(textureLod(uWall, vec2(h.x - uPart.x, uPart.y - h.y) / uPart.zw + .5, 3. + rough * 6.).r) * .1; }
  vec3 far = (sign(d) * vec3(3., 1.5, 5.2) - p) / d; if (d.z <= .001) far.z = 1e5;
  float t = min(far.x, min(far.y, far.z)); vec3 h = p + d * t, v = normalize(h - vec3(0, 0, .06));
  float dim = lin(textureLod(uRoom, vec2(.5 + atan(-v.x, v.z) / 6.2831853, .5 - asin(clamp(v.y, -1., 1.)) / 3.1415927), rough * 9.).r) * .6;
  float left = d.x < 0. ? (-3. - p.x) / d.x : 1e5; vec3 w = p + d * left; float soft = max(rough * left * .9, crisp);
  // The sky is brighter higher up, so the window fades towards its sill.
  return dim + (d.x < 0. ? pane(w.yz, soft) * mix(.08, .95, smoothstep(PANE.x, PANE.y, w.y)) : 0.); }
float schlick(float c, float f0){ return f0 + (1. - f0) * pow(1. - clamp(c, 0., 1.), 5.); }
/** A picture going out of focus: a few soft looks round the point. */
float soft(sampler2D t, vec2 uv, float px){
  if (px < 1.2) return texture(t, uv, -.2).r;
  vec2 a = dFdx(uv) * px, b = dFdy(uv) * px; float l = log2(px) - .1, turn = hash(gl_FragCoord.xy) * 6.28; vec2 c = vec2(cos(turn), sin(turn)) * .62, e = vec2(-c.y, c.x);
  return (texture(t, uv, l).r * 2. + texture(t, uv + a * c.x + b * c.y, l).r + texture(t, uv - a * c.x - b * c.y, l).r + texture(t, uv + a * e.x + b * e.y, l).r + texture(t, uv - a * e.x - b * e.y, l).r) / 6.; }
/** Film: long shadows, a firm shoulder. */
float film(float x){ float v = clamp((log2(max(x, 1e-6)) + 12.47393) / 16.5, 0., 1.), v2 = v * v, v4 = v2 * v2;
  float y = 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + .4298 * v2 + .1191 * v - .00232; return clamp(pow(max(y, 0.), 1.32) * 1.04, 0., 1.); }
void main(){
  vec3 n = normalize(vOut), eye = uEye - vAt; float away = length(eye); vec3 v = eye / away; float c = 0.;
  float px = abs(1. / away - 1. / uFocus) * uBlur * uSize.y;
  if (vMore.z < .5) c = lin(texture(uWall, vec2(vAt.x - uPart.x, uPart.y - vAt.y) / uPart.zw + .5, log2(max(px, 1.))).r) * .06;
  else if (vMore.z < 1.5) {
    // Black wood: fine grain along each bar, a soft shine, and the sun if it reaches.
    float fade = clamp(1.6 - fwidth(vMore.y) * 1700., 0., 1.); vec2 g = vMore.xy * vec2(46., 2300.);
    float grain = (noise(g) - .5) * fade; vec3 along = abs(n.x) > abs(n.y) ? vec3(0, 1, 0) : vec3(1, 0, 0); vec3 m = normalize(n + cross(n, abs(along.y) > .5 ? vec3(0, 1, 0) : vec3(1, 0, 0)) * grain * .1);
    vec3 r = reflect(-v, m); r.z = n.z > .5 ? abs(r.z) : r.z; float rough = .40 + grain * .1, f = schlick(dot(m, v), .04) * .42;
    vec3 up = vAt + SUN * ((-3. - vAt.x) / SUN.x); float lit = pane(up.yz, .05) * max(dot(m, SUN), 0.);
    vec3 h = normalize(SUN + v); float a2 = .026, nh = max(dot(m, h), 0.), q = nh * nh * (a2 - 1.) + 1.; float shine = a2 / (3.1416 * q * q) * .25 / max(.12, max(dot(m, v), max(dot(m, SUN), .0)));
    c = .0065 * lit * 5.2 / 3.1416 + lit * 5.2 * shine * schlick(dot(h, v), .04) + room(vAt + n * .002, r, rough * .42, 0.) * f;
  } else {
    vec2 at = vMore.xy; float ink = lin(soft(uPrint, at, px)); vec2 k = (at * vec2(1., 1.4) - vec2(.545, .345)) / .4 + .5; vec2 e = smoothstep(vec2(0.), vec2(.08), k) * smoothstep(vec2(0.), vec2(.08), 1. - k);
    if (e.x * e.y > 0.) ink = mix(ink, lin(soft(uNear, k, px)), e.x * e.y);
    vec3 r = reflect(-v, n); float f = schlick(dot(n, v), .04); f = 2. * f / (1. + f);
    vec2 hit = (vAt + r * ((-3. - vAt.x) / min(r.x, -.001))).yz;
    c = ink * lin(texture(uLight, at).r) * 1.4 / .8 * (1. - f) + room(vAt, r, 0., max(max(fwidth(hit.x), fwidth(hit.y)) * .8, .05)) * f; }
  float y = film(c * 3.25); y += (hash(gl_FragCoord.xy + uSeed) - .5) * (.012 + .022 * y * (1. - y));
  o = vec4(mix(vec3(.985, .99, 1.), vec3(1., .985, .95), clamp(y * 1.3, 0., 1.)) * y, 1.); }`;

export type Art = { wall: ImageBitmap; print: ImageBitmap; near: ImageBitmap; light: ImageBitmap; room: ImageBitmap; tall: boolean };
export type Room = { draw: (camera: Camera, focus: number) => void; resize: (w: number, h: number) => void; drop: () => void };

const picture = async (name: string) => {
  const answer = await fetch(FOLDER + name);
  if (!answer.ok) throw new Error(name);
  return createImageBitmap(await answer.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
};

/** `avif` is false on phones that cannot open it. */
export async function loadArt(tall: boolean, avif: boolean): Promise<Art> {
  const [wall, print, near, light, room] = await Promise.all(
    [`wall-${tall ? "tall" : "wide"}`, "print", "near", "light", "room"].map((name) => (avif ? picture(`${name}.avif`).catch(() => picture(`${name}.webp`)) : picture(`${name}.webp`))),
  );
  return { wall, print, near, light, room, tall };
}

/** The wall, four mitred bars, and the paper: place, which way it faces, and place on the thing itself plus what it is. */
function shapes() {
  const out: number[] = [];
  const point = (at: number[], face: number[], more: number[]) => out.push(...at, ...face, ...more);
  const quad = (p: number[][], faces: number[][], more: number[][]) => [0, 1, 2, 0, 2, 3].forEach((i) => point(p[i], faces[i], more[i]));
  quad([[-7, -4, 0], [7, -4, 0], [7, 4, 0], [-7, 4, 0]], Array(4).fill([0, 0, 1]), Array(4).fill([0, 0, 0]));
  const [w, h] = [PRINT.width / 2 + PRINT.face, PRINT.height / 2 + PRINT.face];
  const [edge, deep, face] = [0.0011, PRINT.deep, PRINT.face];
  // Across a bar, from the wall, round the front, to where the clear front sits: distance in from the outside, and height off the wall.
  const across = [[0, 0], [0, deep - edge], [edge, deep], [face - edge, deep], [face, deep - edge], [face, PRINT.paper - 0.002]];
  for (let side = 0; side < 4; side++) {
    const level = side % 2 === 0;
    const sign = side < 2 ? 1 : -1;
    const place = (i: number, end: number) => {
      const [inwards, off] = across[i];
      return level ? [end * (w - inwards), sign * (h - inwards), off] : [sign * (w - inwards), end * (h - inwards), off];
    };
    const facing = (i: number) => {
      const [dx, dz] = [across[i + 1][0] - across[i][0], across[i + 1][1] - across[i][1]];
      const long = Math.hypot(dx, dz);
      const [flat, front] = [(sign * dz) / long, dx / long];
      return level ? [0, flat, front] : [flat, 0, front];
    };
    let run = 0;
    for (let i = 0; i + 1 < across.length; i++) {
      const long = Math.hypot(across[i + 1][0] - across[i][0], across[i + 1][1] - across[i][1]);
      // The rounded edges borrow their neighbours' facing, so the light rolls over them.
      const [a, b] = i === 1 || i === 3 ? [facing(i - 1), facing(i + 1)] : [facing(i), facing(i)];
      const corners = [place(i, -1), place(i, 1), place(i + 1, 1), place(i + 1, -1)];
      quad(corners, [a, a, b, b], corners.map((at, k) => [at[level ? 0 : 1] + side * 3.1, k < 2 ? run : run + long, 1]));
      run += long;
    }
  }
  const [pw, ph, z] = [PRINT.width / 2, PRINT.height / 2, PRINT.paper];
  quad([[-pw, -ph, z], [pw, -ph, z], [pw, ph, z], [-pw, ph, z]], Array(4).fill([0, 0, 1]), [[0, 1, 2], [1, 1, 2], [1, 0, 2], [0, 0, 2]]);
  return new Float32Array(out);
}

export function eyeOf(camera: Camera) {
  const flat = Math.cos(camera.pitch) * camera.dist;
  return [camera.tx + Math.sin(camera.yaw) * flat, camera.ty + Math.sin(camera.pitch) * camera.dist, camera.tz + Math.cos(camera.yaw) * flat];
}

/** Turns places in the room into places on the screen. */
export function sight(camera: Camera, shape: number) {
  const { yaw, pitch, lens, sx, sy } = camera;
  const eye = eyeOf(camera);
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const from = (axis: number[]) => -(axis[0] * eye[0] + axis[1] * eye[1] + axis[2] * eye[2]);
  const [near, far] = [0.03, 14];
  const [fx, fy, a, b] = [(2 * lens) / shape, 2 * lens, (near + far) / (near - far), (2 * near * far) / (near - far)];
  const row = (axis: number[], scale: number, shift: number) => [0, 1, 2].map((i) => axis[i] * scale - back[i] * shift).concat(from(axis) * scale - from(back) * shift);
  const [x, y] = [row(right, fx, sx), row(up, fy, sy)];
  const z = [0, 1, 2].map((i) => back[i] * a).concat(from(back) * a + b);
  const w = [0, 1, 2].map((i) => -back[i]).concat(-from(back));
  return new Float32Array([0, 1, 2, 3].flatMap((i) => [x[i], y[i], z[i], w[i]]));
}

export async function createRoom(canvas: HTMLCanvasElement, art: Art): Promise<Room> {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("No WebGL");
  const build = (kind: number, text: string) => {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  const parts = [build(gl.VERTEX_SHADER, VERTEX), build(gl.FRAGMENT_SHADER, LOOK)];
  parts.forEach((part) => gl.attachShader(program, part));
  gl.linkProgram(program);
  // Asking about it too early would freeze the page until it is ready, so wait to be told.
  const watch = gl.getExtension("KHR_parallel_shader_compile");
  while (watch && !gl.isContextLost() && !gl.getProgramParameter(program, watch.COMPLETION_STATUS_KHR)) await new Promise((next) => setTimeout(next, 16));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(parts.map((part) => gl.getShaderInfoLog(part)).join("\n") || "link");
  gl.useProgram(program);
  const data = shapes();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [0, 1, 2].forEach((i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
  });
  const crisp = gl.getExtension("EXT_texture_filter_anisotropic");
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  (["wall", "print", "near", "light", "room"] as const).forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, art[name]);
    art[name].close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, name === "room" ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (crisp && i < 3) gl.texParameterf(gl.TEXTURE_2D, crisp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.uniform1i(gl.getUniformLocation(program, ["uWall", "uPrint", "uNear", "uLight", "uRoom"][i]), i);
  });
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [see, eye, size, focus, blur, seed] = ["uSee", "uEye", "uSize", "uFocus", "uBlur", "uSeed"].map(at);
  gl.uniform4fv(at("uPart"), WALLS[art.tall ? "tall" : "wide"]);
  gl.enable(gl.DEPTH_TEST);
  return {
    resize(w, h) {
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    },
    draw(camera, focusAt) {
      const [w, h] = [canvas.width, canvas.height];
      gl.uniformMatrix4fv(see, false, sight(camera, w / h));
      gl.uniform3fv(eye, eyeOf(camera));
      gl.uniform2f(size, w, h);
      gl.uniform1f(focus, focusAt);
      gl.uniform1f(blur, camera.blur * camera.lens);
      gl.uniform1f(seed, Math.random() * 100);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    },
    drop: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
