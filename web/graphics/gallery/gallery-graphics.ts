import { Camera, Viewport } from "web/graphics/camera";
import { RoomDraw, RoomSpec } from "./room-draw";
import { FrameParams, Scene } from "./gallery-frame";
import { mat4, quat, vec3, vec4 } from "gl-matrix";
import { PaintingDraw, GallerySpec } from "./painting-draw";
import { ModelDraw, ModelSpec } from "./model-draw";
import { createBlankTexture, createDepthTexture, createFramebuffer, createPNGTexture, loadJSONFile } from "../gl-util";
import { BlitQuad } from "./blit-quad";
import { GlassText } from "./glass-text";
import { FontAtlas } from "../compute-text";


export interface SceneSpec {
    room_spec: RoomSpec;
    model_specs: ModelSpec[];
    painting_spec: GallerySpec;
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
    private scene_framebuffer: WebGLFramebuffer;
    private scene_texture: WebGLTexture;
    private scene_depth: WebGLTexture;
    private painting: PaintingDraw;
    private model: ModelDraw;
    private blit: BlitQuad;
    private glass_text: GlassText;
    private font_atlas: FontAtlas | null = null;
    
    public constructor(private canvas: HTMLCanvasElement, spec: SceneSpec) {
        this.gl = this.configureGl(canvas);
        this.viewport = this.configureViewport(canvas);
        this.camera = new Camera(this.viewport);

        this.room = new RoomDraw(this.gl, this.camera, this.viewport, spec.room_spec);
        this.painting = new PaintingDraw(this.gl, this.camera, this.viewport, spec.painting_spec);
        this.model = new ModelDraw(this.gl, this.camera, this.viewport, spec.model_specs);
        this.blit = new BlitQuad(this.gl);
        this.glass_text = new GlassText(this.gl, this.viewport);

        this.createFontAtlas("assets/font.json", "assets/font.png")
            .then(atlas => this.font_atlas = atlas);

        [this.room_framebuffer, this.room_texture] = this.createRoomFramebuffer(this.viewport);
        [this.scene_framebuffer, this.scene_texture, this.scene_depth] = this.createSceneFramebuffer(this.viewport);

        window.addEventListener("resize", () => {
            this.viewport = this.configureViewport(this.canvas);
            this.camera.resize(this.viewport);
        });

        this.last_time = performance.now();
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

    private createSceneFramebuffer(viewport: Viewport) {
        const scene_framebuffer = createFramebuffer(this.gl);
        const scene_texture = createBlankTexture(this.gl, viewport.width, viewport.height);
        const scene_depth = createDepthTexture(this.gl, viewport.width, viewport.height);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, scene_framebuffer);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.COLOR_ATTACHMENT0,
            this.gl.TEXTURE_2D,
            scene_texture,
            0);
        this.gl.framebufferTexture2D(
            this.gl.FRAMEBUFFER,
            this.gl.DEPTH_ATTACHMENT,
            this.gl.TEXTURE_2D,
            scene_depth,
            0);
        this.gl.drawBuffers([this.gl.COLOR_ATTACHMENT0]);
        if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
            console.error("Framebuffer is not complete");
        }

        return [scene_framebuffer, scene_texture, scene_depth];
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
            framebuffer: null,
            scene_texture: null,
            scene_depth: null
        }

        frame_params.framebuffer = this.room_framebuffer;
        this.room.frame(scene, frame_params);

        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.scene_framebuffer);
        this.gl.depthMask(true);
        this.gl.clearDepth(1.0);
        this.gl.clear(this.gl.DEPTH_BUFFER_BIT | this.gl.COLOR_BUFFER_BIT);

        frame_params.framebuffer = this.scene_framebuffer;
        this.blit.frame(frame_params, this.room_texture, false);

        this.painting.frame(scene, frame_params);
        this.model.frame(scene, frame_params);

        frame_params.framebuffer = null;
        frame_params.scene_texture = this.scene_texture;
        frame_params.scene_depth = this.scene_depth;

        this.blit.frame(frame_params, this.scene_texture, this.scene_depth);

        this.glass_text.frame(scene, frame_params, this.font_atlas, [
                {
                    lines: [
                        {text: "First line, Second line", invert: false}
                    ],
                    em: 16.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 90,0),
                        vec4.fromValues(-3.85, 2.5, -1.0, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "Other Stuff", invert: false}
                    ],
                    em: 16.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 90,0),
                        vec4.fromValues(-3.85, 2.5, -5.0, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "Some Things", invert: false}
                    ],
                    em: 16.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 0,0),
                        vec4.fromValues(-1.0, 2.5, -5.85, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "Music Reviews", invert: false}
                    ],
                    em: 16.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 0,0),
                        vec4.fromValues(3.0, 2.5, -5.85, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "Programming", invert: false}
                    ],
                    em: 16.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, -90,0),
                        vec4.fromValues(3.85, 2.5, -3.0, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "Essays", invert: false}
                    ],
                    em: 16.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, -90,0),
                        vec4.fromValues(3.85, 2.5, 1.0, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "defective", invert: false}
                    ],
                    em: 24.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 0,0),
                        vec4.fromValues(0.0, 5.6, -5.9, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    lines: [
                        {text: "reflections", invert: true}
                    ],
                    em: 24.0,
                    bottom_center: [0.0, 0.0],
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 0,0),
                        vec4.fromValues(2.0, 5.6, -5.9, 1.0),
                        vec4.fromValues(1.0, 1.0, 1.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                }
            ]);

        this.frame_index += 1;
    }
}