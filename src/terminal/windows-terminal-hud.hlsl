{{banner}}
// Regalia HUD for Windows Terminal: a pixel shader drawn over the terminal at the window's real size.
//   notched violet frame + cyan corner brackets, a faint grid with tick marks, violet glow along the
//   edges, a soft halo around colored text, light scanlines. Same look as the Kali wallpaper.
//
// install.ps1 -WindowsTerminalHud adds "Regalia HUD" profiles that use it. For any other profile, add
//   "experimental.pixelShaderPath": "C:\\path\\to\\regalia-theme\\terminal\\emulators\\windows-terminal-hud.hlsl"
// plus "padding": "12, 10" for a plain margin around the frame. Open a new tab after editing this file.
//
// Switches: 1 = on, 0 = off.
#define RG_FRAME      1   // notched frame + corner brackets
#define RG_GRID       1   // 48px grid with tick marks, behind the text only
#define RG_EDGE_GLOW  1   // violet glow along the window edges
#define RG_TEXT_GLOW  1   // soft halo around colored text (white text stays crisp)
#define RG_SCANLINES  1   // very light horizontal scanlines
#define RG_SWEEP      0   // a slow scan band moving down. Animated: Windows Terminal then redraws
                          // every frame, so it costs GPU time even when nothing changes.

// Text inset, in pixels at 100% scale. Windows Terminal puts the profile's "padding" OUTSIDE the area
// this shader draws on, so the first row and column of text always start right at the frame. These
// move the text inward to leave a gap. The cost: mouse clicks and selection land this many pixels
// off what you see, and the same amount is hidden at the right and bottom edges (usually spare space).
// Set both to 0 for text exactly where Windows Terminal puts it.
#define RG_INSET_X    4
#define RG_INSET_Y    4

Texture2D shaderTexture;
SamplerState samplerState;

// Filled in by Windows Terminal
cbuffer PixelShaderSettings
{
    float  Time;        // seconds
    float  Scale;       // display scale (1.0 at 100%, 1.5 at 150%)
    float2 Resolution;  // pixels
    float4 Background;  // the profile's background color
};

static const float3 VIOLET = {{violet.f3}};
static const float3 CYAN   = {{cyan.f3}};
static const float3 STEEL  = {{steel.f3}};

// distance from p to the segment a-b
float segDist(float2 p, float2 a, float2 b)
{
    float2 pa = p - a;
    float2 ba = b - a;
    float h = saturate(dot(pa, ba) / dot(ba, ba));
    return length(pa - ba * h);
}

// 1 on a line of width w (pixels), fading to 0 over one more pixel
float stroke(float d, float w)
{
    return 1.0 - smoothstep(w * 0.5, w * 0.5 + 1.0, d);
}

float4 main(float4 pos : SV_POSITION, float2 tex : TEXCOORD) : SV_TARGET
{
    float2 px = tex * Resolution;
    float W = Resolution.x;
    float H = Resolution.y;
    float s = max(Scale, 1.0);

    // where to read the text from: whole pixels up and left, so glyphs stay sharp
    float2 shift = round(float2(RG_INSET_X, RG_INSET_Y) * s);
    float2 src = (px - shift) / Resolution;
    float4 color = shaderTexture.Sample(samplerState, src);
    if (src.x < 0.0 || src.y < 0.0) color = float4(Background.rgb, color.a);
    float3 rgb = color.rgb;

    // 1 where the pixel is plain background, 0 on text, cursor and selection
    float bg = 1.0 - smoothstep(0.03, 0.12, distance(color.rgb, Background.rgb));

#if RG_TEXT_GLOW
    float2 r = 2.5 * s / Resolution;
    float3 halo = shaderTexture.Sample(samplerState, src + float2(r.x, 0.0)).rgb
                + shaderTexture.Sample(samplerState, src - float2(r.x, 0.0)).rgb
                + shaderTexture.Sample(samplerState, src + float2(0.0, r.y)).rgb
                + shaderTexture.Sample(samplerState, src - float2(0.0, r.y)).rgb
                + shaderTexture.Sample(samplerState, src + r * 0.7071).rgb
                + shaderTexture.Sample(samplerState, src - r * 0.7071).rgb
                + shaderTexture.Sample(samplerState, src + float2(r.x, -r.y) * 0.7071).rgb
                + shaderTexture.Sample(samplerState, src + float2(-r.x, r.y) * 0.7071).rgb;
    halo = max(halo / 8.0 - Background.rgb, 0.0);
    // colored text glows, white and grey text stays crisp
    float sat = max(halo.r, max(halo.g, halo.b)) - min(halo.r, min(halo.g, halo.b));
    rgb += halo * saturate(sat * 3.0) * 0.55 * bg;
#endif

#if RG_GRID
    float cell = 48.0 * s;
    float2 g = abs(frac(px / cell + 0.5) - 0.5) * cell;          // distance to the nearest grid lines
    rgb = lerp(rgb, STEEL, max(stroke(g.x, s), stroke(g.y, s)) * 0.14 * bg);
    float big = cell * 4.0;
    float2 t = abs(frac(px / big + 0.5) - 0.5) * big;            // distance to the nearest tick mark
    float tick = max(stroke(t.x, 1.5 * s) * step(t.y, 7.0 * s), stroke(t.y, 1.5 * s) * step(t.x, 7.0 * s));
    rgb = lerp(rgb, STEEL * 1.7, tick * 0.6 * bg);
#endif

#if RG_EDGE_GLOW
    float edge = min(min(px.x, W - px.x), min(px.y, H - px.y));
    rgb += VIOLET * exp(-edge / (30.0 * s)) * 0.10 * bg;
#endif

#if RG_FRAME
    // The frame runs along the very edge of the drawing area (see RG_INSET_X above for why).
    float m = 0.5 + 0.5 * s;  // frame line centre: a 1px line on the outermost pixel
    float n = 12.0 * s;       // corner cut, top-right and bottom-left
    float2 A = float2(m, m);
    float2 B = float2(W - m - n, m);
    float2 C = float2(W - m, m + n);
    float2 D = float2(W - m, H - m);
    float2 E = float2(m + n, H - m);
    float2 F = float2(m, H - m - n);
    // the two cut corners read as a darker bezel
    float outside = max(step(W - 2.0 * m - n, px.x - px.y), step(H - 2.0 * m - n, px.y - px.x));
    rgb *= 1.0 - 0.45 * outside;
    float d = min(min(segDist(px, A, B), segDist(px, B, C)),
                  min(min(segDist(px, C, D), segDist(px, D, E)), min(segDist(px, E, F), segDist(px, F, A))));
    rgb = lerp(rgb, VIOLET, stroke(d, s) * 0.55);
    float L = 40.0 * s;
    float k = s;              // bracket centre: a 2px bracket flush with the edge
    float2 P = float2(k, k);
    float2 Q = float2(W - k, H - k);
    float br = min(min(segDist(px, P, float2(k + L, k)), segDist(px, P, float2(k, k + L))),
                   min(segDist(px, Q, float2(W - k - L, H - k)), segDist(px, Q, float2(W - k, H - k - L))));
    rgb = lerp(rgb, CYAN, stroke(br, 2.0 * s));
#endif

#if RG_SCANLINES
    rgb *= 1.0 - 0.035 * (0.5 + 0.5 * sin(px.y * 6.2832 / (3.0 * s)));
#endif

#if RG_SWEEP
    float y = frac(Time / 8.0) * (H + 240.0 * s) - 120.0 * s;
    rgb += VIOLET * exp(-abs(px.y - y) / (26.0 * s)) * 0.06;
#endif

    return float4(rgb, color.a);
}
