package expo.modules.liquidglass

/**
 * The rim of a thick pane of glass (AGSL, runs on the GPU). In the middle
 * the page shows through as it is; near the edge the surface curves, so
 * light bends inwards, splits a little into colours, and a bright line runs
 * along the side the light comes from.
 */
object GlassShader {
  const val SOURCE = """
uniform shader content;
uniform float2 size;
uniform float pad;
uniform float corner;
uniform float bevel;
uniform float bend;
uniform float unit;
uniform float glow;
layout(color) uniform half4 tint;

float edge(float2 p) {
  float2 q = abs(p) - size * 0.5 + corner;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - corner;
}

half4 main(float2 xy) {
  float2 p = xy - pad - size * 0.5;
  float d = edge(p);

  if (d > 0.5) {
    return half4(0.0);
  }

  float2 slope = float2(
    edge(p + float2(1.0, 0.0)) - edge(p - float2(1.0, 0.0)),
    edge(p + float2(0.0, 1.0)) - edge(p - float2(0.0, 1.0)));
  float2 n = slope / max(length(slope), 0.0001);

  // 0 on the flat middle, 1 at the very edge.
  float t = clamp(1.0 + d / bevel, 0.0, 1.0);
  float curve = pow(t, 1.4);
  float2 shift = -n * curve * bend;

  half4 middle = content.eval(xy + shift);
  half3 color = middle.rgb;

  if (curve > 0.01) {
    color.r = content.eval(xy + shift * 1.05).r;
    color.b = content.eval(xy + shift * 0.95).b;
  }

  color = mix(color, tint.rgb, tint.a);

  float facing = dot(n, float2(-0.55, -0.835));
  float line = smoothstep(-1.5 * unit, -0.7 * unit, d);
  float bright = line * (0.34 + 0.46 * facing * facing);
  float sheen = pow(t, 5.0) * (0.05 + 0.09 * max(facing, 0.0));
  float shade = t * t * t * max(-facing, 0.0) * 0.08;
  color = color * half(1.0 - shade) + half3((bright + sheen) * glow);

  float cover = clamp(0.5 - d, 0.0, 1.0);
  return half4(clamp(color, half3(0.0), half3(1.0)) * half(cover), half(cover));
}
"""
}
