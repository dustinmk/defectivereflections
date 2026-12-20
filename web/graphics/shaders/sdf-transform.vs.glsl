#version 300 es

layout(std140) uniform Text {
    vec4 char_rects[256];
    vec4 glyph_rects[256];
};

vec2 points[4] = vec2[4](
    vec2(0.0, 1.0),
    vec2(0.0, 0.0),
    vec2(1.0, 1.0),
    vec2(1.0, 0.0)
);

uniform mat4 model;
uniform mat4 perspective;
uniform mat4 projection;

out vec2 uv;
out vec2 position;
out vec4 glyph_rect;

void main() {
    vec4 char_rect = char_rects[gl_InstanceID];

    vec2 pos = vec2(((char_rect.xy + (points[gl_VertexID] * vec2(char_rect.z, 2.0 * char_rect.w))) * 2.0) - 1.0);
    gl_Position = perspective * projection * model * vec4(pos, 0.0, 1.0);
    position = pos;
    uv = points[gl_VertexID].xy;
    glyph_rect = glyph_rects[gl_InstanceID];
}