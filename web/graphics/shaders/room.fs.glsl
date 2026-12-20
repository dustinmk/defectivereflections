#version 300 es

precision highp float;

uniform vec3 light_pos;
uniform vec3 light_dir;
uniform vec3 light_color;
uniform vec3 eye_pos;
uniform vec3 room_dim;

uniform highp sampler2DArray textures;

in vec3 world_pos;
in vec4 position;
in vec3 normal;
in vec3 uv;
in vec4 tangent;
out vec4 outColor;

float dither(vec2 p)
{
    return fract(52.9829189 *
           fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float hash12(vec2 p)
{
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float noise() {
    return (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
}

void main() {
    
    vec3 light_diff = normalize(light_pos - world_pos);
    vec3 view_diff = normalize(eye_pos - world_pos);
    
    vec4 tex_norm_raw = texture(textures, vec3(uv.xy, uv.z * 2.0 + 1.0));
    tex_norm_raw.xy = tex_norm_raw.xy * 2.0 - 1.0;
    vec3 tex_norm = vec3(tex_norm_raw.xy, sqrt(1.0 - dot(tex_norm_raw.xy, tex_norm_raw.xy)));

    vec3 N = normalize(normal);
    vec3 T = normalize(tangent.xyz - N * dot(N, tangent.xyz));
    vec3 B = cross(N, T) * tangent.w;
    mat3 TBN = mat3(T, B, N);
    vec3 final_normal = normalize(TBN * tex_norm);

    vec3 reflect_dir = reflect(-light_diff, final_normal);
    float specular = 0.0 * pow(max(dot(view_diff, reflect_dir), 0.0), 8.0);
    float ambient = 0.5;
    float diffuse = 4.0 * max(dot(light_diff, final_normal), 0.0);
    float dist = 0.3 * length(light_pos - world_pos);
    float falloff = 1.0 / (1.0 + dist * dist);
    float spot = smoothstep(0.1, 0.9, dot(-light_diff, light_dir));
    vec4 color = texture(textures, vec3(uv.xy, uv.z * 2.0));
    
    color.rgb = color.rgb * (ambient + falloff * spot * (diffuse + specular));
    float lum_noise = noise();
    color += lum_noise;

    vec3 d = min(world_pos.xyz - -room_dim.xyz, room_dim.xyz - world_pos.xyz);
    d.y = min(world_pos.y, room_dim.y - world_pos.y);
    d += step(0.5, abs(normalize(normal))) * 1e3;

    float ao_dist = min(min(d.x, d.y), d.z);
    float ao = smoothstep(0.0, 0.6, ao_dist);
    color *= mix(0.65, 1.0, ao);

    outColor = vec4(light_color * color.rgb, 1.0);
    // outColor = vec4(vec3(final_normal + 1.0) * 0.5, 1.0);
}