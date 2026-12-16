import { createProgram, ShaderProgram } from "../gl-util";
import smoke_background_vs from "web/graphics/shaders/smoke-background.vs.glsl";
import smoke_background_fs from "web/graphics/shaders/smoke-background.fs.glsl";
import { FrameParams } from "./galaxy-frame";

export class SmokeBackground {
    private smoke_program: ShaderProgram;
    //private noise_tex: WebGLTexture;

    constructor(private readonly gl: WebGL2RenderingContext) {
        this.smoke_program = createProgram(this.gl, {
            vs_source: smoke_background_vs,
            fs_source: smoke_background_fs,
            attrib: [],
            uniform: ["time", "resolution"]
        });
    }

    public frame(frame_params: FrameParams) {

        const gl = this.gl;

        this.smoke_program.use();

        gl.bindFramebuffer(gl.FRAMEBUFFER, frame_params.framebuffer);

        gl.viewport(0, 0, frame_params.viewport.width / 8.0, frame_params.viewport.height / 8.0);

        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.colorMask(true, true, true, true);
        gl.depthRange(0.0, 1.0);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.clearDepth(1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.uniform1f(this.smoke_program.uniforms.time, frame_params.now / 1000.0);
        gl.uniform2f(this.smoke_program.uniforms.resolution, frame_params.viewport.width / 8.0, frame_params.viewport.height / 8.0);
        
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
}
