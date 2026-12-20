import { mat4, vec3 } from "gl-matrix";
import { FontAtlas, GlassTextInstance } from "../compute-text";
import { Viewport } from "web/graphics/camera";

export interface FrameParams {
    read_index: number;
    write_index: number;
    frame_index: number;
    dt: number;
    now: number;
    eye_pos: vec3;
    eye_dir: vec3;
    projection: mat4;
    perspective: mat4;
    viewport: Viewport;
    framebuffer: WebGLFramebuffer | null;
    depth_texture: WebGLTexture | null;
    scene_texture: WebGLTexture | null;
    mouse_pos: [number, number];
}
export interface DrawQueue {
    mouse_pos: [number, number],
    particle_field: {assets: {path: string, scale: vec3, translate: vec3}[], highlighted_asset_index: number | null, mouse_ray: [vec3, vec3]},
    font_atlas: FontAtlas | null,
    glass_text: GlassTextInstance[]
}