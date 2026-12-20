#version 300 es

uniform mat4 model;
uniform mat4 projection;
uniform mat4 perspective;
uniform float time;
uniform float ripple_amplitude;

in vec3 in_pos;
in vec3 in_norm;
in vec4 in_tangent;
in vec2 in_uv;

out vec3 normal;
out vec3 world_pos;
out vec2 uv;
out vec4 tangent;

void main() {
    uv = in_uv;
    normal = normalize(mat3(model) * in_norm);
    tangent = in_tangent;
    world_pos = (model * vec4(in_pos, 1.0)).xyz;
    gl_Position = perspective * projection * model * vec4(in_pos, 1.0);
}