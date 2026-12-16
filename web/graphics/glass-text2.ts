import { mat4, vec4, vec3, mat3, vec2 } from "gl-matrix";
import { createBlankTexture, createBlankTextureR8, createDepthTexture, createFramebuffer, createIndexedStateTexture, createPNGTexture, createProgram, loadJSONFile, ShaderProgram } from "web/graphics/gl-util";
import glass_text_vs from "web/graphics/shaders/glass-text2.vs.glsl";
import glass_text_fs from "web/graphics/shaders/glass-text2.fs.glsl";
import sdf_composite_vs from "web/graphics/shaders/sdf-composite.vs.glsl";
import sdf_composite_fs from "web/graphics/shaders/sdf-composite.fs.glsl";
import { FrameParams, Viewport } from "web/graphics/graphics";

// Create rendering pipeline and draw quad to start
// Then load in a mesh
// Then add particles into a series of textures and use a vertex shader to render quads in their position
// Include position, velocity and gravity point, as well as fixed forces from motion or cursor
// Add after effects like trails, glow, regional colour

// This is a really thin and not really re-usable piece of code, specifically for this one purpose. Consider refactoring/
// borrowing from other projects if need more complexity

interface Glyph {
    unicode: number;
    advance: number;
    planeBounds: {
        left: number;
        bottom: number;
        right: number;
        top: number;
    },
    atlasBounds: {
        left: number;
        bottom: number;
        right: number;
        top: number;
    }
}


export interface FontAtlasData {
    atlas: {
        type: "string",
        distanceRange: number;
        distanceRangeMiddle: number;
        size: number;
        width: number;
        height: number;
        yOrigin: string;
        grid: {
            cellWidth: number;
            cellheight: number;
            columns: number;
            rows: number;
            originY: number;
        }
    }
    metrics: {
        emSize: number;
        lineHeight: number;
        ascender: number;
        descender: number;
        underlineY: number;
        underlineThickness: number;
    }
    glyphs: Glyph[];
    kerning: {
        unicode1: number;
        unicode2: number;
        advance: number;
    }[];
}

export interface FontAtlas extends FontAtlasData{
    json_path: string;
    image_path: string;
    texture: WebGLTexture;
}

export interface TextLine {
    text: string
    invert: boolean
}

export interface GlassTextInstance {
    em: number;
    top_left?: vec2;
    bottom_center?: vec2;
    bottom_left?: vec2;
    lines: {text: string, invert: boolean}[];
}

const TEXT_DATA_UBO_BINDING = 0
const TEXT_DATA_CHAR_LEN = 256;
const TEXT_DATA_GLYPH_LEN = 256;
const FLOAT_SIZE = 4
const VEC4_SIZE = 4
export class GlassText2 {
    private glass_text_program: ShaderProgram;
    private sdf_composite_program: ShaderProgram;
    private sdf_framebuffer: WebGLFramebuffer;
    private sdf_framebuffer_tex: WebGLTexture;
    private sdf_framebuffer_depth: WebGLTexture;
    private sphere_pos = [0.0, 0.0];
    private sphere_velocity = [0.1, 0.1];
    private text_ubo: WebGLBuffer;

    constructor(private readonly gl: WebGL2RenderingContext, viewport: Viewport) {
        this.glass_text_program = createProgram(this.gl, {
            vs_source: glass_text_vs,
            fs_source: glass_text_fs,
            attrib: [],
            uniform: ["mtsdf_tex", "scene_tex", "rect", "text_rects", "char_count", "time", "mouse_pos", "resolution"]
        });

        this.sdf_composite_program = createProgram(this.gl, {
            vs_source: sdf_composite_vs,
            fs_source: sdf_composite_fs,
            attrib: [],
            uniform: ["mtsdf_tex", "scene_tex", "rect", "text_rects", "char_count", "time", "mouse_pos", "resolution"]
        });

        [this.sdf_framebuffer, this.sdf_framebuffer_tex, this.sdf_framebuffer_depth] = this.createSdfFramebuffer(viewport);

        this.text_ubo = gl.createBuffer();
        gl.bindBuffer(gl.UNIFORM_BUFFER, this.text_ubo);
        gl.bufferData(gl.UNIFORM_BUFFER, VEC4_SIZE * FLOAT_SIZE * (TEXT_DATA_CHAR_LEN + TEXT_DATA_GLYPH_LEN), gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    }

    public resize(viewport: Viewport) {
        [this.sdf_framebuffer, this.sdf_framebuffer_tex, this.sdf_framebuffer_depth] = this.createSdfFramebuffer(viewport);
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

    public async frame(frame_params: FrameParams, font_atlas: FontAtlas | null, text_instances: GlassTextInstance[]) {
        if (font_atlas === null) {
            return;
        }

        const gl = this.gl;

        const {glyph_rects, char_rects, text_rects, char_count} = computeText(font_atlas, text_instances, frame_params.viewport);

        this.sdf_composite_program.use();

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sdf_framebuffer);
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
        
        gl.uniform1f(this.sdf_composite_program.uniforms.time, frame_params.now / 1000.0);
        gl.uniform2f(this.sdf_composite_program.uniforms.resolution, frame_params.viewport.width, frame_params.viewport.height);

        const text_data = new Float32Array([...char_rects.flat(), ...glyph_rects.flat()]);
        gl.bindBuffer(gl.UNIFORM_BUFFER, this.text_ubo)
        gl.bufferSubData(gl.UNIFORM_BUFFER, 0, new Float32Array(char_rects.flat()));
        gl.bufferSubData(gl.UNIFORM_BUFFER, VEC4_SIZE * FLOAT_SIZE * TEXT_DATA_CHAR_LEN, new Float32Array(glyph_rects.flat()));
        gl.bindBufferBase(gl.UNIFORM_BUFFER, TEXT_DATA_UBO_BINDING, this.text_ubo);

        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, char_count);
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
        gl.bindTexture(gl.TEXTURE_2D, frame_params.depth_texture);
        gl.uniform1i(this.glass_text_program.uniforms.depth_tex, 2);

        vec2.scaleAndAdd(this.sphere_pos, this.sphere_pos, this.sphere_velocity, frame_params.dt);
        if (this.sphere_pos[0] > 1.0)
            this.sphere_velocity[0] *= -1.0;
        if (this.sphere_pos[1] > 1.0)
            this.sphere_velocity[1] *= -1.0
        if (this.sphere_pos[0] < -1.0)
            this.sphere_velocity[0] *= -1.0
        if (this.sphere_pos[1] < -1.0)
            this.sphere_velocity[1] *= -1.0

        const sphere_dist = vec2.dist(this.sphere_pos, frame_params.mouse_pos);
        
        const apsect_ratio = frame_params.viewport.width / frame_params.viewport.height
        const sphere_dir = vec2.sub(vec2.create(), this.sphere_pos, frame_params.mouse_pos);
        vec2.normalize(sphere_dir, sphere_dir);
        vec2.scaleAndAdd(this.sphere_velocity, this.sphere_velocity, sphere_dir, Math.min(0.003, Math.max(-0.003, -0.003 * sphere_dist * sphere_dist)))
        vec2.scaleAndAdd(this.sphere_velocity, this.sphere_velocity, this.sphere_velocity, -0.001)
        this.sphere_velocity = [Math.min(0.1, Math.max(-0.1, this.sphere_velocity[0])), Math.min(0.1, Math.max(-0.1, this.sphere_velocity[1]))]
        //text_rects.push([0.5 * (1.0 + this.sphere_pos[0] - 0.05), 0.5 * (1.0 + this.sphere_pos[1] - (0.05 * frame_params.viewport.width / frame_params.viewport.height)), 0.1 , 0.1 * frame_params.viewport.width / frame_params.viewport.height]);
        text_rects.push([
            0.5 * (1.0 + this.sphere_pos[0]) - 0.05 / apsect_ratio,
            0.5 * (1.0 + this.sphere_pos[1]) - 0.05,
            0.1 / apsect_ratio,
            0.1]);
        
        gl.uniform4fv(this.glass_text_program.uniforms.text_rects, text_rects.flat(), 0, 0);

        
        gl.uniform2f(this.glass_text_program.uniforms.mouse_pos, this.sphere_pos[0], this.sphere_pos[1]);
        gl.uniform1f(this.glass_text_program.uniforms.time, frame_params.now / 1000.0);
        gl.uniform2f(this.glass_text_program.uniforms.resolution, frame_params.viewport.width, frame_params.viewport.height);

        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, text_rects.length);
    }
}

export interface TextMetrics {
    glyph_rects: number[][],
    char_rects: number[][],
    text_rects: number[][],
    char_count: number
}

export function computeText(font_atlas: FontAtlas, text_instances: GlassTextInstance[], viewport: Viewport): TextMetrics {
    if (!font_atlas) {
        return {
            glyph_rects: [],
            char_rects: [],
            text_rects: [],
            char_count: 0
        }
    }

    const glyph_rects: number[][] = [];
    const char_rects: number[][] = [];
    const text_rects: number[][] = [];
    let max_height: number = 0;

    const glyph_map = new Map<number, Glyph>();
    for (const glyph of font_atlas.glyphs) {
        glyph_map.set(glyph.unicode, glyph);
        const height = glyph.planeBounds.top - glyph.planeBounds.bottom;
        max_height = Math.max(max_height, height);
    }

    const kerning_map = new Map<number, Map<number, number>>();
    for (const kerning of font_atlas.kerning) {
        if (!kerning_map.has(kerning.unicode1)) {
            kerning_map.set(kerning.unicode1, new Map());
        }

        const advance_map = kerning_map.get(kerning.unicode1);
        advance_map?.set(kerning.unicode2, kerning.advance);
    }

    let char_count = 0;

    for (const text_instance of text_instances) {
        let h_cursor = 0;
        let v_cursor = 0;
        const em = [
            text_instance.em * 16 / viewport.width,
            text_instance.em * 16 / viewport.height / max_height
            //text_instance.em / max_height,
        ];
        let line_widths: number[] = [];
        let total_height = 0;
        let total_width = 0;

        const text_lines = text_instance.lines;

        for (const line of text_lines) {
            const text = line.text;

            let line_width = 0;
            for (let i = 0; i < text.length; i++) {
                const char = text[i];
                const char_code = char.charCodeAt(0);
                const glyph = glyph_map.get(char_code);
                if (!glyph) {
                    h_cursor += 0.25 * em[0];
                    continue;
                }

                if (i > 0) {
                    const advance_map = kerning_map.get(text.charCodeAt(i - 1));
                    if (advance_map !== undefined) {
                        const advance = advance_map.get(text.charCodeAt(i));
                        if (advance !== undefined) {
                            h_cursor += em[0] * advance;
                        }
                    }
                }

                const x = h_cursor + (em[0] * glyph.planeBounds.left);
                const w = (h_cursor + (em[0] * glyph.planeBounds.right)) - x;
                h_cursor += em[0] * glyph.advance;
                line_width = h_cursor;
            }
            line_widths.push(line_width);
            total_width = Math.max(total_width, line_width);
            v_cursor -= em[1] / max_height * (1 + font_atlas.metrics.lineHeight);
            h_cursor = 0;
        }

        total_height = text_lines.length * (em[1] * max_height * (1 + font_atlas.metrics.lineHeight));

        let top_left: vec2 = [0.0, 0.0];
        if (text_instance.top_left) {
            top_left = text_instance.top_left;
        }
        else if (text_instance.bottom_center) {
            top_left = [
                text_instance.bottom_center[0] - (total_width / 2.0),
                text_instance.bottom_center[1] + total_height
            ];
        } else if (text_instance.bottom_left) {
            top_left = [
                text_instance.bottom_left[0],
                text_instance.bottom_left[1] + total_height
            ]
        }

        text_rects.push([top_left[0] - 0.005, top_left[1] - total_height - 0.005, total_width + 0.01, total_height + 0.01]);

        h_cursor = top_left[0];
        //v_cursor = top_left[1] - em[1] * max_height * (1 + this.font_atlas.metrics.lineHeight);
        v_cursor = top_left[1] - em[1] * max_height * (1 + font_atlas.metrics.lineHeight);
        for (let line_index = 0; line_index < text_lines.length; line_index++) {
            const line = text_lines[line_index];
            const text = line.text;
            const line_width = line_widths[line_index];
            const line_offset = (total_width - line_width) / 2.0;

            if (!line.invert) {
                h_cursor = top_left[0] + line_offset;
            } else {
                h_cursor = top_left[0] + total_width - line_offset
            }

            const text_dir = line.invert ? -1.0 : 1.0;
            
            for (let i = 0; i < text.length; i++) {
                const char = text[i];
                const char_code = char.charCodeAt(0);
                const glyph = glyph_map.get(char_code);
                if (!glyph) {
                    h_cursor += text_dir * 0.25 * em[0];
                    continue;
                }

                char_count += 1;

                if (i > 0) {
                    const advance_map = kerning_map.get(text.charCodeAt(i - 1));
                    if (advance_map !== undefined) {
                        const advance = advance_map.get(text.charCodeAt(i));
                        if (advance !== undefined) {
                            h_cursor += text_dir * em[0] * advance;
                        }
                    }
                }

                if (!line.invert) {
                    const x = h_cursor + (em[0] * glyph.planeBounds.left);
                    const y = v_cursor + (em[1] * glyph.planeBounds.bottom);
                    const w = ((h_cursor + (em[0] * glyph.planeBounds.right)) - x);
                    const h = (v_cursor + (em[1] * glyph.planeBounds.top)) - y;
                    char_rects.push([
                        x,
                        y,
                        w,
                        h,
                    ]);
                } else {
                    const x = h_cursor - (em[0] * glyph.planeBounds.left);
                    const y = v_cursor + (em[1] * glyph.planeBounds.bottom);
                    const w = (h_cursor - (em[0] * glyph.planeBounds.right)) - x;
                    const h = (v_cursor + (em[1] * glyph.planeBounds.top)) - y;
                    char_rects.push([
                        x,
                        y,
                        w,
                        h,
                    ]);
                }

                h_cursor += text_dir * em[0] * glyph.advance;

                if (!line.invert) {
                    glyph_rects.push([
                        glyph.atlasBounds.left / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.bottom / font_atlas.atlas.height,
                        glyph.atlasBounds.right / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.top / font_atlas.atlas.height,
                    ]);
                } else {
                    glyph_rects.push([
                        glyph.atlasBounds.left / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.top / font_atlas.atlas.height,
                        glyph.atlasBounds.right / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.bottom / font_atlas.atlas.height
                    ]);
                }
            }

            v_cursor -= em[1] * (1 + font_atlas.metrics.lineHeight);
            h_cursor = 0;
        }
    }

    return {
        glyph_rects,
        char_rects,
        text_rects,
        char_count
    }
}
