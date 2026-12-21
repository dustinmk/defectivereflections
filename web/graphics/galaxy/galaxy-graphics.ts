import { ParticleField } from "./particle-field";
import { SmokeBackground } from "./smoke-background";
import { createBlankTexture, createDepthTexture, createFramebuffer, createPNGTexture, loadJSONFile } from "web/graphics/gl-util";
import { GlassSphere } from "./glass-sphere";
import { BlendQuad } from "./blend-quad";
import { BlitQuad } from "./blit-quad";
import { GlassText } from "./glass-text";
import { Camera, Viewport } from "web/graphics/camera";
import { DrawQueue, FrameParams } from "./galaxy-frame";
import { FontAtlas } from "../compute-text";


export class GalaxyGraphics {
    private readonly gl: WebGL2RenderingContext;
    public viewport: Viewport = {width: 0, height: 0};
    private last_time: number;
    private frame_index = 0;
    private particle_field: ParticleField;
    private glass_text2: GlassText;
    private glass_sphere: GlassSphere;
    private blend_quad: BlendQuad;
    private blit_quad: BlitQuad;
    private smoke_background: SmokeBackground;

    private particle_framebuffer: WebGLFramebuffer;
    private particle_texture: WebGLTexture;
    private particle_depth: WebGLTexture;
    private smoke_framebuffer: WebGLFramebuffer;
    private smoke_texture: WebGLTexture;
    private scene_framebuffer: WebGLFramebuffer;
    private scene_texture: WebGLTexture;
    private refract_base_framebuffer: WebGLFramebuffer;
    private refract_base_texture: WebGLTexture;
    private refract_base_depth: WebGLTexture;
    public camera: Camera;

    constructor(private canvas: HTMLCanvasElement) {
        this.last_time = performance.now();

        this.gl = this.configureGl(canvas);
        this.viewport = this.configureViewport(canvas);
        this.camera = new Camera(this.viewport);

        this.smoke_background = new SmokeBackground(this.gl);
        this.particle_field = new ParticleField(this.gl);
        this.glass_text2 = new GlassText(this.gl, this.viewport);
        this.glass_sphere = new GlassSphere(this.gl);
        this.blend_quad = new BlendQuad(this.gl);
        this.blit_quad = new BlitQuad(this.gl);

        [this.particle_framebuffer, this.particle_texture, this.particle_depth] = this.createParticleFramebuffer(this.viewport);
        [this.smoke_framebuffer, this.smoke_texture] = this.createSmokeFramebuffer(this.viewport);
        [this.scene_framebuffer, this.scene_texture] = this.createSceneFramebuffer(this.viewport);
        [this.refract_base_framebuffer, this.refract_base_texture, this.refract_base_depth] = this.createRefractBaseFramebuffer(this.viewport);

        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    }

    public resize() {
        this.viewport = this.configureViewport(this.canvas);
        this.camera.resize(this.viewport);
        this.glass_text2.resize(this.viewport);

        this.gl.deleteFramebuffer(this.particle_framebuffer);
        this.gl.deleteTexture(this.particle_texture);
        this.gl.deleteTexture(this.particle_depth);

        this.gl.deleteFramebuffer(this.smoke_framebuffer);
        this.gl.deleteTexture(this.smoke_texture);

        this.gl.deleteFramebuffer(this.scene_framebuffer);
        this.gl.deleteTexture(this.scene_texture);

        this.gl.deleteFramebuffer(this.refract_base_framebuffer);
        this.gl.deleteTexture(this.refract_base_texture);
        this.gl.deleteTexture(this.refract_base_depth);

        [this.particle_framebuffer, this.particle_texture, this.particle_depth] = this.createParticleFramebuffer(this.viewport);
        [this.smoke_framebuffer, this.smoke_texture] = this.createSmokeFramebuffer(this.viewport);
        [this.scene_framebuffer, this.scene_texture] = this.createSceneFramebuffer(this.viewport);
        [this.refract_base_framebuffer, this.refract_base_texture, this.refract_base_depth] = this.createRefractBaseFramebuffer(this.viewport);
    }

    public async createFontAtlas(atlas_path: string, image_path: string) {
        const [png, font] = await Promise.all([
            createPNGTexture(this.gl, "/assets/font.png"),
            loadJSONFile("/assets/font.json")
        ])
        
        return {
            json_path: atlas_path,
            image_path: image_path,
            texture: png,
            ...font
        } as FontAtlas
    }

    private createParticleFramebuffer(viewport: Viewport) {
        const particle_framebuffer = createFramebuffer(this.gl);
        const particle_texture = createBlankTexture(this.gl, viewport.width, viewport.height);
        const particle_depth = createDepthTexture(this.gl, viewport.width, viewport.height);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, particle_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            particle_texture,
            0);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.DEPTH_ATTACHMENT,
            this.gl.TEXTURE_2D,
            particle_depth,
            0);
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }

        return [particle_framebuffer, particle_texture, particle_depth]
    }

    private createSmokeFramebuffer(viewport: Viewport) {
        const smoke_framebuffer = createFramebuffer(this.gl);
        const smoke_texture = createBlankTexture(this.gl, viewport.width / 8.0, viewport.height / 8.0);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, smoke_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            smoke_texture,
            0);
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }

        return [smoke_framebuffer, smoke_texture]
    }

    private createSceneFramebuffer(viewport: Viewport) {
        const scene_framebuffer = createFramebuffer(this.gl);
        const scene_texture = createBlankTexture(this.gl, viewport.width, viewport.height);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, scene_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            scene_texture,
            0);
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }

        return [scene_framebuffer, scene_texture];
    }

    private createRefractBaseFramebuffer(viewport: Viewport) {
        const refract_base_framebuffer = createFramebuffer(this.gl);
        const refract_base_texture = createBlankTexture(this.gl, viewport.width, viewport.height);
        const refract_base_depth = createDepthTexture(this.gl, viewport.width, viewport.height);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, refract_base_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            refract_base_texture,
            0);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.DEPTH_ATTACHMENT,
            this.gl.TEXTURE_2D,
            refract_base_depth,
            0);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);

        return [refract_base_framebuffer, refract_base_texture, refract_base_depth];
    }

    private configureGl(canvas: HTMLCanvasElement) {
        let gl = <WebGL2RenderingContext>canvas.getContext("webgl2");
        if (gl === null) {
            gl = <WebGL2RenderingContext>canvas.getContext("experimental-webgl2");
        }

        if (!gl.getExtension('EXT_color_buffer_float')) {
            console.error('Rendering to floating point textures is not supported');
        }

        return gl;
    }

    private configureViewport(canvas: HTMLCanvasElement) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
        // window.onresize = () => {
        //     this.viewport.width = canvas.clientWidth;
        //     this.viewport.height = canvas.clientHeight;
        //     canvas.width = canvas.clientWidth;
        //     canvas.height = canvas.clientHeight;
        // }

        return {
            width: canvas.clientWidth,
            height: canvas.clientHeight
        };
    }

    public frame(draw_queue: DrawQueue) {
        if (draw_queue.particle_field !== undefined) {
            this.particle_field.loadModel(draw_queue.particle_field.assets)
        }
        
        const now = performance.now();
        const dt = Math.max(1.0/30.0, (now - this.last_time) / 1000.0);
        this.last_time = now;

        const read_index = this.frame_index % 2;
        const write_index = 1 - read_index;

        this.camera.frame(now);

        const frame_params: FrameParams = {
            read_index,
            write_index,
            frame_index: this.frame_index,
            dt,
            now,
            eye_pos: this.camera.eye_pos,
            eye_dir: this.camera.eye_dir,
            projection: this.camera.projection,
            perspective: this.camera.perspective,
            viewport: this.viewport,
            framebuffer: this.scene_framebuffer,
            depth_texture: null,
            scene_texture: null,
            mouse_pos: draw_queue.mouse_pos
        }

        frame_params.framebuffer = this.smoke_framebuffer;
        this.smoke_background.frame(frame_params);

        frame_params.framebuffer = this.particle_framebuffer;
        this.particle_field.frame(frame_params, draw_queue.particle_field.highlighted_asset_index, draw_queue.particle_field.mouse_ray);

        frame_params.framebuffer = this.scene_framebuffer;// this.scene_framebuffer;
        this.blend_quad.frame(frame_params, this.smoke_texture, this.particle_texture);

        frame_params.framebuffer = this.refract_base_framebuffer;
        frame_params.depth_texture = this.particle_depth;
        frame_params.scene_texture = this.scene_texture;
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.refract_base_framebuffer);
        this.gl.clearColor(0.0, 0.0, 0.0, 1.0);
        this.gl.clearDepth(1.0);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
        this.blit_quad.frame(frame_params, this.smoke_texture);
        this.gl.bindFramebuffer(this.gl.READ_FRAMEBUFFER, this.scene_framebuffer);
        this.gl.bindFramebuffer(this.gl.DRAW_FRAMEBUFFER, null);
        this.glass_sphere.frame(frame_params);
        this.blit_quad.frame(frame_params, this.particle_texture, this.particle_depth);

        frame_params.scene_texture = this.refract_base_texture;
        frame_params.framebuffer = null;
        this.blit_quad.frame(frame_params, this.refract_base_texture);
        this.glass_text2.frame(frame_params, draw_queue.font_atlas, draw_queue.glass_text);
        
        this.frame_index += 1;
    }
}
