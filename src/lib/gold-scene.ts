import { GOLD_FRAGMENT, SCOUT_FRAGMENT, TILE } from "@/lib/gold-shader";
import {
  CAMERA,
  cameraBasis,
  dripUniforms,
  DRIPS,
  LIGHT_COUNT,
  lightUniforms,
  runUniforms,
  RUNS,
  SAG_SAMPLES,
  sagTable,
} from "@/lib/gold-shape";
import { TONE } from "@/lib/gold-tone";

export type GoldState = {
  /** Where the middle of the picture sits, in pixels from the bottom left, and picture units per pixel. */
  centre: readonly [number, number];
  perPixel: number;
  eye: readonly [number, number, number];
  melt: number;
  wobble: number;
  bead: readonly [number, number];
  ring: readonly [number, number, number];
  lights: readonly number[];
  sweep: number;
  fade: number;
  pool: number;
};

const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export function buildProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("No shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  return program;
}

export function checkProgram(gl: WebGL2RenderingContext, program: WebGLProgram) {
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  const logs = (gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader)).join("\n");
  throw new Error(gl.getProgramInfoLog(program) + "\n" + logs);
}

export function uniforms(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const found = new Map<string, WebGLUniformLocation | null>();
  return (name: string) => {
    if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
    return found.get(name) ?? null;
  };
}

/** The live metal. Draws into whatever viewport and scissor are set. */
export function createGold(gl: WebGL2RenderingContext) {
  const program = buildProgram(gl, VERTEX, GOLD_FRAGMENT);
  const scout = buildProgram(gl, VERTEX, SCOUT_FRAGMENT);
  const at = uniforms(gl, program);
  const scoutAt = uniforms(gl, scout);
  const sag = new Float32Array(SAG_SAMPLES * 2);
  const texture = (unit: number, filter: number) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };
  const sagTexture = texture(0, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, SAG_SAMPLES, 1, 0, gl.RG, gl.FLOAT, sag);
  const stampTexture = texture(1, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 0, 255]));
  const toneTexture = texture(2, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, TONE.length, 1, 0, gl.RED, gl.FLOAT, new Float32Array(TONE));
  const scoutTexture = texture(3, gl.NEAREST);
  const scoutBuffer = gl.createFramebuffer();
  let scoutWidth = 0;
  let scoutHeight = 0;
  let melted = -1;
  let drips = dripUniforms(0);
  let runs = runUniforms(0);

  return {
    programs: [program, scout] as const,
    setStamp(image: TexImageSource) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, stampTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** Fills a canvas of this many pixels. A scissor box limits the main pass. */
    draw(state: GoldState, width: number, height: number, detail: number) {
      for (const [unit, bound] of [sagTexture, stampTexture, toneTexture, scoutTexture].entries()) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, bound);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (state.melt !== melted) {
        melted = state.melt;
        gl.activeTexture(gl.TEXTURE0);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SAG_SAMPLES, 1, gl.RG, gl.FLOAT, sagTable(melted, sag));
        drips = dripUniforms(melted);
        runs = runUniforms(melted);
      }
      const across = Math.ceil(width / TILE);
      const down = Math.ceil(height / TILE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scoutBuffer);
      if (across !== scoutWidth || down !== scoutHeight) {
        [scoutWidth, scoutHeight] = [across, down];
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, across, down, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scoutTexture, 0);
      }
      const scissored = gl.isEnabled(gl.SCISSOR_TEST);
      const basis = cameraBasis(state.eye);
      const shared = (find: ReturnType<typeof uniforms>) => {
        gl.uniform4fv(find("uDripA"), drips.a);
        gl.uniform4fv(find("uDripB"), drips.b);
        gl.uniform4fv(find("uRun"), runs);
        gl.uniform1i(find("uSag"), 0);
        gl.uniform3f(find("uMap"), state.centre[0], state.centre[1], state.perPixel);
        gl.uniform3f(find("uEye"), ...state.eye);
        gl.uniformMatrix3fv(find("uBasis"), false, basis);
        gl.uniform1f(find("uReach"), CAMERA.reach);
        gl.uniform1f(find("uMelt"), state.melt);
        gl.uniform2f(find("uBead"), ...state.bead);
        gl.uniform4i(find("uCount"), RUNS.length, DRIPS.length, LIGHT_COUNT, 4);
      };

      // The scouting pass must not read the texture it is drawing into.
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, across, down);
      gl.useProgram(scout);
      shared(scoutAt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, scoutTexture);
      if (scissored) gl.enable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      shared(at);
      const lights = lightUniforms(state.lights, state.sweep);
      gl.uniform4fv(at("uPlace"), lights.place);
      gl.uniform4fv(at("uAcross"), lights.across);
      gl.uniform4fv(at("uUp"), lights.up);
      gl.uniform4fv(at("uColour"), lights.colour);
      gl.uniform4fv(at("uFacing"), lights.front);
      gl.uniform4fv(at("uSpan"), lights.span);
      gl.uniform1i(at("uStamp"), 1);
      gl.uniform1i(at("uTone"), 2);
      gl.uniform1i(at("uScout"), 3);
      gl.uniform1f(at("uWobble"), state.wobble);
      gl.uniform3f(at("uRing"), ...state.ring);
      gl.uniform1f(at("uDetail"), detail);
      gl.uniform1f(at("uFade"), state.fade);
      gl.uniform1f(at("uPool"), state.pool);
      gl.uniform1i(at("uTwice"), 2);
      // The stamp is 512 texels to a unit. Pick the size that suits the screen, so it never sparkles.
      gl.uniform1f(at("uStampLod"), Math.max(0, Math.log2(512 * state.perPixel)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
