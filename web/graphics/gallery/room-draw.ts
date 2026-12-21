import { mat4, vec2, vec3, vec4 } from "gl-matrix";
import { Camera, Viewport } from "web/graphics/camera";
import { createPNGTexture, createTextureArray, createProgram, ShaderProgram } from "web/graphics/gl-util";
import room_vs from "web/graphics/shaders/room.vs.glsl";
import room_fs from "web/graphics/shaders/room.fs.glsl";
import { FrameParams, Scene } from "./gallery-frame";

export interface RoomSpec {
    width: number;
    height: number;
    depth: number;
}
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

export class RoomDraw {
    private room_geometry: Geometry;
    private room_program: ShaderProgram;
    private room_texture: WebGLTexture | null = null;

    constructor(
        private readonly gl: WebGL2RenderingContext,
        private readonly camera: Camera,
        private readonly viewport: Viewport,
        private readonly room_spec: RoomSpec
    ) {
        this.room_program = createProgram(this.gl, {
            vs_source: room_vs,
            fs_source: room_fs,
            attrib: [
                {name: "in_pos", type: gl.FLOAT, size: 3},
                {name: "in_uv", type: gl.FLOAT, size: 3},
                {name: "in_norm", type: gl.FLOAT, size: 2},
                {name: "in_tangent", type: gl.FLOAT, size: 4},
            ],
            uniform: ["room_dim", "textures", "eye_pos", "light_pos", "light_dir", "light_color", "projection", "perspective", "inv_transform"]
        });

        this.room_geometry = this.createRoomGeometry(room_spec);

        createTextureArray(gl, [
            "/assets/ceiling-color.jpg",
            "/assets/ceiling-normal.jpg",
            "/assets/wall-color.jpg",
            "/assets/wall-normal.jpg",
            "/assets/wood-color.jpg",
            "/assets/wood-normal.jpg",
        ]).then(texture => this.room_texture = texture)
    }

    public resize(room_spec: RoomSpec) {
        Object.assign(this.room_spec, room_spec);
        this.gl.deleteBuffer(this.room_geometry.index);
        this.gl.deleteBuffer(this.room_geometry.vertex);
        this.room_geometry = this.createRoomGeometry(this.room_spec);
    }

    private createRoomGeometry(room_spec: RoomSpec) {
        const gl = this.gl;

        const width = room_spec.width;
        const depth = room_spec.depth;
        const height = room_spec.height;

        // Center of forward room's floor at (0, 0, 0)
        // Extend room backwards double to account for overdraw

        const floor = [
            [-width,     0,      2.0 * depth],      // 0
            [-width,     0,      -depth],           // 1
            [+width,     0,      -depth],           // 2
            [+width,     0,      2.0 * depth]       // 3
        ]

        const roof = [
            [-width,    height,      2.0 * depth],    // 4
            [-width,    height,      -depth     ],    // 5
            [+width,    height,      -depth     ],    // 6
            [+width,    height,      2.0 * depth]     // 7
        ]

        const vertices = new Float32Array([
            //Floor +0       UVx     UVy    Mat-index
            ...floor[0],    -1.0,   -2.0,   2.0,
            ...floor[1],    -1.0,   +1.0,   2.0,
            ...floor[2],    +1.0,   +1.0,   2.0,
            ...floor[3],    +1.0,   -2.0,   2.0,

            // Ceiling +4
            ...roof[0],     -1.0,   -2.0,   0.0,
            ...roof[1],     -1.0,   +1.0,   0.0,
            ...roof[2],     +1.0,   +1.0,   0.0,
            ...roof[3],     +1.0,   -1.0,   0.0,

            // Left +8
            ...floor[0],     -1.0,   -2.0,   1.0,
            ...floor[1],     -1.0,   +1.0,   1.0,
            ...roof[0],      +1.0,   +1.0,   1.0,
            ...roof[1],      +1.0,   -2.0,   1.0,

            // Back +12
            ...floor[1],     -1.0,   -2.0,   1.0,
            ...floor[2],     -1.0,   +1.0,   1.0,
            ...roof[1],      +1.0,   +1.0,   1.0,
            ...roof[2],      +1.0,   -2.0,   1.0,

            // Right +16
            ...floor[2],     -1.0,   -2.0,   1.0,
            ...floor[3],     -1.0,   +1.0,   1.0,
            ...roof[2],      +1.0,   +1.0,   1.0,
            ...roof[3],      +1.0,   -2.0,   1.0,
        ])

        const indices = new Uint16Array([
            // Floor
            0, 2, 1,
            0, 3, 2,

            // Ceiling
            4, 5, 6,
            4, 6, 7,

            // Left
            8, 9, 10,
            9, 11, 10,

            // Back
            12, 13, 15,
            12, 15, 14,

            // Right
            17, 19, 16,
            16, 19, 18
        ])

        const [normed_vertices, normed_stride] = this.computeNormals(vertices, 6, indices);

        const room_vertex = gl.createBuffer();
        const room_index = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, room_vertex);
        gl.bufferData(gl.ARRAY_BUFFER, normed_vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, room_index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        return {
            vertex: room_vertex,
            index: room_index,
            index_count: indices.length,
            vertex_count: vertices.length
        } as Geometry;
    }

    // Takes arbitrary vertex of width `stride`, then appends 2-component norm to the end of each
    private computeNormals(vertices: Float32Array, stride: number, indices: Uint16Array) {
        // Take mean of normals of each triangle attached to each vertex
        const normal_list = new Map<number, {norm: vec3, tangent: vec3, bitangent: vec3}[]>();
        
        for (let tri_index = 0; tri_index < indices.length / 3; tri_index++) {
            const i0 = indices[tri_index * 3 + 0];
            const i1 = indices[tri_index * 3 + 1];
            const i2 = indices[tri_index * 3 + 2];

            const v0 = vec3.fromValues(
                vertices[stride * i0 + 0],
                vertices[stride * i0 + 1],
                vertices[stride * i0 + 2],
            );

            const uv0 = vec2.fromValues(
                vertices[stride * i0 + 3],
                vertices[stride * i0 + 4],
            );

            const v1 = vec3.fromValues(
                vertices[stride * i1 + 0],
                vertices[stride * i1 + 1],
                vertices[stride * i1 + 2],
            );

            const uv1 = vec2.fromValues(
                vertices[stride * i1 + 3],
                vertices[stride * i1 + 4],
            );

            const v2 = vec3.fromValues(
                vertices[stride * i2 + 0],
                vertices[stride * i2 + 1],
                vertices[stride * i2 + 2],
            );

            const uv2 = vec2.fromValues(
                vertices[stride * i2 + 3],
                vertices[stride * i2 + 4],
            );

            // Don't pre-normalize - this parallelogram area-weights normals
            // Mag of the cross product is the area of the parallelogram defined by e1, e2
            const e1 = vec3.sub(vec3.create(), v1, v0);
            const e2 = vec3.sub(vec3.create(), v2, v0);
            const norm = vec3.cross(vec3.create(), e1, e2);

            // Compute tangent
            const duv1 = vec2.sub(vec2.create(), uv1, uv0);
            const duv2 = vec2.sub(vec2.create(), uv2, uv0);
            const det = (duv1[0] * duv2[1] - duv2[0] * duv1[1]);

            let tangent: vec3;
            let bitangent: vec3;
            if (Math.abs(det) < 1e-8) {
                tangent = vec3.fromValues(norm[1], norm[0], norm[2]);
                bitangent = vec3.cross(vec3.create(), norm, tangent);

            } else {
                const inv_det = 1.0 / det;

                // Express e1 = du1 * T + dv1 * B and e2 = du2 * T + dv2 * B and solve
                // e1 and duv1 are in the same direction, and e2 / duv2 are in the same direction
                // u is along T and v is along B
                tangent = vec3.fromValues(
                    inv_det * (duv2[1] * e1[0] - duv1[1] * e2[0]),
                    inv_det * (duv2[1] * e1[1] - duv1[1] * e2[1]),
                    inv_det * (duv2[1] * e1[2] - duv1[1] * e2[2]),
                );

                bitangent = vec3.fromValues(
                    inv_det * (duv1[0] * e2[0] - duv2[0] * e1[0]),
                    inv_det * (duv1[0] * e2[1] - duv2[0] * e1[1]),
                    inv_det * (duv1[0] * e2[2] - duv2[0] * e1[2]),
                );
            }

            for (const vertex of [i0, i1, i2]) {
                const normals = normal_list.get(vertex);
                if (normals === undefined) {
                    normal_list.set(vertex, [{norm, tangent, bitangent}]);
                } else {
                    normals.push({norm, tangent, bitangent});
                }
            }
        }

        const result_vertices = [];
        for (let vertex_index = 0; vertex_index < vertices.length / stride; vertex_index++) {

            // Copy existing position, texcoords
            for (let i = 0; i < stride; i++) {
                result_vertices.push(vertices[i + stride * vertex_index]);
            }

            const normals = normal_list.get(vertex_index) || [];

            let mean_norm = vec3.create();
            let mean_tangent = vec3.create();
            let mean_bitangent = vec3.create();
            for (const norm of normals) {
                vec3.add(mean_norm, mean_norm, norm.norm);
                vec3.add(mean_tangent, mean_tangent, norm.tangent);
                vec3.add(mean_bitangent, mean_bitangent, norm.bitangent);
            }
            if (normals.length > 0) {
                vec3.normalize(mean_norm, mean_norm);

                // Gram-Schmidt orthogonalization
                // Subtract the component in the direction of the norm out of the tangent then normalize the remainder
                // https://math.libretexts.org/Bookshelves/Linear_Algebra/Book%3A_Linear_Algebra_(Schilling_Nachtergaele_and_Lankham)/09%3A_Inner_product_spaces/9.05%3A_The_Gram-Schmidt_Orthogonalization_procedure#
                vec3.scaleAndAdd(mean_tangent, mean_tangent, mean_norm, -vec3.dot(mean_tangent, mean_norm));
                vec3.normalize(mean_tangent, mean_tangent);

                // Bitangent comes from the cross product, only need the sign of the computed bitangent to reconstruct it
                const cross = vec3.cross(vec3.create(), mean_norm, mean_tangent);
                const w = vec3.dot(cross, mean_bitangent) < 0 ? -1.0 : 1.0;

                // This is used in a T,B,N matrix - the TBN are column vectors of the new space
                // The T/B are along the UV coordinates so that the normal map is oriented correctly
                // You transform the normal map vector by using TBN to move the normal map from triangle-space to world-space

                // Two component norm
                result_vertices.push(
                    mean_norm[0],
                    mean_norm[1],
                    mean_tangent[0],
                    mean_tangent[1],
                    mean_tangent[2],
                    w
                );

            } else {
                result_vertices.push(
                    1.0,
                    0.0,
                    0.0,
                    1.0,
                    0.0,
                    1.0
                );
            }
        }

        return [new Float32Array(result_vertices), stride + 6] as [Float32Array, number]
    }

    public frame(scene: Scene, frame_params: FrameParams) {
        const gl = this.gl;

        if (this.room_texture === null) {
            return;
        }
        
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame_params.framebuffer);
        gl.viewport(0, 0, frame_params.viewport.width, frame_params.viewport.height);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.room_geometry.vertex);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.room_geometry.index);

        this.room_program.use();

        const transform = mat4.mul(mat4.create(), frame_params.perspective, frame_params.projection);
        const inv_transform = mat4.invert(mat4.create(), transform);
        if (inv_transform === null) {
            return;
        }
        
        gl.uniform3fv(this.room_program.uniforms.light_pos, scene.light_pos);
        gl.uniform3fv(this.room_program.uniforms.light_dir, scene.light_dir);
        gl.uniform3fv(this.room_program.uniforms.light_color, scene.light_color);
        gl.uniform3fv(this.room_program.uniforms.eye_pos, scene.eye_pos);
        gl.uniform3fv(this.room_program.uniforms.room_dim, vec3.fromValues(this.room_spec.width, this.room_spec.height, this.room_spec.depth));

        gl.uniformMatrix4fv(this.room_program.uniforms.projection, false, frame_params.projection);
        gl.uniformMatrix4fv(this.room_program.uniforms.perspective, false, frame_params.perspective);
        gl.uniformMatrix4fv(this.room_program.uniforms.inv_transform, false, inv_transform);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.room_texture);
        gl.uniform1i(this.room_program.uniforms.texture, 0);

        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        gl.drawElements(gl.TRIANGLES, this.room_geometry.index_count, gl.UNSIGNED_SHORT, 0);
    }
}