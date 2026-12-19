import { Camera, Viewport } from "web/graphics/camera";
import { RoomDraw } from "./room-draw";
import { FrameParams, Scene } from "./gallery-frame";
import { mat4, quat, vec3 } from "gl-matrix";
import { PaintingDraw } from "./painting-draw";
import { ModelDraw, ModelSpec } from "./model-draw";
import { createBlankTexture, createFramebuffer } from "../gl-util";
import { BlitQuad } from "./blit-quad";


export class GalleryGraphics {
    private readonly gl: WebGL2RenderingContext;
    public viewport: Viewport = {width: 0, height: 0};
    private frame_index = 0;
    private last_time = 0;
    private mouse_pos = {x: 0, y: 0}
    public camera: Camera;

    private room: RoomDraw;
    private room_framebuffer: WebGLFramebuffer;
    private room_texture: WebGLTexture;
    private painting: PaintingDraw;
    private model: ModelDraw;
    private blit: BlitQuad;
    
    public constructor(private canvas: HTMLCanvasElement, model_specs: ModelSpec[]) {
        this.gl = this.configureGl(canvas);
        this.viewport = this.configureViewport(canvas);
        this.camera = new Camera(this.viewport);

        this.room = new RoomDraw(this.gl, this.camera, this.viewport);
        this.painting = new PaintingDraw(this.gl, this.camera, this.viewport);
        this.model = new ModelDraw(this.gl, this.camera, this.viewport, model_specs);
        this.blit = new BlitQuad(this.gl);

        [this.room_framebuffer, this.room_texture] = this.createRoomFramebuffer(this.viewport);

        window.addEventListener("resize", () => {
            this.viewport = this.configureViewport(this.canvas);
            this.camera.resize(this.viewport);
        });

        document.body.addEventListener("mousemove", (evt) => {
            this.mouse_pos = {x: -1.0 + 2.0 * evt.clientX / (evt.target! as HTMLElement).clientWidth, y: 1.0 - 2.0 * evt.clientY / (evt.target! as HTMLElement).clientHeight};
            console.log(this.mouse_pos)
        });

        this.camera.eye_pos = vec3.fromValues(0.0, 3.0, 0.0);
        this.last_time = performance.now();
    }

    private createRoomFramebuffer(viewport: Viewport) {
        const room_framebuffer = createFramebuffer(this.gl);
        const room_texture = createBlankTexture(this.gl, viewport.width, viewport.height);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, room_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            room_texture,
            0);
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }

        return [room_framebuffer, room_texture];
    }

    private configureGl(canvas: HTMLCanvasElement) {
        let gl = <WebGL2RenderingContext>canvas.getContext("webgl2");
        if (gl === null) {
            gl = <WebGL2RenderingContext>canvas.getContext("experimental-webgl2");
        }

        return gl;
    }

    private configureViewport(canvas: HTMLCanvasElement) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
        window.onresize = () => {
            this.viewport.width = canvas.clientWidth;
            this.viewport.height = canvas.clientHeight;
            canvas.width = canvas.clientWidth;
            canvas.height = canvas.clientHeight;
        }

        return {
            width: canvas.clientWidth,
            height: canvas.clientHeight
        };
    }

    public frame() {
        const now = performance.now();
        const dt = (now - this.last_time) / 1000.0;
        this.last_time = now;

        // TODO: This math isn't right - aim to have 1/3 for each wall
        // const fov_x = 45.0 / this.viewport.height * this.viewport.width / 360.0 * 2 * Math.PI;
        // const d = 3.0 * Math.tan(fov_x / 6) * Math.tan(fov_x);
        const camera_target = vec3.fromValues(-2.0 * this.mouse_pos.x, 3.0 - 2.0 * this.mouse_pos.y, 6.0);
        vec3.lerp(this.camera.eye_pos, this.camera.eye_pos, camera_target, 1.0 - Math.exp(-3.0 * dt));
        this.camera.look_pos = vec3.fromValues(0.0, 3.0, -8.0);
        this.camera.update();

        const frame_params: FrameParams = {
            viewport: this.viewport,
            projection: this.camera.projection,
            perspective: this.camera.perspective,
            framebuffer: null
        }

        const scene: Scene = {
            light_pos: vec3.fromValues(Math.cos(performance.now() / 1000.0), 4.0, -2.0),
            light_dir: vec3.normalize(vec3.create(), vec3.fromValues(Math.cos(performance.now() / 1000.0), -1.0, 0.0)),
            light_color: vec3.fromValues(1.0, 1.0 /*0.5 * (1.0 + Math.cos(performance.now() / 1000.0))*/, 1.0),
            eye_pos: this.camera.eye_pos,
            models: [{"name": "guy", transform: mat4.fromRotationTranslation(mat4.create(), quat.fromEuler(quat.create(), 0, 0, 0), vec3.fromValues(0.0, 3.0, 0.0))}]
        }

        frame_params.framebuffer = this.room_framebuffer;
        this.room.frame(scene, frame_params);

        frame_params.framebuffer = null;
        this.blit.frame(frame_params, this.room_texture, false);

        
        this.painting.frame(scene, frame_params);
        this.model.frame(scene, frame_params);

        this.frame_index += 1;
    }
}