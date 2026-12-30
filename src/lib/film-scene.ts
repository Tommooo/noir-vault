import { HEIGHT_ON_WALL, LARGE, UNITS_PER_METRE, WALL, type FilmFrame, type Pose } from "@/lib/film";
import { buildProgram, checkProgram, createGold, uniforms } from "@/lib/gold-scene";
import { ART_RATIO, CAMERA, clamp01, mix } from "@/lib/gold-shape";

/** Metres. The room pictures were shot from this far back, and the sofa stands this far off the wall. */
const SHOT_FROM = 4.4;
const SOFA_OUT = 0.62;
const SOFA = [-0.6, 2.1, -0.6, 0.9] as const;
/** Frame pictures: half width and half height of what each one covers, and how the A4 frame compares. */
const LARGE_COVERS = [0.36, 0.46] as const;
const SMALL_COVERS = [0.21, 0.26] as const;
const SMALL_ART = [0.105, 0.15] as const;
const SMALL_SHARE = [0.25 / 0.54, 0.34 / 0.74] as const;

const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

/** The wall, the frame, the finished print and the sofa. Leaves a hole where live metal should show. */
const ROOM = `#version 300 es
precision highp float;
uniform vec3 uFrom;       // middle of the print in pixels from the bottom left, metres per pixel
uniform vec4 uWallAt;     // left, bottom, 1 / width, 1 / height
uniform vec4 uSofaAt;
uniform float uSofaScale; // metres per pixel at the sofa, 0 = behind the camera
uniform vec4 uCovers;     // what each frame picture covers now
uniform vec2 uHalf;       // half the print
uniform float uSmall;
uniform float uPoster;
uniform float uGlare;     // where the light sits on the acrylic
uniform float uGain;
uniform vec2 uBreeze;     // strength, time
uniform vec3 uShade;      // darkens the bottom for the phone's buttons: top edge, CSS pixels per pixel, strength
uniform sampler2D uWall;
uniform sampler2D uSofa;
uniform sampler2D uLargeFrame;
uniform sampler2D uSmallFrame;
uniform sampler2D uArt;
out vec4 color;

vec3 shade(sampler2D map, vec2 at) {
  vec2 inside = step(abs(at), vec2(0.998));
  return mix(vec3(1.0), texture(map, vec2(at.x, -at.y) * 0.5 + 0.5).rgb, inside.x * inside.y);
}

void main() {
  vec2 px = gl_FragCoord.xy - uFrom.xy;
  vec2 at = px * uFrom.z;

  // Only the leaf shadows move: the plaster under them is plain, so nothing else shows it.
  float leaves = uBreeze.x * smoothstep(0.28, 1.1, at.x) * smoothstep(-0.65, 0.3, at.y);
  vec2 sway = leaves * vec2(
    sin(uBreeze.y * 1.1 + at.y * 2.4 + at.x) + 0.5 * sin(uBreeze.y * 2.3 + at.x * 5.0 + at.y * 3.0),
    0.45 * sin(uBreeze.y * 1.7 + at.x * 3.2));
  vec2 wallAt = (at + sway - uWallAt.xy) * uWallAt.zw;
  vec3 c = texture(uWall, vec2(wallAt.x, 1.0 - wallAt.y)).rgb * uGain;
  c *= mix(shade(uLargeFrame, at / uCovers.xy), shade(uSmallFrame, at / uCovers.zw), uSmall);

  vec2 edge = clamp((uHalf - abs(at)) / uFrom.z + 0.5, 0.0, 1.0);
  float print = edge.x * edge.y;
  float hole = 0.0;
  if (print > 0.0) {
    vec2 uv = vec2(at.x * ${ART_RATIO.toFixed(4)}, -at.y) / (2.0 * uHalf.y) + 0.5;
    vec3 art = texture(uArt, uv).rgb;
    // Daylight slides across the acrylic as the camera moves.
    float band = at.x * 0.86 + at.y * 0.5 - uGlare;
    float sheen = 0.075 * smoothstep(0.0, 0.03, band) * smoothstep(0.30, 0.10, band) + 0.012;
    c = mix(c, art * uPoster + sheen * vec3(1.0, 0.97, 0.92) * uPoster, print);
    hole = print * (1.0 - uPoster);
  }

  if (uSofaScale > 0.0) {
    vec2 s = (px * uSofaScale - uSofaAt.xy) * uSofaAt.zw;
    if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) {
      vec4 sofa = texture(uSofa, vec2(s.x, 1.0 - s.y));
      c = mix(c, sofa.rgb, sofa.a);
      hole *= 1.0 - sofa.a;
    }
  }
  float below = (uShade.x - gl_FragCoord.y) * uShade.y;
  float dim = 0.58 * clamp(below / 54.0, 0.0, 1.0) + 0.22 * clamp((below - 54.0) / 146.0, 0.0, 1.0);
  c = mix(c, vec3(0.03), dim * uShade.z);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  color = vec4(c + grain / 255.0, 1.0 - hole);
}`;

export type RoomPicture = "wall" | "sofa" | "large" | "small" | "art";
const UNIT: Record<RoomPicture, number> = { wall: 4, sofa: 5, large: 6, small: 7, art: 8 };

export type LiveState = {
  /** Studio lights, 0 to 1 each, where the big one stands, and how the molten skin has shifted. */
  lights: readonly number[];
  sweep: number;
  wobble: number;
  /** 1 shows the black pool, 0 hides it. */
  pool: number;
  /** Nudges the camera sideways and up. */
  lean: readonly [number, number];
  /** 0 = Large on the wall, 1 = A4. */
  small: number;
  /** Metres to lift the sofa by, so it fills the bottom of an upright screen. */
  lift: number;
  /** The shade behind the buttons on phones: its top edge in CSS pixels, and how strong it is. */
  shade: readonly [number, number];
  breeze: readonly [number, number];
};

export function createFilmScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const gold = createGold(gl);
  const room = buildProgram(gl, VERTEX, ROOM);
  const at = uniforms(gl, room);
  const programs = [...gold.programs, room];
  const textures = new Map<RoomPicture, WebGLTexture>();
  let wall: keyof typeof WALL = "wide";
  let checked = false;

  return {
    /** The graphics card builds its programs in the background. Throws if one of them will not build. */
    ready() {
      if (checked) return true;
      if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) return false;
      for (const program of programs) checkProgram(gl, program);
      checked = true;
      return true;
    },
    setStamp: gold.setStamp,
    has: (name: RoomPicture) => textures.has(name),
    setWallShape(shape: keyof typeof WALL) {
      wall = shape;
    },
    setPicture(name: RoomPicture, image: TexImageSource) {
      const texture = textures.get(name) ?? gl.createTexture();
      textures.set(name, texture);
      gl.activeTexture(gl.TEXTURE0 + UNIT[name]);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** `ratio` turns CSS pixels into canvas pixels. */
    draw(frame: FilmFrame, last: Pose, live: LiveState, ratio: number, detail: number) {
      const { width, height } = canvas;
      const x = frame.pose.x * ratio;
      const y = height - frame.pose.y * ratio;
      const perUnit = frame.pose.scale * ratio;
      const perMetre = perUnit * UNITS_PER_METRE;
      const showRoom = frame.room && textures.size === 5;
      const half = [
        mix(LARGE.halfWidth, SMALL_ART[0], live.small),
        mix(LARGE.halfHeight, SMALL_ART[1], live.small),
      ];

      if (!showRoom || frame.poster < 1) {
        if (showRoom) {
          // Only the print itself needs metal behind it.
          const [w, h] = [half[0] * perMetre + 1, half[1] * perMetre + 1];
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(Math.floor(x - w), Math.floor(y - h), Math.ceil(2 * w), Math.ceil(2 * h));
        }
        gold.draw(
          {
            centre: [x, y],
            perPixel: 1 / perUnit,
            eye: [frame.eye[0] + live.lean[0], frame.eye[1] + live.lean[1], frame.eye[2]],
            melt: frame.melt,
            wobble: live.wobble,
            bead: frame.bead,
            ring: frame.ring,
            lights: live.lights,
            // The front card turns with the camera, so the face of the bar keeps its light.
            sweep: live.sweep - (frame.eye[0] + live.lean[0] - CAMERA.eye[0]) * 1.15,
            fade: 1,
            pool: live.pool,
          },
          width,
          height,
          detail,
        );
        gl.disable(gl.SCISSOR_TEST);
      }
      if (!showRoom) return;

      gl.viewport(0, 0, width, height);
      gl.useProgram(room);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const [name, texture] of textures) {
        gl.activeTexture(gl.TEXTURE0 + UNIT[name]);
        gl.bindTexture(gl.TEXTURE_2D, texture);
      }
      gl.uniform1i(at("uWall"), UNIT.wall);
      gl.uniform1i(at("uSofa"), UNIT.sofa);
      gl.uniform1i(at("uLargeFrame"), UNIT.large);
      gl.uniform1i(at("uSmallFrame"), UNIT.small);
      gl.uniform1i(at("uArt"), UNIT.art);
      gl.uniform3f(at("uFrom"), x, y, 1 / perMetre);
      const box = ([left, right, bottom, top]: readonly [number, number, number, number]) =>
        [left, bottom - HEIGHT_ON_WALL, 1 / (right - left), 1 / (top - bottom)] as const;
      gl.uniform4f(at("uWallAt"), ...box(WALL[wall]));
      gl.uniform4f(at("uSofaAt"), ...box([SOFA[0], SOFA[1], SOFA[2] + live.lift, SOFA[3] + live.lift]));
      // Nearer things grow faster as the camera comes in. That difference is what makes it a room.
      const endPerMetre = last.scale * ratio * UNITS_PER_METRE;
      const from = (SHOT_FROM * endPerMetre) / perMetre;
      const gap = (from - SOFA_OUT) / (SHOT_FROM - SOFA_OUT);
      gl.uniform1f(at("uSofaScale"), gap > 0.02 ? gap / endPerMetre : 0);
      const share = [mix(1, SMALL_SHARE[0], live.small), mix(1, SMALL_SHARE[1], live.small)];
      gl.uniform4f(
        at("uCovers"),
        LARGE_COVERS[0] * share[0],
        LARGE_COVERS[1] * share[1],
        (SMALL_COVERS[0] * share[0]) / SMALL_SHARE[0],
        (SMALL_COVERS[1] * share[1]) / SMALL_SHARE[1],
      );
      gl.uniform2f(at("uHalf"), half[0], half[1]);
      gl.uniform1f(at("uSmall"), live.small);
      gl.uniform1f(at("uPoster"), frame.poster);
      gl.uniform1f(at("uGlare"), mix(-0.62, 0.05, clamp01(frame.pulled)));
      gl.uniform1f(at("uGain"), mix(1.07, 1, clamp01(frame.pulled * 1.3 - 0.2)));
      gl.uniform2f(at("uBreeze"), live.breeze[0], live.breeze[1]);
      gl.uniform3f(at("uShade"), height - live.shade[0] * ratio, 1 / ratio, live.shade[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export type FilmScene = NonNullable<ReturnType<typeof createFilmScene>>;
