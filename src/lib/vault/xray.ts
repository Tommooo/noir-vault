import type { Mesh } from "./mesh";

/**
 * Draws solids the way an X-ray sees them. Pass one adds up how much of each
 * material a ray crosses (back faces add their distance, front faces take it
 * away). Pass two turns those three numbers into light.
 */
export type View = {
  yaw: number; pitch: number;
  /** The spot it looks at and turns round, and how far off the camera stands. */
  x: number; y: number; z: number; far: number;
  /** Enlarges the picture without moving the camera, then slides it across the screen (-1 to 1). */
  zoom: number; right: number; up: number;
  /** 0 locked, 1 bolts drawn back. */
  open: number;
  /** Door angle on its hinges, in radians. */
  swing: number;
  /** 0 glowing film on black, 1 airport screen on white. */
  paper: number;
  gain: number;
  /** Seconds, for the clocks. */
  time: number;
};
export const REST: View = { yaw: 0, pitch: 0, far: 90, x: 0, y: 0, z: 0, zoom: 1, right: 0, up: 0, open: 0, swing: 0, paper: 0, gain: 1, time: 0 };

const HINGE = [-25.6, 0.6];

const SOLID_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 m;
uniform mat4 uView, uLens; uniform vec4 uPose; uniform vec2 uSwing; uniform float uFar;
out float vT; flat out vec3 vD;
void main(){
  vec3 q = vec3(p.x*uPose.x - p.y*uPose.y + uPose.z, p.x*uPose.y + p.y*uPose.x + uPose.w, p.z);
  vec2 h = vec2(q.x - ${HINGE[0].toFixed(1)}, q.z - ${HINGE[1].toFixed(1)});
  q.x = h.x*uSwing.x + h.y*uSwing.y + ${HINGE[0].toFixed(1)}; q.z = -h.x*uSwing.y + h.y*uSwing.x + ${HINGE[1].toFixed(1)};
  vec4 e = uView*vec4(q,1.); vT = length(e.xyz) - uFar; vD = vec3(m.x==0.,m.x==1.,m.x==2.)*m.y;
  gl_Position = uLens*e;
}`;
const SOLID_FS = `#version 300 es
precision highp float; in float vT; flat in vec3 vD; out vec4 o;
void main(){ o = vec4(vD*(gl_FrontFacing ? -vT : vT), 1.); }`;

const LIGHT_VS = `#version 300 es
void main(){ gl_Position = vec4(vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.-1., 0., 1.); }`;
const LIGHT_FS = `#version 300 es
precision highp float; uniform highp sampler2D uSum; uniform vec2 uSize, uFrom; uniform float uPaper, uGain, uGrain, uDetail; out vec4 o;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 at(ivec2 p){ return max(texelFetch(uSum, p, 0).rgb, 0.); }
vec3 soft(vec2 uv, float l){ vec2 r = exp2(l)*.5/uSize; l += uDetail;
  return max((textureLod(uSum,uv+r*vec2(1,.4),l)+textureLod(uSum,uv+r*vec2(-.4,1),l)+textureLod(uSum,uv+r*vec2(-1,-.4),l)+textureLod(uSum,uv+r*vec2(.4,-1),l)).rgb*.25, 0.); }
void main(){
  vec2 px = 1./uSize, uv = gl_FragCoord.xy*px;
  vec3 d = at(ivec2(gl_FragCoord.xy));
  // Scanners sharpen their own picture at several sizes at once, which is what lifts every edge.
  vec3 fine = soft(uv, 1.), mid = soft(uv, 3.), wide = soft(uv, 5.);
  vec3 lift = (d-fine)*.7 + (d-mid)*.55 + (d-wide)*.22;
  vec3 e = max(d + lift, d*.35)*uGain;
  // Light left after paper, steel and alloy have each taken their own colours out of it.
  vec3 left = exp(-(e.r*vec3(.05,.30,1.05) + e.g*vec3(.92,.42,.13) + e.b*vec3(.50,.13,.34)));
  vec3 lit = e.r*vec3(1.25,.36,.035) + e.g*vec3(.17,.46,1.25) + e.b*vec3(.04,.50,.50);
  vec3 halo = wide.r*vec3(1.,.3,.03) + wide.g*vec3(.1,.34,1.) + wide.b*vec3(.03,.4,.42);
  vec3 film = pow(1.-exp(-lit*1.05), vec3(1.18)) + (1.-exp(-halo*.35))*.10*uGain;
  vec3 c = mix(film, left*vec3(.985,.985,.97), uPaper);
  float g = hash(gl_FragCoord.xy + uFrom)-.5; c += g*uGrain;
  o = vec4(c, 1.);
}`;

export function createXray(canvas: HTMLCanvasElement, mesh: Mesh, fine = false) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: fine, powerPreference: "high-performance" });
  if (!gl) return null;
  // Half floats can be added up on every phone that has WebGL2; full floats only where the maker allows it.
  const half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  if (!half) return null;
  const full = fine && gl.getExtension("EXT_float_blend") && gl.getExtension("OES_texture_float_linear");

  const program = (vs: string, fs: string) => {
    const pr = gl.createProgram()!;
    for (const [kind, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(kind)!;
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || gl.getAttachedShaders(pr)!.map((s) => gl.getShaderInfoLog(s)).join("\n"));
    const names = Array.from({ length: gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) }, (_, i) => gl.getActiveUniform(pr, i)!.name);
    return { pr, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(pr, n)])) };
  };
  const solid = program(SOLID_VS, SOLID_FS);
  const light = program(LIGHT_VS, LIGHT_FS);

  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  const blank = gl.createVertexArray();

  const sum = gl.createTexture()!, flat = gl.createFramebuffer()!, many = gl.createFramebuffer()!, buf = gl.createRenderbuffer()!;
  let [w, h] = [0, 0];
  const kind = full ? gl.RGBA32F : gl.RGBA16F;
  const samples = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES) as Int32Array)?.[0] ?? 0);
  const resize = (nw: number, nh: number) => {
    if (nw === w && nh === h) return;
    canvas.width = w = nw; canvas.height = h = nh;
    gl.bindTexture(gl.TEXTURE_2D, sum);
    gl.texImage2D(gl.TEXTURE_2D, 0, kind, w, h, 0, gl.RGBA, full ? gl.FLOAT : gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, buf);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, many);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buf);
  };

  /** `tile` draws one piece of a bigger picture: [left, bottom, whole width, whole height] in pixels. */
  const draw = (s: View, tile: [number, number, number, number] = [0, 0, w, h]) => {
    const [tx, ty, W, H] = tile;
    const tall = Math.tan((13.2 * Math.PI) / 180) / s.zoom;
    const aspect = W / H;
    // The whole door always fits: narrow screens are measured across, wide ones down.
    const [hx, hy] = aspect < 1 ? [tall, tall / aspect] : [tall * aspect, tall];
    const [x0, y0] = [-hx * (1 + s.right), -hy * (1 + s.up)];
    const [l, r, b, t] = [x0 + (2 * hx * tx) / W, x0 + (2 * hx * (tx + w)) / W, y0 + (2 * hy * ty) / H, y0 + (2 * hy * (ty + h)) / H];
    const [n, f] = [0.2, 400];
    const lens = [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0];
    const [cy, sy, cx, sx] = [Math.cos(s.yaw), Math.sin(s.yaw), Math.cos(s.pitch), Math.sin(s.pitch)];
    const m = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
    const put = (k: number) => -(m[k] * s.x + m[k + 3] * s.y + m[k + 6] * s.z);
    const view = [m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, put(0), put(1), put(2) - s.far, 1];

    gl.bindFramebuffer(gl.FRAMEBUFFER, many);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(solid.pr); gl.bindVertexArray(vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniformMatrix4fv(solid.u.uView, false, view); gl.uniformMatrix4fv(solid.u.uLens, false, lens); 
    // Measuring from the door keeps the sums small and exact. Once the camera is among the parts it has to measure from itself.
    gl.uniform1f(solid.u.uFar, Math.max(0, s.far - 40));
    for (const { from, count, door, pose } of mesh.parts) {
      const a = (pose.turn ? pose.turn[0] + pose.turn[1] * s.open : 0) + (pose.tick ?? 0) * s.time * Math.PI * 2;
      const c = pose.orbit ? pose.orbit[1] + pose.orbit[2] * s.open : 0;
      const at = (k: 0 | 1) => (pose.at?.[k] ?? 0) + (pose.move?.[k] ?? 0) * s.open + (pose.orbit ? pose.orbit[0] * (k ? Math.sin(c) : Math.cos(c)) : 0);
      gl.uniform4f(solid.u.uPose, Math.cos(a), Math.sin(a), at(0), at(1));
      const q = door ? s.swing : 0;
      gl.uniform2f(solid.u.uSwing, Math.cos(q), Math.sin(q));
      gl.drawArrays(gl.TRIANGLES, from, count);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(light.pr); gl.bindVertexArray(blank);
    gl.bindTexture(gl.TEXTURE_2D, sum); gl.generateMipmap(gl.TEXTURE_2D);
    // Edges keep the same thickness on the picture whatever size it is drawn at.
    gl.uniform1f(light.u.uDetail, Math.max(0, Math.log2(Math.max(W, H) / 1400))); gl.uniform2f(light.u.uSize, w, h);
    gl.uniform1f(light.u.uPaper, s.paper); gl.uniform1f(light.u.uGain, s.gain); gl.uniform1f(light.u.uGrain, 0.022);
    gl.uniform2f(light.u.uFrom, tx, ty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drop = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  return { draw, resize, drop, samples, full: !!full, triangles: mesh.data.length / 15 };
}

export type Xray = NonNullable<ReturnType<typeof createXray>>;
