import { cameraAt, cropFor, REELS, STOPS, type Camera, type Cut } from "@/lib/flight";

/**
 * Plays the flight. Every filmed picture comes with a small map of how far away things are, so the graphics chip can redraw
 * the two nearest pictures from exactly where the camera is now and melt them together. The motion never steps, whatever the scroll does.
 */
const VERTEX = `#version 300 es
precision highp float;
in vec2 cell;
uniform highp sampler2D depths;
uniform ivec2 tile;
uniform vec2 cells, span;
uniform vec3 aP, aR, aU, aF, aLens, bP, bR, bU, bF, bLens;
uniform float shape;
uniform vec4 crop;
out vec2 uv;
void main() {
  uv = (cell + .5) / cells;
  float z = 1. / mix(span.x, span.y, texelFetch(depths, tile + ivec2(cell), 0).r);
  uv += (step(cells - 1.5, cell) - step(cell, vec2(.5))) * .08;
  vec2 k = vec2(uv.x - .5 + aLens.y, (.5 - uv.y) / shape + aLens.z) * 2. * aLens.x * z;
  vec3 at = aP + aR * k.x + aU * k.y + aF * z - bP;
  float w = dot(at, bF);
  vec2 q = vec2(dot(at, bR), dot(at, bU)) / (2. * bLens.x);
  vec2 c = (vec2(q.x + (.5 - bLens.y) * w, .5 * w - (q.y - bLens.z * w) * shape) - crop.xy * w) / crop.zw;
  gl_Position = vec4(c.x * 2. - w, w - c.y * 2., w - .1, w);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D ink;
uniform float amount;
uniform vec2 pitch;
out vec4 colour;
void main() {
  colour = vec4(texture(ink, uv).rgb, amount);
  if (amount < 1.) {
    // Whatever this picture could not see is left to the one underneath.
    vec2 inside = smoothstep(vec2(-.002), vec2(.034), min(uv, 1. - uv));
    float stretch = min(length(dFdx(uv) / pitch), length(dFdy(uv) / pitch));
    colour.a *= inside.x * inside.y * smoothstep(.12, .45, stretch);
  }
}`;

type Shot = { camera: Camera; index: number };
type Held = WebGLTexture | ImageBitmap;
type Picture = { url: string; blob?: Blob; bitmap?: ImageBitmap; held?: Held; state: "idle" | "fetching" | "here" | "opening" | "failed" };

export type Film = {
  /** Draws the view from here. False until there is a picture to draw. */
  draw: (s: number, lean?: readonly [number, number], calm?: boolean) => boolean;
  /**
   * Starts fetching: every eighth picture to begin with, and the rest once `flying`, a little ahead of the visitor.
   * `spare` is for visitors saving data: a quarter of the pictures, and no extra-sharp ones.
   */
  load: (spare: boolean, flying: boolean) => void;
  resize: (width: number, height: number, dpr: number) => void;
  close: () => void;
};

/** Asks twice, because phones lose their signal for a moment all the time. */
async function get(url: string, priority: RequestPriority = "low", again = true): Promise<Blob> {
  try {
    const response = await fetch(url, { priority });
    if (!response.ok) throw new Error(String(response.status));
    return await response.blob();
  } catch (error) {
    if (!again) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return get(url, priority, false);
  }
}

export function openFilm(canvas: HTMLCanvasElement, cut: Cut, onNews: () => void): Film | null {
  const reel = REELS[cut];
  const count = reel.at.length - STOPS.length;
  const [cw, ch] = reel.cell;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  const pen = gl ? null : canvas.getContext("2d", { alpha: false });
  if (!gl && !pen) return null;

  const shots: Shot[] = reel.at.map((s, index) => {
    const camera = cameraAt(cut, s);
    return { camera: { ...camera, half: camera.half * reel.over, sx: camera.sx / reel.over, sy: camera.sy / reel.over }, index };
  });
  const name = (i: number) => (i < count ? String(i).padStart(3, "0") : `stop-${i - count}`);
  const pictures: Picture[] = reel.at.map((_, i) => ({ url: `/images/real/${cut}/${name(i)}.webp`, state: "idle" }));
  let [here, loading, opening, closed, started, away, thrifty] = [0, 0, 0, false, false, false, false];
  let shape = 1;
  let depthBlob: Blob | undefined;
  let program: WebGLProgram | null = null;
  let depths: WebGLTexture | null = null;
  let where: Record<string, WebGLUniformLocation | null> = {};
  let corners = 0;

  function setUp() {
    if (!gl) return;
    program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    where = Object.fromEntries(
      ["depths", "tile", "cells", "span", "aP", "aR", "aU", "aF", "aLens", "bP", "bR", "bU", "bF", "bLens", "shape", "crop", "ink", "amount", "pitch"].map((key) => [key, gl.getUniformLocation(program!, key)]),
    );
    const grid = new Float32Array(cw * ch * 2);
    const faces = new Uint16Array((cw - 1) * (ch - 1) * 6);
    for (let i = 0; i < cw * ch; i++) grid.set([i % cw, Math.floor(i / cw)], i * 2);
    for (let y = 0, n = 0; y < ch - 1; y++) for (let x = 0; x < cw - 1; x++, n += 6) faces.set([0, 1, cw, cw, 1, cw + 1].map((step) => y * cw + x + step), n);
    corners = faces.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    const cell = gl.getAttribLocation(program, "cell");
    gl.enableVertexAttribArray(cell);
    gl.vertexAttribPointer(cell, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(where.depths, 0);
    gl.uniform1i(where.ink, 1);
    gl.uniform2f(where.cells, cw, ch);
    gl.uniform1f(where.shape, reel.aspect);
  }

  /** Hands a picture to the graphics chip. The extra-sharp ones get smaller copies too, so they never shimmer. */
  function upload(bitmap: ImageBitmap, sharp: boolean, plain = false) {
    if (!gl) return bitmap;
    const texture = gl.createTexture();
    gl.activeTexture(plain ? gl.TEXTURE0 : gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    if (sharp) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, plain ? gl.NEAREST : sharp ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, plain ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    bitmap.close();
    return texture;
  }

  const open = (blob: Blob) => createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });

  async function openDepths() {
    if (!depthBlob || !gl) return;
    const bitmap = await open(depthBlob);
    if (closed) return bitmap.close();
    depths = upload(bitmap, false, true) as WebGLTexture;
    onNews();
  }

  function drop(picture: Picture) {
    picture.bitmap?.close();
    if (picture.held) {
      if (gl) gl.deleteTexture(picture.held as WebGLTexture);
      else (picture.held as ImageBitmap).close();
    }
    picture.bitmap = picture.held = undefined;
    if (picture.state !== "opening") picture.state = "here";
  }

  /** A few pictures stay ready all along the flight, so a sudden flick always has something to show. */
  const keeps = (i: number) => (i < count ? Math.abs(i - here) <= 3 || i % 8 === 0 : Math.abs(reel.at[i] - reel.at[here]) < 0.9);

  function tend() {
    if (closed || !started) return;
    for (const [i, picture] of pictures.entries()) if ((picture.held || picture.bitmap) && !keeps(i)) drop(picture);
    const near = pictures.map((_, i) => i).sort((a, b) => Math.abs(reel.at[a] - reel.at[here]) - Math.abs(reel.at[b] - reel.at[here]));
    for (const i of near) {
      if (opening >= 3) break;
      const picture = pictures[i];
      if (picture.state !== "here" || picture.held || picture.bitmap || !keeps(i)) continue;
      opening++;
      picture.state = "opening";
      void open(picture.blob!)
        .then((bitmap) => {
          picture.state = "here";
          if (closed || !keeps(i)) bitmap.close();
          else {
            picture.bitmap = bitmap;
            onNews();
          }
        })
        .catch(() => (picture.state = "failed"))
        .finally(() => {
          opening--;
          tend();
        });
    }
    // Every eighth picture first, then the gaps between them, nearest to the visitor before the rest.
    const rank = (i: number) => (i >= count ? (Math.abs(reel.at[i] - reel.at[here]) < 0.8 ? 1 : 3) : [8, 4, 2, 1].findIndex((step) => i % step === 0));
    const wanted = (i: number) => (i < count && i % (away ? 4 : 8) === 0) || (away && !thrifty && Math.abs(reel.at[i] - reel.at[here]) < 1.7);
    const queue = near.filter((i) => pictures[i].state === "idle" && wanted(i)).sort((a, b) => rank(a) - rank(b));
    // Two at a time until the distances are in, so they aren't stuck in the same queue.
    while (loading < (gl && !depthBlob ? 2 : 6) && queue.length) {
      const picture = pictures[queue.shift()!];
      loading++;
      picture.state = "fetching";
      void get(picture.url)
        .then((blob) => {
          picture.blob = blob;
          picture.state = "here";
        })
        .catch(() => (picture.state = "failed"))
        .finally(() => {
          loading--;
          tend();
        });
    }
  }

  function paint({ camera, index }: Shot, held: Held, view: Camera, crop: ReturnType<typeof cropFor>, amount: number) {
    if (!gl) return;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, held as WebGLTexture);
    gl.uniform2i(where.tile, (index % reel.cols) * cw, Math.floor(index / reel.cols) * ch);
    gl.uniform2f(where.span, ...reel.far[index]);
    for (const [side, from] of [["a", camera], ["b", view]] as const) {
      gl.uniform3f(where[`${side}P`], ...from.p);
      gl.uniform3f(where[`${side}R`], ...from.r);
      gl.uniform3f(where[`${side}U`], ...from.u);
      gl.uniform3f(where[`${side}F`], ...from.f);
      gl.uniform3f(where[`${side}Lens`], from.half, from.sx, from.sy);
    }
    gl.uniform4f(where.crop, crop.x, crop.y, crop.w, crop.h);
    gl.uniform2f(where.pitch, crop.w / canvas.width, crop.h / canvas.height);
    gl.uniform1f(where.amount, amount);
    gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
  }

  function draw(s: number, lean: readonly [number, number] = [0, 0], calm = true) {
    let next = reel.at.findIndex((at, i) => i < count && at > s);
    if (next < 0) next = count;
    const at = Math.max(0, next - 1);
    if (at !== here) {
      here = at;
      tend();
    }
    // One or two uploads a frame at most, nearest first. The big ones wait until the page is moving slowly.
    const waiting = pictures.map((_, i) => i).filter((i) => pictures[i].bitmap && (i < count || calm)).sort((a, b) => Math.abs(reel.at[a] - s) - Math.abs(reel.at[b] - s));
    for (const i of waiting.slice(0, 2)) {
      pictures[i].held = upload(pictures[i].bitmap!, i >= count);
      pictures[i].bitmap = undefined;
    }
    if (waiting.length > 2) onNews();
    let [a, b] = [at, next];
    while (a >= 0 && !pictures[a].held) a--;
    while (b < count && !pictures[b].held) b++;
    const [before, after] = [pictures[a]?.held, b < count ? pictures[b].held : undefined];
    if ((!before && !after) || (gl && (!depths || gl.isContextLost()))) return false;
    const crop = cropFor(cut, shape, s);
    const share = before && after ? (s - reel.at[a]) / (reel.at[b] - reel.at[a]) : before ? 0 : 1;
    if (pen) {
      const picture = (share < 0.5 ? before : after) as ImageBitmap;
      const edge = (1 - 1 / reel.over) / 2;
      const [w, h] = [picture.width / reel.over, picture.height / reel.over];
      pen.drawImage(picture, picture.width * edge + crop.x * w, picture.height * edge + crop.y * h, crop.w * w, crop.h * h, 0, 0, canvas.width, canvas.height);
      return true;
    }
    const view = cameraAt(cut, s, lean);
    if (before) paint(shots[a], before, view, crop, 1);
    if (after && share > 0) paint(shots[b], after, view, crop, before ? Math.min(share, 0.999) : 1);
    for (let i = count; i < pictures.length; i++) {
      const held = pictures[i].held;
      const off = Math.abs(s - reel.at[i]);
      if (held && off < 0.26) paint(shots[i], held, view, crop, 0.999 * Math.min(1, (0.26 - off) / 0.14));
    }
    return true;
  }

  const lost = (event: Event) => event.preventDefault();
  // iPhones take the graphics chip back from pages left in the background. Everything is still in memory, so it only needs handing over again.
  const restored = () => {
    for (const picture of pictures) if (picture.held) [picture.held, picture.state] = [undefined, "here"];
    depths = null;
    setUp();
    void openDepths();
    tend();
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  setUp();

  return {
    draw,
    load(spare, flying) {
      if (started && (away || !flying)) return;
      const first = !started;
      [started, away, thrifty] = [true, flying, spare];
      if (gl && first)
        // Nothing can be drawn without this one, so it goes ahead of the pictures.
        void get(`/images/real/${cut}/far.webp`, "high")
          .then((blob) => {
            depthBlob = blob;
            tend();
            return openDepths();
          })
          .catch(() => {});
      tend();
    },
    resize(width, height, dpr) {
      const scale = Math.min(dpr, 2, 2560 / width);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      shape = width / height;
      gl?.viewport(0, 0, canvas.width, canvas.height);
    },
    close() {
      closed = true;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      for (const picture of pictures) drop(picture);
      if (gl) {
        gl.deleteTexture(depths);
        gl.deleteProgram(program);
      }
    },
  };
}
