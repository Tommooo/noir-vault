/**
 * The sheet of glass, drawn live. The engraving behind it is stored as smooth hills and cut into lines here,
 * so the lines stay sharp at any zoom. The broken glass is photographed under four lights; mixing the four
 * by where the light stands is what makes the cracks catch it as it moves.
 *
 * Everything is measured on the poster: 1 wide, 1.4 tall, x to the right and y down from its top left corner.
 */
export type View = {
  /** The middle of the screen, and how much of the poster fits from top to bottom of it. */
  x: number;
  y: number;
  tall: number;
  /** Where the light stands, and how bright it is. */
  lx: number;
  ly: number;
  light: number;
  /** The words: left, top, width. */
  wx: number;
  wy: number;
  ww: number;
};
/** One hit: where, how far round it is turned, how big its cracks are, when it landed (seconds), and how much of it shows. */
export type Hit = { x: number; y: number; turn: number; size: number; at: number; show?: number };

export const IMPACT = { x: 0.532, y: 0.352 };
export const MOST_HITS = 6;
/** The words' own shape, height over width, and their place on the poster. */
export const WORDS = { x: 0.06275, y: 1.215, width: 0.8825, shape: 0.151 };
const SHEET = { wide: [-1.05, -0.05, 2.8, 1.5], tall: [-0.35, -0.05, 1.75, 1.5] } as const;
const FOLDER = "/images/print/glass/";

const VERTEX = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

/** The engraving cut into lines once at half size, for when it is seen from far away. */
const CUT = `#version 300 es
precision highp float; uniform sampler2D uSheet; out vec4 o;
void main(){ vec2 s = vec2(textureSize(uSheet, 0)); vec2 p = floor(gl_FragCoord.xy) * 2. + 1.; float a = 0.;
  for (int i = 0; i < 4; i++) a += smoothstep(.36, .64, texture(uSheet, (p + vec2(i & 1, i >> 1) - .5) / s).r);
  o = vec4(a * .25); }`;

const GLASS = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2D uSheet, uFar, uWords, uTilt; uniform sampler2DArray uWide, uNear;
uniform vec2 uRes, uLean; uniform vec3 uCam, uLight, uWordsAt; uniform vec4 uArea; uniform vec4 uHit[${MOST_HITS}]; uniform vec2 uState[${MOST_HITS}]; uniform int uHits; uniform float uFlash;
out vec4 o;
const vec3 PAPER = vec3(.800, .806, .735), INK = vec3(.0012, .0015, .0014), METAL = vec3(.46, .47, .49), ICE = vec3(.88, .97, .95);
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
/* Four looks blended into one, so close-ups have curves where plain sampling has corners. */
float smooth4(vec2 uv){ vec2 s = vec2(textureSize(uSheet, 0)), p = uv * s - .5, f = fract(p); p -= f;
  vec2 f2 = f * f, f3 = f2 * f, a = (1. - f) * (1. - f) * (1. - f), b = 4. - 6. * f2 + 3. * f3, d = f3, c = 6. - a - b - d;
  vec2 g = a + b, h = c + d, u = p + b / g - .5, v = p + 1.5 + d / h; g /= 6.; h /= 6.;
  return (texture(uSheet, vec2(u.x, u.y) / s).r * g.x + texture(uSheet, vec2(v.x, u.y) / s).r * h.x) * g.y + (texture(uSheet, vec2(u.x, v.y) / s).r * g.x + texture(uSheet, vec2(v.x, v.y) / s).r * h.x) * h.y; }
void main(){
  float dot_ = uCam.z / uRes.y;                                             /* one screen dot, in poster widths */
  vec2 p = uCam.xy + (gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, -1.) * uCam.z;
  vec2 g = p + uLean * .020 * min(1., uCam.z);                              /* the glass stands in front of the note, so it slides over it */
  vec2 bend = vec2(0.), lean = vec2(0.); vec3 shine = vec3(0.); float clear = 1., shade = 1., broken = 0.;
  for (int i = 0; i < uHits; i++) {
    vec2 q = g - uHit[i].xy; float size = uHit[i].w, reach = uState[i].x, there = uState[i].y, r = length(q);
    if (r > 1.34 * size || there <= 0.) continue;
    float c = cos(uHit[i].z), s = sin(uHit[i].z); mat2 turn = mat2(c, -s, s, c); vec2 k = turn * q, w = k / size, n = k / mix(size, 1., .72);
    float seen = smoothstep(reach, reach - .10, r / size) * smoothstep(1.34, 1.0, r / size) * there; if (seen <= 0.) continue;
    vec2 to = normalize(turn * (uLight.xy - uHit[i].xy) + 1e-5) * vec2(1., -1.);
    vec4 m = max(vec4(0.), vec4(to.x + to.y, to.y - to.x, -to.x - to.y, to.x - to.y) * .7071); m *= m;
    vec2 a = w / 2.7 + .5; float near = 1. - smoothstep(.115, .165, length(n)); vec4 l = vec4(0.); float t = 1., metal = 0.;
    if (near < 1.) { l = vec4(texture(uWide, vec3(a, 0.)).r, texture(uWide, vec3(a, 1.)).r, texture(uWide, vec3(a, 2.)).r, texture(uWide, vec3(a, 3.)).r); t = texture(uWide, vec3(a, 4.)).r; }
    if (near > 0.) { vec2 b = n / .34 + .5; l = mix(l, vec4(texture(uNear, vec3(b, 0.)).r, texture(uNear, vec3(b, 1.)).r, texture(uNear, vec3(b, 2.)).r, texture(uNear, vec3(b, 3.)).r), near);
      t = mix(t, texture(uNear, vec3(b, 4.)).r, near); metal = texture(uNear, vec3(b, 5.)).r * near; }
    vec2 tilt = ((texture(uTilt, a).rg - .502) * .8) * turn; lean += tilt * seen; bend += tilt * seen * .055;
    /* The back of the bullet is slightly domed, so one side catches the light and the other falls away. */
    float side = dot(n, normalize(turn * (uLight.xy - uHit[i].xy) + 1e-5)), dome = mix(1., .10 + 1.9 * smoothstep(-.026, .040, side) * smoothstep(-.026, .040, side), 1. - smoothstep(.031, .034, length(n)));
    vec4 p4 = pow(l, vec4(2.2)); float lit = dot(p4, m), all4 = dot(p4, vec4(.25)); shine += seen * dome * mix(ICE * (lit * 1.7 + all4 * .9), METAL * (lit * 1.2 + all4 * .06) + vec3(1.0, 1.02, 1.05) * lit * lit * 1.4, metal);
    t = pow(t, 2.2); clear *= mix(1., t, seen); broken = max(broken, seen * (1. - t));
    vec2 back = n + normalize(turn * (uLight.xy - uHit[i].xy) + 1e-5) * .030; shade *= mix(1., pow(textureLod(uNear, vec3(back / .34 + .5, 4.), 4.6).r, 1.6), .8 * seen * (1. - smoothstep(.10, .165, length(back))));
  }
  /* The note, bent by whichever piece of glass is over it. */
  vec2 at = p + bend, uv = (at - uArea.xy) / uArea.zw; float px = dot_ * 1000., soft = clamp(px * .24, .012, .5);
  float hill = smooth4(uv), ink = mix(smoothstep(.5 - soft, .5 + soft, hill), texture(uFar, uv).r, smoothstep(1.15, 1.9, px));
  vec2 e = vec2(.9 / 1000. / uArea.z, 0.), e2 = vec2(0., .9 / 1000. / uArea.w);
  vec2 slope = vec2(texture(uSheet, uv + e).r - texture(uSheet, uv - e).r, texture(uSheet, uv + e2).r - texture(uSheet, uv - e2).r) * (1. - smoothstep(.5, 1.6, px));
  vec2 ends = smoothstep(vec2(0.), vec2(.10), uv) * smoothstep(vec2(0.), vec2(.10), 1. - uv); float sheet = ends.x * smoothstep(0., .032, uv.y) * smoothstep(0., .032, 1. - uv.y);
  vec2 wv = (at - uWordsAt.xy) / vec2(uWordsAt.z, uWordsAt.z * ${WORDS.shape.toFixed(4)});
  float words = 0.; vec2 wdx = dFdx(wv) * vec2(1., .5), wdy = dFdy(wv) * vec2(1., .5);
  if (all(greaterThan(wv, vec2(0.))) && all(lessThan(wv, vec2(1.)))) { float edge = textureGrad(uWords, wv * vec2(1., .5), wdx, wdy).r, face = textureGrad(uWords, wv * vec2(1., .5) + vec2(0., .5), wdx, wdy).r;
    words = face; ink = max(ink, edge) * (1. - face); slope *= 1. - max(edge, face); }
  /* Paper, and ink standing slightly proud of it. */
  float grain = (noise(at * 900.) - .5) * .05 + (noise(at * vec2(130., 210.)) - .5) * .05 + (noise(at * 7.) - .5) * .16; grain *= 1. - .5 * smoothstep(.8, 2.5, px);
  float wave = abs(fract(at.y * 95. + .30 * sin(at.x * 34.) + .22 * sin(at.x * 11. + at.y * 9.)) * 2. - 1.); vec3 paper = PAPER * (1. + grain); paper = mix(paper, vec3(.50, .52, .47), clamp((.20 - wave) * 6. + .5, 0., 1.) * .20);
  vec3 d = vec3(uLight.xy - at, .52); float far = length(d); vec3 n3 = normalize(vec3(slope * -.9, 1.)); d /= far;
  float pool = pow(1. / (1. + dot(uLight.xy - at, uLight.xy - at) / .52), 1.75) * uLight.z, face = max(0., dot(n3, d)) / .9;
  vec3 warm = vec3(1.0, 1.0, .965), col = mix(paper, INK, ink * .996) * face * warm;
  col += ink * pow(max(0., dot(n3, normalize(d + vec3(-uLean * .35, 1.)))), 40.) * min(1., length(slope) * 5.) * vec3(.030, .036, .032);
  col = col * max(pool * shade * 1.9, words * 1.15 * uLight.z * (.7 + .3 * shade)) + mix(paper, INK, ink) * .0022;
  col *= mix(.0, 1., sheet);
  float wide = pow(1. / (1. + dot(uLight.xy - g, uLight.xy - g) / 1.1), 1.3) * uLight.z; col = col * clear + shine * (wide * 1.05 + .012);
  /* A window somewhere behind you, broken up by the leaning pieces. */
  float s1 = g.x * .82 + g.y * .34 - uLean.x * .55 + (lean.x + lean.y * .6) * 2.4, band = exp(-pow((s1 - .02) * 5.5, 2.)) + .55 * exp(-pow((s1 - .98) * 9., 2.));
  col += band * .0075 * vec3(.80, .93, 1.) * (1. - broken) * (.25 + wide);
  col += uFlash * exp(-length(g - uHit[max(uHits - 1, 0)].xy) * 9.) * vec3(1.6, 1.5, 1.35);
  col = col / (1. + max(0., max(col.r, max(col.g, col.b)) - .72) * .62);
  col = pow(clamp(col, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(col, 1.);
}`;

/** Chips of glass thrown off by a hit. */
const CHIP_VERTEX = `#version 300 es
uniform vec2 uRes, uFrom; uniform vec3 uCam; uniform float uAge, uSeed; out float vTurn, vLight;
float h(float n){ return fract(sin(n * 91.345 + uSeed * 47.21) * 47453.545); }
void main(){ float i = float(gl_VertexID), a = h(i) * 6.2832, v = .10 + .85 * pow(h(i + .5), 2.2), t = uAge;
  vec2 p = uFrom + vec2(cos(a), sin(a)) * v * (1. - exp(-t * 3.4)) * .55 + vec2(0., t * t * (.55 + h(i + .2) * .5));
  vec2 c = (p - uCam.xy) / uCam.z * vec2(uRes.y / uRes.x, -1.) * 2.; float near = 1. + h(i + .7) * t * 2.2;
  gl_Position = vec4(c, 0., 1.); gl_PointSize = (1.5 + 9. * pow(h(i + .3), 3.)) * near * uRes.y / 900.; vTurn = h(i + .9) * 6.3 + t * (h(i + .4) - .5) * 26.;
  vLight = (.25 + .75 * pow(abs(sin(vTurn * 1.7 + i)), 6.)) * smoothstep(1.15, .35, t); }`;
const CHIP = `#version 300 es
precision mediump float; in float vTurn, vLight; out vec4 o;
void main(){ vec2 p = gl_PointCoord - .5; float c = cos(vTurn), s = sin(vTurn); p = mat2(c, -s, s, c) * p; float e = max(max(-p.y - .22, p.x * .9 + p.y * .45 - .20), -p.x * 1.3 + p.y * .4 - .22);
  o = vec4(vec3(.86, .96, .94) * vLight * smoothstep(.06, -.04, e), 1.); }`;
const CHIPS = 150;
/** How long a hit keeps the picture moving, in seconds. */
export const SETTLE = 1.3;

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const made = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  const names = new Map<string, WebGLUniformLocation | null>();
  return { made, at: (name: string) => (names.has(name) || names.set(name, gl.getUniformLocation(made, name)), names.get(name)!) };
}

const picture = async (name: string) => {
  const response = await fetch(FOLDER + name);
  if (!response.ok) throw new Error(name);
  return createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
};

/** Everything the glass needs, fetched together. Fails as a whole, and the still picture stays. iPhones before iOS 16 cannot open AVIF, so they pass false. */
export async function loadGlass(tall: boolean, avif: boolean) {
  const lights = ["light0", "light1", "light2", "light3", "through"];
  const grey = (name: string) => (avif ? picture(`${name}.avif`).catch(() => picture(`${name}.webp`)) : picture(`${name}.webp`));
  const [tilt, sheet, words, ...rest] = await Promise.all([
    picture("tilt.webp"),
    ...[tall ? "sheet-tall" : "sheet", "words", ...lights.map((n) => `wide-${n}`), ...[...lights, "metal"].map((n) => `near-${n}`)].map(grey),
  ]);
  return { sheet, words, tilt, wide: rest.slice(0, 5), near: rest.slice(5), area: tall ? SHEET.tall : SHEET.wide };
}

export type Glass = ReturnType<typeof createGlass>;

export function createGlass(canvas: HTMLCanvasElement, art: Awaited<ReturnType<typeof loadGlass>>) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("No WebGL2");
  const [glass, cut, chip] = [program(gl, VERTEX, GLASS), program(gl, VERTEX, CUT), program(gl, CHIP_VERTEX, CHIP)];
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.bindVertexArray(gl.createVertexArray());

  const texture = (unit: number, kind: number, mips: boolean) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const made = gl.createTexture()!;
    gl.bindTexture(kind, made);
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };
  const flat = (unit: number, bitmap: ImageBitmap, format: "R8" | "RGB8", mips = false) => {
    texture(unit, gl.TEXTURE_2D, mips);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl[format], format === "R8" ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, bitmap);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  };
  const stack = (unit: number, bitmaps: ImageBitmap[]) => {
    texture(unit, gl.TEXTURE_2D_ARRAY, true);
    const { width, height } = bitmaps[0];
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(width)) + 1, gl.R8, width, height, bitmaps.length);
    bitmaps.forEach((bitmap, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, width, height, 1, gl.RED, gl.UNSIGNED_BYTE, bitmap));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  };
  flat(0, art.sheet, "R8");
  flat(2, art.words, "R8", true);
  flat(3, art.tilt, "RGB8");
  stack(4, art.wide);
  stack(5, art.near);

  const [fw, fh] = [art.sheet.width >> 1, art.sheet.height >> 1];
  const cutTo = texture(1, gl.TEXTURE_2D, true);
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(fw, fh))) + 1, gl.R8, fw, fh);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cutTo, 0);
  gl.viewport(0, 0, fw, fh);
  gl.useProgram(cut.made);
  gl.uniform1i(cut.at("uSheet"), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(target);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const bitmap of [art.sheet, art.words, art.tilt, ...art.wide, ...art.near]) bitmap.close();

  gl.useProgram(glass.made);
  ["uSheet", "uFar", "uWords", "uTilt", "uWide", "uNear"].forEach((name, unit) => gl.uniform1i(glass.at(name), unit));
  gl.uniform4f(glass.at("uArea"), ...(art.area as unknown as [number, number, number, number]));
  if (gl.getError() || !gl.getProgramParameter(glass.made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(glass.made) ?? "The glass would not draw");
  const spots = new Float32Array(MOST_HITS * 4);
  const states = new Float32Array(MOST_HITS * 2);

  return {
    resize(width: number, height: number) {
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
    },
    /** `lean` is how far the visitor has moved to one side, -1 to 1 each way. `now` is in seconds, on the same clock as the hits. */
    draw(view: View, lean: { x: number; y: number }, hits: readonly Hit[], now: number) {
      const last = hits.at(-1);
      const age = last ? now - last.at : 99;
      // A knock to the camera: over in a third of a second.
      const knock = age < 0.6 ? Math.exp(-age * 11) * 0.011 * view.tall : 0;
      const cam = [view.x + knock * Math.sin(age * 71), view.y + knock * Math.cos(age * 57), view.tall * (1 - knock * 1.6)] as const;
      hits.forEach((hit, i) => {
        spots.set([hit.x, hit.y, hit.turn, hit.size], i * 4);
        const since = now - hit.at;
        states.set([0.12 + 1.5 * (1 - Math.exp(-since * 13)), since < 0 ? 0 : (hit.show ?? 1)], i * 2);
      });
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(glass.made);
      gl.uniform2f(glass.at("uRes"), canvas.width, canvas.height);
      gl.uniform3f(glass.at("uCam"), ...cam);
      gl.uniform2f(glass.at("uLean"), lean.x, lean.y);
      gl.uniform3f(glass.at("uLight"), view.lx, view.ly, view.light);
      gl.uniform3f(glass.at("uWordsAt"), view.wx, view.wy, view.ww);
      gl.uniform4fv(glass.at("uHit"), spots);
      gl.uniform2fv(glass.at("uState"), states);
      gl.uniform1i(glass.at("uHits"), hits.length);
      gl.uniform1f(glass.at("uFlash"), age < 0.5 ? Math.exp(-age * 20) * 0.9 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!last || age < 0 || age > 1.15) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(chip.made);
      gl.uniform2f(chip.at("uRes"), canvas.width, canvas.height);
      gl.uniform2f(chip.at("uFrom"), last.x, last.y);
      gl.uniform3f(chip.at("uCam"), ...cam);
      gl.uniform1f(chip.at("uAge"), age);
      gl.uniform1f(chip.at("uSeed"), last.turn + 1);
      gl.drawArrays(gl.POINTS, 0, CHIPS);
    },
    drop: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
