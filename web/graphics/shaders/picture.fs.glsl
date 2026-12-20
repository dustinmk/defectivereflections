#version 300 es

precision highp float;

uniform vec3 light_pos;
uniform vec3 light_dir;
uniform vec3 light_color;
uniform vec3 eye_pos;
uniform float texture_index;
uniform float highlight;

uniform highp sampler2DArray textures;

in vec3 world_pos;
in vec3 normal;
in vec2 uv;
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

    vec3 final_normal = normal;

    vec3 reflect_dir = reflect(-light_diff, final_normal);
    float specular = 10.0 * pow(max(dot(view_diff, reflect_dir), 0.0), 32.0);
    float ambient = 0.5;
    float diffuse = 4.0 * max(dot(light_diff, final_normal), 0.0);
    float dist = 0.3 * length(light_pos - world_pos);
    float falloff = 1.0 / (1.0 + dist * dist);
    float spot = smoothstep(0.1, 0.9, dot(-light_diff, light_dir));
    // vec4 color = vec4(1.0, 1.0, 1.0, 1.0);
    vec4 color = texture(textures, vec3(uv.xy, texture_index));
    
    color.rgb = color.rgb * (ambient + falloff * spot * (diffuse + specular));
    float lum_noise = noise();
    color += lum_noise;
    color.rgb = mix(color.rgb, vec3(1.0, 1.0, 1.0), 0.4 * highlight);

    outColor = vec4(light_color * color.rgb, 1.0);
    //outColor = vec4(vec3(final_normal + 1.0) * 0.5, 1.0);
}