import { mat4, quat, vec2, vec3, vec4 } from "gl-matrix";
import { createBlankTextureR8, createDepthTexture, createFramebuffer, createProgram, ShaderProgram } from "web/graphics/gl-util";
import glass_text_vs from "web/graphics/shaders/glass-text-transform.vs.glsl";
import glass_text_fs from "web/graphics/shaders/glass-text-transform.fs.glsl";
import sdf_composite_vs from "web/graphics/shaders/sdf-transform.vs.glsl";
import sdf_composite_fs from "web/graphics/shaders/sdf-transform.fs.glsl";
import { FrameParams, Scene } from "./gallery-frame";
import { Viewport } from "web/graphics/camera";
import { computeText, FontAtlas, GlassTextInstance, TextMetrics } from "../compute-text";

// Create rendering pipeline and draw quad to start
// Then load in a mesh
// Then add particles into a series of textures and use a vertex shader to render quads in their position
// Include position, velocity and gravity point, as well as fixed forces from motion or cursor
// Add after effects like trails, glow, regional colour

// This is a really thin and not really re-usable piece of code, specifically for this one purpose. Consider refactoring/
// borrowing from other projects if need more complexity

export interface TextSpec {
    text: string,
    invert: boolean,
    rotation: number,
    position: vec3,
    size: number
}

const TEXT_DATA_UBO_BINDING = 0;
const TEXT_DATA_CHAR_LEN = 256;
const TEXT_DATA_GLYPH_LEN = 256;
const FLOAT_SIZE = 4;
const VEC4_SIZE = 4;

export class GlassText {
    private glass_text_program: ShaderProgram;
    private sdf_composite_program: ShaderProgram;
    private sdf_framebuffer: WebGLFramebuffer;
    private sdf_framebuffer_tex: WebGLTexture;
    private sdf_framebuffer_depth: WebGLTexture;
    private sphere_pos = [0.0, 0.0];
    private sphere_velocity = [0.1, 0.1];
    private text_ubo: WebGLBuffer;

    constructor(private readonly gl: WebGL2RenderingContext, private viewport: Viewport) {
        this.glass_text_program = createProgram(this.gl, {
            vs_source: glass_text_vs,
            fs_source: glass_text_fs,
            attrib: [],
            uniform: ["eye_pos", "light_dir", "model", "projection", "perspective", "sdf_tex", "depth_tex", "scene_tex", "rect", "text_rects", "char_count", "time", "mouse_pos", "resolution"]
        });

        this.sdf_composite_program = createProgram(this.gl, {
            vs_source: sdf_composite_vs,
            fs_source: sdf_composite_fs,
            attrib: [],
            uniform: ["model", "projection", "perspective", "sdf_tex", "scene_tex", "rect", "text_rects", "char_count", "time", "mouse_pos", "resolution"]
        });

        [this.sdf_framebuffer, this.sdf_framebuffer_tex, this.sdf_framebuffer_depth] = this.createSdfFramebuffer(viewport);

        this.text_ubo = gl.createBuffer();
        gl.bindBuffer(gl.UNIFORM_BUFFER, this.text_ubo);
        gl.bufferData(gl.UNIFORM_BUFFER, VEC4_SIZE * FLOAT_SIZE * (TEXT_DATA_CHAR_LEN + TEXT_DATA_GLYPH_LEN), gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    }

    public resize() {
        this.gl.deleteFramebuffer(this.sdf_framebuffer);
        this.gl.deleteTexture(this.sdf_framebuffer_tex);
        this.gl.deleteTexture(this.sdf_framebuffer_depth);
        [this.sdf_framebuffer, this.sdf_framebuffer_tex, this.sdf_framebuffer_depth] = this.createSdfFramebuffer(this.viewport);
    }

    private createSdfFramebuffer(viewport: Viewport) {
        const sdf_framebuffer = createFramebuffer(this.gl);
        const sdf_framebuffer_tex = createBlankTextureR8(this.gl, viewport.width, viewport.height);
        const sdf_framebuffer_depth = createDepthTexture(this.gl, viewport.width, viewport.height);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, sdf_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            sdf_framebuffer_tex,
            0);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.DEPTH_ATTACHMENT,
            this.gl.TEXTURE_2D,
            sdf_framebuffer_depth,
            0);
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }

        return [sdf_framebuffer, sdf_framebuffer_tex, sdf_framebuffer_depth]
    }

    public async frame(scene: Scene, frame_params: FrameParams, font_atlas: FontAtlas | null, text_instances: GlassTextInstance[]) {
        if (font_atlas === null) {
            return;
        }

        const gl = this.gl;

        const text_metrics: TextMetrics[] = [];
        for (let i = 0; i < text_instances.length; i++) {
            text_metrics.push(computeText(font_atlas, [text_instances[i]], frame_params.viewport, true));
        }

        this.sdf_composite_program.use();

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sdf_framebuffer);
        //gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, frame_params.viewport.width, frame_params.viewport.height);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.colorMask(true, true, true, true);
        gl.depthRange(0.0, 1.0);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.clearDepth(1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.blendEquation(gl.MAX);
        gl.blendFunc(gl.ONE, gl.ONE);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, font_atlas.texture);
        gl.uniform1i(this.sdf_composite_program.uniforms.mtsdf_tex, 0);
        
        gl.uniform1f(this.sdf_composite_program.uniforms.time, scene.time);
        gl.uniform2f(this.sdf_composite_program.uniforms.resolution, frame_params.viewport.width, frame_params.viewport.height);

        gl.uniformMatrix4fv(this.sdf_composite_program.uniforms.projection, false, frame_params.projection);
        gl.uniformMatrix4fv(this.sdf_composite_program.uniforms.perspective, false, frame_params.perspective);

        for (let i = 0; i < text_instances.length; i++) {
            const model = text_instances[i].transform || mat4.identity(mat4.create());
            const {char_rects, glyph_rects, char_count} = text_metrics[i];

            gl.uniformMatrix4fv(this.sdf_composite_program.uniforms.model, false, model);
            gl.bindBuffer(gl.UNIFORM_BUFFER, this.text_ubo)
            gl.bufferSubData(gl.UNIFORM_BUFFER, 0, new Float32Array(char_rects.flat()));
            gl.bufferSubData(gl.UNIFORM_BUFFER, VEC4_SIZE * FLOAT_SIZE * TEXT_DATA_CHAR_LEN, new Float32Array(glyph_rects.flat()));
            gl.bindBufferBase(gl.UNIFORM_BUFFER, TEXT_DATA_UBO_BINDING, this.text_ubo);

            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, char_count);
        }
        
        gl.bindBuffer(gl.UNIFORM_BUFFER, null);


        this.glass_text_program.use();

        gl.bindFramebuffer(gl.FRAMEBUFFER, frame_params.framebuffer);
        gl.viewport(0, 0, frame_params.viewport.width, frame_params.viewport.height);

        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.depthRange(0.0, 1.0);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.colorMask(true, true, true, true);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sdf_framebuffer_tex);
        gl.uniform1i(this.glass_text_program.uniforms.sdf_tex, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, frame_params.scene_texture);
        gl.uniform1i(this.glass_text_program.uniforms.scene_tex, 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, frame_params.scene_depth);
        gl.uniform1i(this.glass_text_program.uniforms.depth_tex, 2);
        
        

        gl.uniform2f(this.glass_text_program.uniforms.mouse_pos, this.sphere_pos[0], this.sphere_pos[1]);
        gl.uniform1f(this.glass_text_program.uniforms.time, scene.time);
        gl.uniform2f(this.glass_text_program.uniforms.resolution, frame_params.viewport.width, frame_params.viewport.height);
        gl.uniform3fv(this.glass_text_program.uniforms.light_dir, scene.light_dir);
        gl.uniform3fv(this.glass_text_program.uniforms.eye_pos, scene.eye_pos);

        
        gl.uniformMatrix4fv(this.glass_text_program.uniforms.projection, false, frame_params.projection);
        gl.uniformMatrix4fv(this.glass_text_program.uniforms.perspective, false, frame_params.perspective);

        for (let i = 0; i < text_instances.length; i++) {
            const model = text_instances[i].transform || mat4.identity(mat4.create());
            const {text_rects} = text_metrics[i];

            gl.uniform4fv(this.glass_text_program.uniforms.text_rects, text_rects.flat(), 0, 0);
            gl.uniformMatrix4fv(this.glass_text_program.uniforms.model, false, model);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, text_rects.length);
        }
    }
}

