import { BAR, DRIPS, LIGHT_COUNT, POOL_Y, RUNS, SAG_SAMPLES, SAG_SPAN } from "@/lib/gold-shape";

/** Screen pixels covered by one pixel of the scouting pass. */
export const TILE = 8;

const f = (value: number) => (Number.isInteger(value) ? `${value}.0` : String(value));

/**
 * Draws the melting bar by walking each pixel's line of sight up to the metal, then looking up
 * which studio light that spot reflects. Nothing here depends on the frame before it, so scrolling
 * back runs the melt in reverse exactly.
 */
const source = (scout: boolean) => `#version 300 es
${scout ? "#define SCOUT\n" : ""}precision highp float;
precision highp sampler2D;
const float TILE = ${f(TILE)}, NEAR = 7.0, DEPTH = 9.0;

uniform vec3 uMap;        // screen centre in pixels, picture units per pixel
uniform vec3 uEye;
uniform mat3 uBasis;      // right, up, forward
uniform float uReach;
uniform float uMelt;
uniform float uWobble;    // slow swirl in the molten skin
uniform vec2 uBead;       // height, size
uniform vec3 uRing;       // strength, phase, spread
uniform float uDetail;    // 1 = metal reflected in metal
uniform float uFade;
uniform float uPool;       // 0 hides the pool, for when the bar is turned far round
// Loop lengths the compiler cannot see. Windows copies out every turn of a loop it can count, and with
// this much geometry that took 24 seconds. Kept as loops it takes well under one.
uniform ivec4 uCount;     // runs, drips, lights, 4 corners of a normal
uniform int uTwice;
uniform float uStampLod;
uniform vec4 uDripA[${DRIPS.length}];
uniform vec4 uDripB[${DRIPS.length}];
uniform vec4 uRun[${RUNS.length}];
uniform vec4 uPlace[${LIGHT_COUNT}];
uniform vec4 uAcross[${LIGHT_COUNT}];
uniform vec4 uUp[${LIGHT_COUNT}];
uniform vec4 uColour[${LIGHT_COUNT}];
uniform vec4 uFacing[${LIGHT_COUNT}];  // direction, 1 / width
uniform vec4 uSpan[${LIGHT_COUNT}];    // 1 / height
uniform sampler2D uSag;
uniform sampler2D uStamp;
uniform sampler2D uTone;
uniform sampler2D uScout;
out vec4 color;

const float W = ${f(BAR.w)}, H = ${f(BAR.h)}, D = ${f(BAR.d)};
const vec3 GOLD = vec3(1.0, 0.50, 0.12);

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * h * k / 6.0;
}

float noise(vec3 p) {
  return (sin(p.x * 3.1 + 1.7 * sin(p.y * 1.3 + p.z)) * sin(p.y * 2.3 + 1.1 * sin(p.z * 2.1 + p.x * 1.7))
    + 0.5 * sin(p.x * 6.7 - p.y * 1.9 + 2.0) * sin(p.z * 5.3 + p.x * 2.9)) / 1.5;
}

// Two neighbouring samples and their slopes, joined by a smooth curve. Mirrors show every crease.
float sag(float x) {
  float at = clamp((x + ${f(SAG_SPAN)}) / ${f(2 * SAG_SPAN)}, 0.0, 0.9999) * ${f(SAG_SAMPLES - 1)};
  int i = int(at);
  float t = at - float(i);
  vec2 a = texelFetch(uSag, ivec2(i, 0), 0).rg, b = texelFetch(uSag, ivec2(i + 1, 0), 0).rg;
  float t2 = t * t, t3 = t2 * t;
  return (2.0 * t3 - 3.0 * t2 + 1.0) * a.x + (t3 - 2.0 * t2 + t) * a.y + (3.0 * t2 - 2.0 * t3) * b.x + (t3 - t2) * b.y;
}

float gWet;

float map(vec3 p) {
  float d = 10.0;
  gWet = 0.0;
  if (p.y > -1.1) {
    float s = sag(p.x);
    float y = p.y < 0.05 ? 0.05 + (p.y - 0.05) * (H + 0.05) / (H + 0.05 + s) : p.y;
    y += 0.05 * uMelt * smoothstep(0.1, 0.5, p.y) * (0.6 + 0.4 * sin(p.x * 4.0 + 1.0));
    float t = clamp((p.z + D) / (2.0 * D), 0.0, 1.0);
    vec3 q = vec3(abs(p.x) - (W - ${f(BAR.taper)} * t - ${f(BAR.round)}), abs(y) - (H - ${f(BAR.taper)} * t - ${f(BAR.round)}), abs(p.z) - (D - ${f(BAR.round)}));
    d = length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - ${f(BAR.round)};

    if (p.y < 0.1 && p.z > -0.05) {
      for (int i = 0; i < uCount.x; i++) {
        vec4 r = uRun[i];
        if (r.w <= 0.0 || abs(p.x - r.x) > 0.42) continue;
        float u = clamp((r.y - p.y) / max(r.y - r.z, 0.001), 0.0, 1.0);
        float wide = r.w * (0.12 + 0.88 * smoothstep(0.0, 0.85, u));
        float under = 1.0 - smoothstep(-0.76, -0.52, p.y);
        vec3 e = vec3(p.x - r.x - 0.03 * sin(p.y * 7.0 + r.x * 9.0), p.y - clamp(p.y, r.z, r.y),
          (p.z - D * (0.86 + 0.10 * u) * (1.0 - under) - 0.10 * under) * (2.0 - 0.7 * under));
        float c = length(e) - wide;
        d = smin(d, c * 0.7, 0.13);
        gWet = max(gWet, 1.0 - smoothstep(0.0, 0.07, c));
      }
    }
  }
  if (p.y < -0.28) {
    float k = 0.05 + 0.13 * (1.0 - smoothstep(-H - 0.06, -H + 0.16, p.y));
    float rise = 1.0 - smoothstep(-H - 0.12, -H + 0.04, p.y);
    float hide = 0.3 * smoothstep(-H - 0.02, -H + 0.26, p.y);
    for (int i = 0; i < uCount.y; i++) {
      vec4 a = uDripA[i], b = uDripB[i];
      if (b.w <= 0.0 || abs(p.x - a.x) > 0.40) continue;
      float r0 = length(vec2(p.x - a.x - 0.012 * sin(p.y * 5.0 + a.x * 20.0), p.z - a.y));
      float body;
      if (p.y > b.x) {
        float v = clamp((-H + 0.24 - p.y) / (-H + 0.24 - b.x), 0.0, 1.0);
        float root = 1.0 - smoothstep(0.0, b.y, -H - p.y);
        float g = (p.y - b.x) / (1.9 * a.w);
        float radius = a.z * (1.0 - 0.35 * v) + b.z * rise * root * sqrt(root) - hide + (a.w - a.z * 0.65) * exp(-g * g);
        body = r0 - radius;
      } else {
        body = length(vec2(r0, p.y - b.x)) - a.w;
      }
      d = smin(d, body * 0.85, k);
    }
  }
  return d;
}

float bead(vec3 p) {
  vec3 q = p - vec3(${f(DRIPS[4][0])}, uBead.x, ${f(DRIPS[4][1])});
  q.y /= q.y > 0.0 ? 1.35 : 1.0;
  return (length(q) - uBead.y) * 0.8;
}

float shape(vec3 p) {
  float d = map(p);
  return uBead.y > 0.0 ? min(d, bead(p)) : d;
}

float looseness(vec3 p) {
  float loose = uMelt * (1.0 - smoothstep(-0.45, 0.35, p.y + 0.18 * sin(p.x * 5.0)));
  return max(loose, gWet * min(1.0, uMelt * 2.0));
}

// The same surface with its fine texture: rolling skin where it is molten, faint dimples where it is cast.
float fine(vec3 p) {
  float d = shape(p);
  float loose = looseness(p);
  vec3 q = vec3(p.x * 1.9, p.y * 1.1 + uWobble, p.z * 1.9);
  return d - 0.010 * loose * noise(q) - 0.0016 * noise(vec3(p.x * 7.0 + 3.0, p.y * 7.0, p.z * 7.0));
}

vec3 normalAt(vec3 p, float e) {
  vec3 n = vec3(0.0);
  for (int i = 0; i < uCount.w; i++) {
    vec3 k = vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) * 2.0 - 1.0;
    n += k * fine(p + k * e);
  }
  return normalize(n);
}

vec3 stamped(vec3 p, vec3 n) {
  if (p.z < 0.12 || abs(p.y) > 0.5) return n;
  vec3 t = textureLod(uStamp, vec2(p.x * 0.5 + 0.5, 0.5 - p.y), uStampLod).rgb;
  float press = 0.022 * smoothstep(D - 0.07, D - 0.01, p.z) * (1.0 - clamp(looseness(p) * 1.5, 0.0, 1.0));
  // The bottom edge of the stamp goes first.
  press *= 1.0 - smoothstep(0.3, 0.6, uMelt) * smoothstep(-0.2, -0.36, p.y);
  return normalize(n + vec3((t.rg * 2.0 - 1.0) * 96.0 * press, 0.0));
}

float ramp(float x) { return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }

// Real metal has a tight reflection and a long faint glow around it. Both are looked up at once.
vec3 studio(vec3 p, vec3 r, float rough, float haze, int first) {
  vec3 sum = vec3(0.0);
  float wet = 0.14 + 0.86 * pow(1.0 - clamp(-r.y, 0.0, 1.0), 5.0);
  // How far down until the line of sight meets the pool, if it does.
  float dip = r.y < -0.001 ? (${f(POOL_Y)} - p.y) / r.y : 1e4;
  if (p.z + r.z * dip > 7.0) dip = 1e4;
  for (int i = first; i < uCount.z; i++) {
    if (uColour[i].a <= 0.0) continue;
    vec3 facing = uFacing[i].xyz;
    vec3 to = uPlace[i].xyz - p;
    float t = dot(to, facing) / dot(r, facing);
    float ahead = step(0.0, t);
    if (t <= 0.0) t = 40.0;
    vec3 h = p + r * t;
    // Looking down, the metal sees the lights a second time in the black pool.
    bool low = t > dip;
    if (low) h.y = ${f(2 * POOL_Y)} - h.y;
    float gleam = low ? wet : 1.0;
    h -= uPlace[i].xyz;
    vec2 inv = vec2(uFacing[i].w, uSpan[i].x);
    vec2 at = vec2(dot(h, uAcross[i].xyz), dot(h, uUp[i].xyz));
    vec2 edge = abs(at);
    // Rough metal sees the light's edge as wider and softer.
    vec2 blur = rough * t * inv;
    float y = 1.0 - smoothstep(0.5 - uAcross[i].w - blur.y, 0.5 + blur.y, edge.y);
    float x = uPlace[i].w > 0.5
      ? ramp(clamp(0.5 - at.x, 0.0, 1.0)) * (1.0 - smoothstep(0.5, 0.52 + blur.x, edge.x))
      : 1.0 - smoothstep(0.28 - blur.x, 0.5 + blur.x, edge.x);
    float glow = 0.0;
    if (haze > 0.0) {
      // The glow comes from the nearest bright part of the light.
      vec2 near = clamp(at, vec2(-0.36, -0.34), vec2(uPlace[i].w > 0.5 ? 0.0 : 0.36, 0.34));
      vec3 c = uPlace[i].xyz + uAcross[i].xyz / (inv.x * inv.x) * near.x + uUp[i].xyz / (inv.y * inv.y) * near.y;
      if (low) c.y = ${f(2 * POOL_Y)} - c.y;
      vec3 way = c - p;
      float far2 = dot(way, way);
      float miss = max(1.0 - dot(r, way) / sqrt(far2), 0.0) * 2.0;
      float fill = abs(dot(way, facing)) / (inv.x * inv.y * far2 * sqrt(far2));
      float seen = fill * miss / (fill + miss + 1e-5);
      float h2 = miss * 0.25 + haze * haze;
      glow = seen * haze * haze / (12.57 * h2 * h2);
    }
    sum += uColour[i].rgb * gleam * (x * y * ahead + glow);
  }
  return sum;
}

vec3 tint(float facing) {
  float g = 1.0 - facing;
  float g2 = g * g;
  return mix(GOLD, vec3(1.0, 0.92, 0.72), g2 * g2 * g);
}

// Colour of the metal at a point: which light it mirrors, looking at most once at other metal on the way.
vec3 lit(vec3 p, vec3 v) {
  vec3 c = vec3(1.0);
  vec3 r = v;
  float rough = 0.045, haze = 0.026 - 0.013 * smoothstep(-0.75, -0.5, p.y);
  bool look = uDetail > 0.5 && p.y < -0.46 && p.y > -1.0;
  for (int turn = 0; turn < uTwice; turn++) {
    vec3 n = normalAt(p, turn == 0 ? 0.0016 : 0.004);
    if (turn == 0) {
      n = stamped(p, n);
      // Edge-on metal squeezes the whole room into a pixel and sparkles. Ease it round towards us a little.
      n = normalize(n - v * max(0.0, 0.24 + dot(n, v)));
    } else if (dot(n, v) > -0.2) {
      // Grazing touches are the surface seeing itself, not a reflection.
      break;
    }
    c *= tint(clamp(-dot(n, v), 0.0, 1.0));
    r = reflect(v, n);
    if (turn == 1) {
      // Metal in metal. This is where the deep orange comes from.
      rough = 0.08;
      haze = 0.0;
      break;
    }
    if (!look) break;
    bool met = false;
    float t = 0.07;
    vec3 q = p;
    for (int i = 0; i < 9; i++) {
      q = p + n * 0.012 + r * t;
      float d = shape(q);
      if (d < 0.003) { met = true; break; }
      t += d;
      if (t > 1.1) break;
    }
    if (!met) break;
    p = q;
    v = r;
  }
  return c * studio(p, r, rough, haze, 0);
}

// Where a line of sight crosses the space the metal can be in.
vec2 box(vec3 o, vec3 inv, vec3 lo, vec3 hi) {
  vec3 a = (lo - o) * inv, b = (hi - o) * inv;
  vec3 n = min(a, b), m = max(a, b);
  return vec2(max(max(n.x, n.y), n.z), min(min(m.x, m.y), m.z));
}

// Walks a line of sight. Gives the distance to the metal, and how much of the pixel it covers.
vec2 walk(vec3 o, vec3 v, float pixel, float from, int steps) {
  float low = min(uDripB[4].x - uDripA[4].w, uBead.y > 0.0 ? uBead.x - uBead.y : 0.0) - 0.02;
  vec2 span = box(o, 1.0 / v, vec3(-1.06, low, -0.27), vec3(1.06, 0.60, 0.34));
  if (span.x > span.y) return vec2(0.0);
  float t = max(span.x, from), near = 1e3, nearT = t;
  for (int i = 0; i < steps; i++) {
    float d = shape(o + v * t);
    if (d < 0.0008) return vec2(t, 1.0);
    if (d < near) { near = d; nearT = t; }
    t += d * 0.86;
    if (t > span.y) break;
  }
  // Skimming along the surface when the steps ran out: that is a hit.
  if (t <= span.y && near < pixel * 3.0) return vec2(nearT, 1.0);
  // A near miss still colours part of the pixel. That keeps the outline smooth.
  return vec2(nearT, max(1.0 - near / pixel, 0.0));
}

// Bounces a line of sight off the pool. Gives how much light survives, 0 if it never lands.
float bounce(inout vec3 o, inout vec3 v) {
  if (v.y > -0.01) return 0.0;
  vec3 p = o + v * ((${f(POOL_Y)} - o.y) / v.y);
  if (p.z < -8.0) return 0.0;
  vec2 c = p.xz - vec2(${f(DRIPS[4][0])}, ${f(DRIPS[4][1])});
  float raw = length(c);
  float a = atan(-c.y, c.x);
  float r = raw * (1.0 + 0.012 * sin(a * 3.0 + 0.6)) + 0.006 * raw * sin(a * 7.0 + raw * 3.0);
  float env = (1.0 - exp(-(r * r) / 0.0144)) * exp(-pow(r / uRing.z, 2.4));
  float slope = -uRing.x * 26.0 * sin(r * 26.0 - uRing.y) * env;
  vec3 n = normalize(vec3(-slope * c.x / max(raw, 0.001), 1.0, -slope * c.y / max(raw, 0.001)));
  float kept = 0.14 + 0.86 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 5.0);
  o = p;
  v = reflect(v, n);
  return kept;
}

vec3 film(vec3 c) {
  vec3 at = clamp((log2(max(c, vec3(1e-6)) / 0.18) + 10.0) / 16.0, 0.0, 1.0) * (128.0 / 129.0) + 0.5 / 129.0;
  return vec3(textureLod(uTone, vec2(at.r, 0.5), 0.0).r, textureLod(uTone, vec2(at.g, 0.5), 0.0).r, textureLod(uTone, vec2(at.b, 0.5), 0.0).r);
}

#ifdef SCOUT
// One pixel stands for a whole tile: how far can every line of sight in it go before it nears the metal?
void main() {
  vec2 q = (gl_FragCoord.xy * TILE - uMap.xy) * uMap.z;
  vec3 v = normalize(uBasis * vec3(q, uReach));
  float low = min(uDripB[4].x - uDripA[4].w, uBead.y > 0.0 ? uBead.x - uBead.y : 0.0) - 0.02;
  float girth = TILE * uMap.z * 0.72 / uReach;
  vec3 pad = vec3(girth * 13.0);
  vec2 span = box(uEye, 1.0 / v, vec3(-1.06, low, -0.27) - pad, vec3(1.06, 0.60, 0.34) + pad);
  float t = span.x;
  bool met = false;
  if (span.x < span.y) {
    for (int i = 0; i < 56; i++) {
      float d = shape(uEye + v * t);
      if (d < girth * t * 1.3 + 0.002) { met = true; break; }
      t += (d - girth * t) * 0.8;
      if (t > span.y) break;
    }
    met = met || t <= span.y;
  }
  float n = met ? clamp((t - NEAR) / DEPTH, 0.0, 0.99) * 255.0 : 255.0;
  color = vec4(floor(n) / 255.0, fract(n), 0.0, 1.0);
}
#else
void main() {
  vec2 q = (gl_FragCoord.xy - uMap.xy) * uMap.z;
  vec3 v = normalize(uBasis * vec3(q, uReach));
  vec4 found = texelFetch(uScout, ivec2(gl_FragCoord.xy / TILE), 0);
  bool may = found.r < 0.999;
  float from = (floor(found.r * 255.0 + 0.5) + found.g) / 255.0 * DEPTH + NEAR - 0.05;
  float pixel = uMap.z * 0.75;
  // The pool fades to black just below the picture, and on either side of it.
  float shore = smoothstep(-2.2, -2.04, q.y) * (1.0 - smoothstep(1.3, 1.6, abs(q.x))) * uPool;
  vec3 o = uEye, c = vec3(0.0);
  float left = 1.0;
  // First straight at the metal, then whatever is left over by way of the pool.
  for (int turn = 0; turn < uTwice; turn++) {
    if (may) {
      vec2 hit = walk(o, v, pixel, from, turn == 0 ? 40 : 22);
      if (hit.y > 0.0) {
        c += lit(o + v * hit.x, v) * hit.y * left;
        left *= 1.0 - hit.y;
      }
    }
    if (turn == 1) c += studio(o, v, 0.012, 0.0, ${LIGHT_COUNT - 1}) * left;
    if (turn == 1 || left <= 0.0 || shore <= 0.0) break;
    left *= bounce(o, v) * shore;
    if (left <= 0.0) break;
    may = abs(o.x - 0.08) < 0.45 && v.y > 0.0;
    from = 0.0;
    pixel = 0.01;
  }
  // A whisper of grain hides banding in the darks.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  color = vec4(film(c) * uFade + grain / 255.0, 1.0);
}
#endif`;

export const GOLD_FRAGMENT = source(false);
export const SCOUT_FRAGMENT = source(true);
