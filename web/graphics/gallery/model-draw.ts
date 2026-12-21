import { mat4, vec2, vec3, vec4 } from "gl-matrix";
import { Camera, Viewport } from "web/graphics/camera";
import { createPNGTexture, createTextureArray, createProgram, ShaderProgram } from "web/graphics/gl-util";
import model_vs from "web/graphics/shaders/model.vs.glsl";
import model_fs from "web/graphics/shaders/model.fs.glsl";
import { FrameParams, Scene } from "./gallery-frame";
import { importGLB } from "../glb-import";

interface Geometry {
    vertex: WebGLBuffer;
    index: WebGLBuffer;
    index_count: number;
    vertex_count: number;
}

const TEXTURE_COUNT = 2;

export interface ModelSpec {
    name: string;
    model_file: string;
    color_file: string;
    normal_file: string;
}

interface ModelResource {
    name: string;
    vertex_buffer: WebGLBuffer;
    index_buffer: WebGLBuffer;
    vertex_count: number;
    index_count: number;
    color_texture_index: number;
    normal_texture_index: number;
}

export interface ModelInstance {
    transform: mat4,
    name: string;
}

export class ModelDraw {
    private model_program: ShaderProgram;
    private textures: WebGLTexture | null = null;
    private model_resources = new Map<string, ModelResource>();

    constructor(
        private readonly gl: WebGL2RenderingContext,
        private readonly camera: Camera,
        private readonly viewport: Viewport,
        private readonly model_specs: ModelSpec[]
    ) {
        this.model_program = createProgram(this.gl, {
            vs_source: model_vs,
            fs_source: model_fs,
            attrib: [
                {name: "in_pos", type: gl.FLOAT, size: 3},
                {name: "in_norm", type: gl.FLOAT, size: 3},
                {name: "in_tangent", type: gl.FLOAT, size: 4},
                {name: "in_uv", type: gl.FLOAT, size: 2}
            ],
            uniform: ["texture_index", "textures", "eye_pos", "light_pos", "light_dir", "light_color", "model", "projection", "perspective", "inv_transform"]
        });

        const texture_paths: string[] = [];
        for (const spec of model_specs) {
            texture_paths.push(spec.color_file);
            texture_paths.push(spec.normal_file);
        }

        createTextureArray(gl, texture_paths).then(texture => this.textures = texture);
        Promise.all(model_specs.map(spec => {
            return importGLB(spec.model_file)
        })).then(models => {
            for (let i = 0; i < model_specs.length; i++) {
                const spec = model_specs[i];
                const model = models[i];
                const vertex_buffer = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, vertex_buffer);
                gl.bufferData(gl.ARRAY_BUFFER, model!.vertex_data, gl.STATIC_DRAW);

                const index_buffer = gl.createBuffer();
                gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index_buffer);
                gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model!.index_data, gl.STATIC_DRAW);

                this.model_resources.set(spec.name, {
                    name: spec.name,
                    color_texture_index: i * TEXTURE_COUNT,
                    normal_texture_index: i * TEXTURE_COUNT + 1,
                    vertex_buffer,
                    index_buffer,
                    vertex_count: model!.vertices.length,
                    index_count: model!.indices.length
                })
            }
        })
    }

    public resize() {
        
    }

    public frame(scene: Scene, frame_params: FrameParams) {
        const gl = this.gl;

        if (this.textures === null || this.model_resources.size <= 0) {
            return;
        }
        
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame_params.framebuffer);
        gl.viewport(0, 0, frame_params.viewport.width, frame_params.viewport.height);

        // Need for vertex attribute set??
        const dummy_model = [...this.model_resources.values()][0]
        gl.bindBuffer(gl.ARRAY_BUFFER, dummy_model.vertex_buffer);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, dummy_model.index_buffer);

        this.model_program.use();

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.textures);
        gl.uniform1i(this.model_program.uniforms.texture, 0);

        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        const transform = mat4.mul(mat4.create(), frame_params.perspective, frame_params.projection);
        const inv_transform = mat4.invert(mat4.create(), transform);
        if (inv_transform === null) {
            return;
        }
        
        gl.uniform3fv(this.model_program.uniforms.light_pos, scene.light_pos);
        gl.uniform3fv(this.model_program.uniforms.light_dir, scene.light_dir);
        gl.uniform3fv(this.model_program.uniforms.light_color, scene.light_color);
        gl.uniform3fv(this.model_program.uniforms.eye_pos, scene.eye_pos);

        gl.uniformMatrix4fv(this.model_program.uniforms.projection, false, frame_params.projection);
        gl.uniformMatrix4fv(this.model_program.uniforms.perspective, false, frame_params.perspective);
        gl.uniformMatrix4fv(this.model_program.uniforms.inv_transform, false, inv_transform);

        for (const model_instance of scene.models) {
            const resource = this.model_resources.get(model_instance.name)!;
            
            gl.uniformMatrix4fv(this.model_program.uniforms.model, false, model_instance.transform);
            gl.uniform1f(this.model_program.uniforms.texture_index, resource.color_texture_index);
            gl.bindBuffer(gl.ARRAY_BUFFER, resource.vertex_buffer);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, resource.index_buffer);
            this.model_program.use();
            gl.drawElements(gl.TRIANGLES, resource.index_count, gl.UNSIGNED_SHORT, 0);
        }
    }
}