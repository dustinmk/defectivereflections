#version 300 es

uniform vec4 text_rects[128];

uniform mat4 model;
uniform mat4 perspective;
uniform mat4 projection;

vec2 points[4] = vec2[4](
    vec2(0.0, 1.0),
    vec2(0.0, 0.0),
    vec2(1.0, 1.0),
    vec2(1.0, 0.0)
    
);

out vec2 uv;
out vec3 position;
out vec3 vertex_normal;
out vec3 vertex_tangent;
out vec3 vertex_bitangent;

void main() {
    vec4 text_rect = text_rects[gl_InstanceID];
    vec4 world_pos = vec4(-1.0 + 2.0 * (text_rect.xy + points[gl_VertexID] * text_rect.zw), 0.0, 1.0);
    gl_Position = perspective * projection * model * world_pos;
    position = (model * world_pos).xyz;
    mat3 norm_matrix = inverse(transpose(mat3(model)));
    vertex_normal = normalize(norm_matrix * vec3(0.0, 0.0, 1.0));
    vertex_tangent = normalize(norm_matrix * vec3(1.0, 0.0, 0.0));
    vertex_bitangent = normalize(norm_matrix * vec3(0.0, 1.0, 0.0));
    uv = (gl_Position.xy + 1.0) / 2.0;
}