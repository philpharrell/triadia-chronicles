/** So viele Kreise aus Städten und Außenposten zeichnet der Boden zugleich, bei mehr die nächsten. */
export const MAX_CIRCLES = 24;

export const GROUND_VERTEX = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vWorld;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uView;
uniform vec2 uScreen;
void main() {
  vWorld = uView.xy + (aUV - 0.5) * uView.zw;
  mat3 matrix = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((matrix * vec3(aPosition * uScreen, 1.0)).xy, 0.0, 1.0);
}`;

/** Gemalter Boden, Wege, animiertes Wasser, Hoheitsgebiet und Nebel in einem Durchgang, nahtlos auf dem Torus. */
export const GROUND_FRAGMENT = `#version 300 es
in vec2 vWorld;
out vec4 finalColor;
uniform sampler2D uCover;
uniform sampler2D uExtra;
uniform sampler2D uWear;
uniform sampler2D uFog;
uniform sampler2D uNoise;
uniform sampler2D uGrass;
uniform sampler2D uMeadow;
uniform sampler2D uForest;
uniform sampler2D uSand;
uniform sampler2D uRock;
uniform sampler2D uPath;
uniform vec2 uMap;
uniform vec2 uDetailRepeat;
uniform vec2 uBroadRepeat;
uniform vec2 uNoiseRepeat;
uniform float uTime;
// Mitte, Radius und Deutlichkeit je Kreis, dazu Farbe und Vorrang: 1 gemeint beim Bauen, 0 eigen, -1 fremd.
uniform vec4 uCities[${MAX_CIRCLES}];
uniform vec4 uCityColors[${MAX_CIRCLES}];
uniform float uFocus;
uniform float uFounding;

const vec3 SHADE = vec3(0.10, 0.09, 0.22);

// Glatte Interpolation aus vier Abtastungen, damit Nebelkanten keine Kacheln zeigen.
float smoothFog(vec2 uv) {
  vec2 p = uv * uMap - 0.5;
  vec2 f = fract(p);
  vec2 base = floor(p) + 0.5;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 a = w0 + w1;
  vec2 b = w2 + w3;
  vec2 low = (base - 1.0 + w1 / a) / uMap;
  vec2 high = (base + 1.0 + w3 / b) / uMap;
  return (texture(uFog, low).r * a.x + texture(uFog, vec2(high.x, low.y)).r * b.x) * a.y
    + (texture(uFog, vec2(low.x, high.y)).r * a.x + texture(uFog, high).r * b.x) * b.y;
}

vec3 water(vec2 uv, float edge, float deep, float light, float zoomFade) {
  vec2 q = uv * uNoiseRepeat;
  float a = texture(uNoise, q * 2.0 + vec2(uTime * 0.011, uTime * 0.017)).b;
  float b = texture(uNoise, q * 3.0 - vec2(uTime * 0.019, uTime * 0.008)).b;
  float swell = texture(uNoise, q + vec2(uTime * 0.006, -uTime * 0.004)).r;
  float depth = smoothstep(0.42, 1.0, deep + (swell - 0.5) * 0.22);
  vec3 color = mix(vec3(0.49, 0.78, 0.70), vec3(0.22, 0.58, 0.68), smoothstep(0.0, 0.42, depth + edge * 0.35));
  color = mix(color, vec3(0.13, 0.43, 0.60), smoothstep(0.35, 1.0, depth));
  float ripple = a + b - 1.0;
  color += vec3(0.10, 0.13, 0.12) * ripple * (0.7 + swell);
  float net = 1.0 - smoothstep(0.0, 0.055, abs(ripple + 0.03));
  color += vec3(0.30, 0.38, 0.33) * net * mix(0.34, 0.10, depth) * zoomFade;
  // Kleine Glanzlichter, flach gezogen wie Lichtreflexe auf Wellenkämmen.
  vec2 g = vec2(q.x - q.y, q.x + q.y);
  float glitter = texture(uNoise, vec2(g.x * 3.0, g.y * 5.0) + vec2(uTime * 0.013, uTime * 0.021)).g
    * texture(uNoise, vec2(g.x * 4.0, g.y * 5.0) - vec2(uTime * 0.017, -uTime * 0.012)).g;
  float spark = smoothstep(0.50, 0.60, glitter) * smoothstep(0.42, 0.7, swell);
  color += vec3(1.0, 0.97, 0.84) * spark * 0.6 * zoomFade;
  // Schaum: ein fester Saum und zwei Wellen, die ans Ufer laufen.
  float reach = edge * 9.0 + (a - 0.5) * 1.1;
  float hem = 1.0 - smoothstep(0.25, 0.85, reach);
  float wave = fract(uTime * 0.16 + swell * 0.8);
  float front = 1.0 - smoothstep(0.05, 0.34, abs(reach - 0.6 - (1.0 - wave) * 2.4));
  float foam = max(hem * 0.85, front * wave * smoothstep(0.38, 0.62, b + 0.1) * 0.7);
  return mix(color, vec3(0.98, 0.99, 0.93), clamp(foam, 0.0, 1.0)) * light;
}

void main() {
  vec2 tile = vec2(vWorld.x / 32.0 + vWorld.y / 16.0, vWorld.y / 16.0 - vWorld.x / 32.0) * 0.5;
  vec2 uv = tile / uMap;
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  float footprint = length(dx * uMap);
  float zoomFade = 1.0 - smoothstep(0.012, 0.05, footprint);

  float fog = smoothFog(uv);
  vec4 cloud = texture(uNoise, uv * uNoiseRepeat * 0.5 * 2.0 + vec2(uTime * 0.0045, uTime * 0.002));
  vec4 rough = texture(uNoise, uv * uNoiseRepeat);
  vec4 fine = texture(uNoise, uv * uNoiseRepeat * 4.0);
  vec3 color;

  // Grenze der Gebiete: gestrichelt, die gewählte Stadt am deutlichsten, beim Bauen breiter und auch im Nebel zu sehen.
  float range = 1000.0;
  float border = 0.0;
  float focusRange = 1000.0;
  vec4 city = vec4(0.0);
  vec4 cityColor = vec4(0.0);
  vec2 gap = vec2(1.0);
  for (int i = 0; i < ${MAX_CIRCLES}; i++) {
    if (uCities[i].w <= 0.0) break;
    vec2 away = tile - uCities[i].xy;
    away -= uMap * floor(away / uMap + 0.5);
    float reach = length(away) - uCities[i].z;
    if (uCityColors[i].w > 0.5) focusRange = min(focusRange, reach);
    if (reach < range) {
      range = reach;
      gap = away;
      city = uCities[i];
      cityColor = uCityColors[i];
    }
  }
  vec3 borderColor = mix(cityColor.rgb, vec3(1.0, 0.95, 0.78), 0.36);
  float wide = uFocus * max(cityColor.w, uFounding);
  if (city.w > 0.0) {
    float pixel = max(footprint * 1.2, 0.0001);
    float width = max(0.045, pixel * 1.1) * (0.55 + 0.45 * city.w) * (1.0 + wide * 0.9);
    float count = floor(city.z * 6.2832 * 1.5 + 0.5);
    float dash = smoothstep(0.16, 0.24, abs(fract(atan(gap.y, gap.x) / 6.2832 * count) - 0.5));
    border = (1.0 - smoothstep(width, width + pixel * 1.4, abs(range))) * max(dash, wide * 0.45);
  }

  if (fog > 0.004) {
    vec4 cover = texture(uCover, uv);
    vec4 extra = texture(uExtra, uv);
    float ragged = (fine.g - 0.5) * 0.36 + (rough.g - 0.5) * 0.2;
    vec2 detail = uv * uDetailRepeat;
    vec2 ddx = dx * uDetailRepeat;
    vec2 ddy = dy * uDetailRepeat;
    vec3 near = textureGrad(uGrass, detail, ddx, ddy).rgb;
    vec3 broad = textureGrad(uGrass, uv * uBroadRepeat, dx * uBroadRepeat, dy * uBroadRepeat).rgb;
    color = mix(near, broad, 0.25 + 0.3 * rough.r);

    float meadow = smoothstep(0.34, 0.66, cover.b + ragged);
    if (meadow > 0.0) color = mix(color, textureGrad(uMeadow, detail, ddx, ddy).rgb, meadow);
    float forest = smoothstep(0.30, 0.70, cover.a + ragged);
    if (forest > 0.0) color = mix(color, textureGrad(uForest, detail, ddx, ddy).rgb, forest);
    float rock = smoothstep(0.36, 0.60, extra.r + ragged);
    if (rock > 0.0) color = mix(color, textureGrad(uRock, detail, ddx, ddy).rgb, rock);

    // Große, ruhige Farbwechsel und sanftes Bodenrelief mit Licht von oben links.
    color *= mix(vec3(0.86, 0.94, 0.93), vec3(1.12, 1.06, 0.90), extra.g);
    float slope = texture(uNoise, uv * uNoiseRepeat - vec2(0.012, 0.0)).r - rough.r;
    color *= 1.0 + clamp(slope * 1.5, -0.12, 0.12);

    // Leicht verbogen, damit Wege geschwungen statt entlang der Kacheln laufen.
    vec2 bend = vec2(rough.r - 0.5, rough.a - 0.5) * 0.9 + (fine.rb - 0.5) * 0.22;
    float wear = texture(uWear, uv + bend / uMap).r;
    float trail = smoothstep(0.13, 0.52, wear + ragged * 0.42 * step(0.01, wear));
    if (trail > 0.0) {
      vec3 earth = textureGrad(uPath, detail, ddx, ddy).rgb;
      earth *= 0.80 + 0.26 * smoothstep(0.3, 0.95, wear);
      float rim = trail * (1.0 - trail) * 4.0;
      color = mix(color, earth, trail * 0.94);
      color = mix(color, color * vec3(0.70, 0.66, 0.62), rim * 0.34);
    }

    float wet = cover.r + (fine.g - 0.5) * 0.10 + (rough.g - 0.5) * 0.06;
    float sand = max(smoothstep(0.34, 0.62, cover.g + ragged * 0.7), smoothstep(0.24, 0.40, wet));
    if (sand > 0.0) {
      vec3 shore = textureGrad(uSand, detail, ddx, ddy).rgb;
      shore = mix(shore, shore * vec3(0.72, 0.66, 0.60), smoothstep(0.36, 0.50, wet));
      color = mix(color, shore, sand);
    }

    float soft = max(0.012, fwidth(wet));
    float shoreline = smoothstep(0.5 - soft, 0.5 + soft, wet);
    float shade = 1.0 - smoothstep(0.52, 0.80, cloud.r) * 0.16;
    if (shoreline > 0.0) {
      // Uferkante: Wo direkt oberhalb Land liegt, steht eine kleine Böschung mit Schatten im Wasser.
      float above = texture(uCover, uv - vec2(0.13) / uMap).r;
      float further = texture(uCover, uv - vec2(0.34, 0.20) / uMap).r;
      vec3 lake = water(uv, wet - 0.5, extra.b, 1.0, zoomFade);
      lake = mix(lake, lake * vec3(0.50, 0.58, 0.68), (1.0 - smoothstep(0.38, 0.56, further)) * 0.55);
      vec3 bank = mix(vec3(0.46, 0.33, 0.24), vec3(0.70, 0.55, 0.37), fine.g);
      lake = mix(lake, bank, (1.0 - smoothstep(0.44, 0.52, above + (fine.g - 0.5) * 0.1)) * 0.92);
      color = mix(color, lake, shoreline);
    }
    color = mix(color * vec3(0.80, 0.84, 0.98), color, (shade - 0.84) / 0.16);

    if (city.w > 0.0) {
      float glow = (1.0 - smoothstep(-0.1, 0.0, range)) * smoothstep(-1.5, 0.0, range);
      color = mix(color, cityColor.rgb, glow * (0.16 * city.w + wide * 0.22));
      color = mix(color, borderColor, border * (0.8 * city.w + wide * 0.2));
      // Beim Bauen tritt alles außerhalb des Gebiets zurück, beim Gründen alles schon Vergebene.
      float outer = mix(smoothstep(-0.05, 0.25, focusRange), 1.0 - smoothstep(-0.25, 0.05, range), uFounding) * uFocus;
      color = mix(color, vec3(dot(color, vec3(0.30, 0.55, 0.15))) * vec3(0.62, 0.64, 0.76), outer * 0.55);
      color *= 1.0 + (1.0 - outer) * uFocus * 0.06;
    }
  } else {
    color = SHADE;
  }

  // Nebel: erkundet gedämpft und kühl, verborgen als dunkler, langsam ziehender Dunst.
  float level = clamp(fog + (cloud.g - 0.5) * 0.16 * fog * (1.0 - fog) * 4.0, 0.0, 1.0);
  vec3 grey = vec3(dot(color, vec3(0.30, 0.55, 0.15)));
  vec3 dim = mix(color, grey, 0.42) * vec3(0.50, 0.57, 0.70);
  color = mix(dim, color, smoothstep(0.52, 0.94, level));
  float drift = texture(uNoise, uv * uNoiseRepeat + vec2(uTime * 0.004, -uTime * 0.0055)).a;
  float curl = texture(uNoise, uv * uNoiseRepeat * 2.0 + vec2(-uTime * 0.007, uTime * 0.003) + drift * 0.06).a;
  vec3 mist = mix(vec3(0.075, 0.135, 0.185), vec3(0.20, 0.30, 0.37), smoothstep(0.32, 0.80, drift * 0.6 + curl * 0.4));
  color = mix(mist, color, smoothstep(0.06, 0.46, level));
  if (wide > 0.0) {
    // Fremde Gebiete verrät der Nebel nicht.
    float hidden = (1.0 - smoothstep(0.3, 0.9, level)) * wide * step(-0.5, cityColor.w);
    color = mix(color, cityColor.rgb, (1.0 - smoothstep(-0.1, 0.0, range)) * hidden * 0.12);
    color = mix(color, borderColor, border * hidden * 0.72);
  }
  finalColor = vec4(color, 1.0);
}`;
