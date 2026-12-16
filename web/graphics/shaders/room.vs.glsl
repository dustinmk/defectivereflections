#version 300 es

uniform mat4 projection;
uniform mat4 perspective;

in vec3 in_pos;
in vec2 in_norm;
in vec3 in_uv;
in vec4 in_tangent;

out vec3 normal;
out vec3 world_pos;
out vec4 tangent;
out vec3 uv;

void main() {
    world_pos = in_pos;
    normal = vec3(in_norm.xy, sqrt(max(0.0, 1.0 - dot(in_norm, in_norm))));
    tangent = in_tangent;
    uv = in_uv;
    gl_Position = perspective * projection * vec4(in_pos.xyz, 1.0);
}