import { Camera, Viewport } from "web/graphics/camera";
import { RoomDraw, RoomSpec } from "./room-draw";
import { FrameParams, Scene } from "./gallery-frame";
import { mat4, quat, vec3 } from "gl-matrix";
import { PaintingDraw, PaintingSpec } from "./painting-draw";
import { ModelDraw, ModelSpec } from "./model-draw";
import { createBlankTexture, createFramebuffer } from "../gl-util";
import { BlitQuad } from "./blit-quad";


export interface SceneSpec {
    room_spec: RoomSpec;
    model_specs: ModelSpec[];
    painting_spec: PaintingSpec;
}

export class GalleryGraphics {
    private readonly gl: WebGL2RenderingContext;
    public viewport: Viewport = {width: 0, height: 0};
    private frame_index = 0;
    private last_time = 0;
    
    public camera: Camera;

    private room: RoomDraw;
    private room_framebuffer: WebGLFramebuffer;
    private room_texture: WebGLTexture;
    private painting: PaintingDraw;
    private model: ModelDraw;
    private blit: BlitQuad;
    
    public constructor(private canvas: HTMLCanvasElement, spec: SceneSpec) {
        this.gl = this.configureGl(canvas);
        this.viewport = this.configureViewport(canvas);
        this.camera = new Camera(this.viewport);

        this.room = new RoomDraw(this.gl, this.camera, this.viewport, spec.room_spec);
        this.painting = new PaintingDraw(this.gl, this.camera, this.viewport, spec.painting_spec);
        this.model = new ModelDraw(this.gl, this.camera, this.viewport, spec.model_specs);
        this.blit = new BlitQuad(this.gl);

        [this.room_framebuffer, this.room_texture] = this.createRoomFramebuffer(this.viewport);

        window.addEventListener("resize", () => {
            this.viewport = this.configureViewport(this.canvas);
            this.camera.resize(this.viewport);
        });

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

    public frame(scene: Scene) {
        const now = performance.now();
        const dt = (now - this.last_time) / 1000.0;
        this.last_time = now;

        const frame_params: FrameParams = {
            viewport: this.viewport,
            projection: this.camera.projection,
            perspective: this.camera.perspective,
            framebuffer: null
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