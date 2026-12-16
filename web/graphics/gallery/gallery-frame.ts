import { mat4, vec3 } from "gl-matrix";
import { Viewport } from "web/graphics/camera";


export interface FrameParams {
    projection: mat4;
    perspective: mat4;
    viewport: Viewport;
}

export interface Scene {
    light_dir: vec3;
    light_pos: vec3;
    light_color: vec3;
    eye_pos: vec3;
}