import { mat4, quat, vec2, vec3, vec4 } from "gl-matrix";
import { Camera, Viewport } from "web/graphics/camera";
import { createPNGTexture, createTextureArray, createProgram, ShaderProgram } from "web/graphics/gl-util";
import picture_vs from "web/graphics/shaders/picture.vs.glsl";
import picture_ps from "web/graphics/shaders/picture.fs.glsl";
import { FrameParams, Scene } from "./gallery-frame";

interface Geometry {
    vertex: WebGLBuffer;
    index: WebGLBuffer;
    index_count: number;
    vertex_count: number;
}

const TEXTURE_INDEX = {
    CEILING: 0,
    WALL: 1,
    WOOD: 2
}

const TEXTURE_COUNT = 2;

const offsets = [
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random(),
]

export class PaintingDraw {
    private picture_geometry: Geometry;
    private picture_program: ShaderProgram;
    private picture_textures: WebGLTexture | null = null;

    constructor(
        private readonly gl: WebGL2RenderingContext,
        private readonly camera: Camera,
        private readonly viewport: Viewport
    ) {
        this.picture_program = createProgram(this.gl, {
            vs_source: picture_vs,
            fs_source: picture_ps,
            attrib: [
                {name: "in_pos", type: gl.FLOAT, size: 3},
                {name: "in_uv", type: gl.FLOAT, size: 2}
            ],
            uniform: ["texture_index", "ripple_amplitude", "time", "textures", "eye_pos", "light_pos", "light_dir", "light_color", "model", "projection", "perspective"]
        });

        this.picture_geometry = this.createPictureGeometry();

        createTextureArray(gl, [
            "assets/painting-book.png",
            "assets/painting-computer.png",
            "assets/painting-cube.png",
            "assets/painting-magnifier.png",
            "assets/painting-mirror.png",
            "assets/painting-music.png",
        ]).then(texture => this.picture_textures = texture)
    }

    private createPictureGeometry() {
        const gl = this.gl;

        const width = 1.0;
        const height = 1.0 * width;
        const resolution = 64;
        const triangle_size = width / resolution;

        // Center of forward room's floor at (0, 0, 0)
        // Extend room backwards double to account for overdraw

        const vertices: number[] = [];
        const indices: number[] = [];

        for (let y = 0; y <= height / triangle_size; y++) {
            for (let x = 0; x <= width / triangle_size; x++) {
                vertices.push(
                    x * triangle_size - width * 0.5,
                    y * triangle_size - height * 0.5,
                    0,
                    x / resolution,
                    1.0 - y / resolution
                );
            }
        }

        const stride = width / triangle_size + 1;
        for (let y = 0; y < height / triangle_size; y++) {
            for (let x = 0; x < width / triangle_size; x++) {
                const v0 = x +       y * stride;
                const v1 = x + 1 +   y * stride;
                const v2 = x +      (y + 1) * stride;
                const v3 = x + 1 +  (y + 1) * stride;
                indices.push(
                    v0, v2, v1,
                    v2, v3, v1
                );
            }
        }

        const vertex = gl.createBuffer();
        const index = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

        return {
            vertex,
            index,
            index_count: indices.length,
            vertex_count: vertices.length
        } as Geometry;
    }

    public frame(scene: Scene, frame_params: FrameParams) {
        const gl = this.gl;

        const offsets = [
            Math.random(),
            Math.random(),
            Math.random(),
            Math.random(),
            Math.random(),
            Math.random(),
        ]

        const models = [
            mat4.fromRotationTranslationScaleOrigin(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, 90.0, 0.0),
                vec4.fromValues(-3.9, 3.0, 0.0, 1.0),
                vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                vec4.fromValues(0.0, 0.0, 0.0, 1.0)
            ),

            mat4.fromRotationTranslationScaleOrigin(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, 90.0, 0.0),
                vec4.fromValues(-3.9, 3.0, -4.0, 1.0),
                vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                vec4.fromValues(0.0, 0.0, 0.0, 1.0)
            ),

            mat4.fromRotationTranslationScaleOrigin(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, 0.0, 0.0),
                vec4.fromValues(-2.0, 3.0, -5.9, 1.0),
                vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                vec4.fromValues(0.0, 0.0, 0.0, 1.0)
            ),

            mat4.fromRotationTranslationScaleOrigin(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, 0.0, 0.0),
                vec4.fromValues(2.0, 3.0, -5.9, 1.0),
                vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                vec4.fromValues(0.0, 0.0, 0.0, 1.0)
            ),

            mat4.fromRotationTranslationScaleOrigin(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, -90.0, 0.0),
                vec4.fromValues(3.9, 3.0, -4.0, 1.0),
                vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                vec4.fromValues(0.0, 0.0, 0.0, 1.0)
            ),

            mat4.fromRotationTranslationScaleOrigin(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, -90.0, 0.0),
                vec4.fromValues(3.9, 3.0, 0.0, 1.0),
                vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                vec4.fromValues(0.0, 0.0, 0.0, 1.0)
            ),
        ]

        if (this.picture_textures === null) {
            return;
        }

        gl.enable(gl.DEPTH_TEST)

        gl.bindFramebuffer(gl.FRAMEBUFFER, frame_params.framebuffer);
        gl.viewport(0, 0, frame_params.viewport.width, frame_params.viewport.height);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.picture_geometry.vertex);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.picture_geometry.index);

        this.picture_program.use();

        const transform = mat4.mul(mat4.create(), frame_params.perspective, frame_params.projection);
        const inv_transform = mat4.invert(mat4.create(), transform);
        if (inv_transform === null) {
            return;
        }
        
        gl.uniform1f(this.picture_program.uniforms.time, performance.now() / 1000.0);
        
        gl.uniform3fv(this.picture_program.uniforms.light_pos, scene.light_pos);
        gl.uniform3fv(this.picture_program.uniforms.light_dir, scene.light_dir);
        gl.uniform3fv(this.picture_program.uniforms.light_color, scene.light_color);
        gl.uniform3fv(this.picture_program.uniforms.eye_pos, scene.eye_pos);

        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.picture_textures);
        gl.uniform1i(this.picture_program.uniforms.textures, 0);

        gl.uniformMatrix4fv(this.picture_program.uniforms.projection, false, frame_params.projection);
        gl.uniformMatrix4fv(this.picture_program.uniforms.perspective, false, frame_params.perspective);

        for (let i = 0; i < models.length; i++) {
            const model = models[i];

            gl.uniformMatrix4fv(this.picture_program.uniforms.model, false, model);
            gl.uniform1f(this.picture_program.uniforms.texture_index, (Math.floor(0.1 * (performance.now() / 1000.0) + i) % 6));
            gl.uniform1f(this.picture_program.uniforms.ripple_amplitude, 0.05 * (Math.cos((4.0 * offsets[i] + 0.5) * 0.0001* performance.now() / 1000.0) + 1.0));

            gl.drawElements(gl.TRIANGLES, this.picture_geometry.index_count, gl.UNSIGNED_SHORT, 0);
        }
    }
}