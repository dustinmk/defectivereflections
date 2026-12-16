#version 300 es

uniform mat4 model;
uniform mat4 projection;
uniform mat4 perspective;
uniform float time;
uniform float ripple_amplitude;

in vec3 in_pos;
in vec2 in_uv;

out vec3 normal;
out vec3 world_pos;
out vec2 uv;

void main() {
    float k = 6.0;
    float m = 40.0;
    float a = 2.0 * ripple_amplitude;

    uv = in_uv;
    float d = max(0.00001, length(in_pos.xy));
    float slope = a * -1.0 * exp(-k * d) * (k * cos(m * d + time) + m * sin(m * d + time));
    vec3 displacement = a * vec3(0.0, 0.0, exp(-k * d) * cos(m * d + time));
    vec3 ripple_normal = normalize(vec3(-slope * in_pos.x / d, -slope * in_pos.y / d, 1.0));

    normal = normalize(transpose(inverse(mat3(model))) * ripple_normal).xyz;
    world_pos = (model * vec4(in_pos + displacement, 1.0)).xyz;
    gl_Position = perspective * projection * model * vec4(in_pos + displacement, 1.0);
}