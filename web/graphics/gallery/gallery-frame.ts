import { mat4, vec3 } from "gl-matrix";
import { Viewport } from "web/graphics/camera";
import { ModelInstance } from "./model-draw";
import { PaintingInstance } from "./painting-draw";


export interface FrameParams {
    projection: mat4;
    perspective: mat4;
    viewport: Viewport;
    framebuffer: WebGLFramebuffer | null;
    scene_texture: WebGLTexture | null;
    scene_depth: WebGLTexture | null;
}

export interface Scene {
    light_dir: vec3;
    light_pos: vec3;
    light_color: vec3;
    eye_pos: vec3;
    models: ModelInstance[];
    paintings: PaintingInstance[];
    intersected_painting: number | null;
    time: number;
    dt: number;
}