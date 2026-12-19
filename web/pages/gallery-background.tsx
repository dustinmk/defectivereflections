import { mat4, quat, vec3, vec4 } from "gl-matrix";
import React from "react";
import { Scene } from "web/graphics/gallery/gallery-frame";
import { GalleryGraphics } from "web/graphics/gallery/gallery-graphics";


class Gallery {
    private graphics: GalleryGraphics;
    private last_time: number;
    private mouse_pos = {x: 0, y: 0};
    private halt = false;

    public constructor(canvas: HTMLCanvasElement) {
        this.graphics = new GalleryGraphics(canvas, {
            room_spec: {
                width: 4.0,
                height: 6.0,
                depth: 6.0
            },
            model_specs: [{
                name: "guy",
                model_file: "assets/guy.glb",
                color_file: "assets/guy.jpg",
                normal_file: "assets/guy.jpg"
            }],
            painting_spec: {
                resolution: 64,
                file_paths: [
                    "assets/painting-book.png",
                    "assets/painting-computer.png",
                    "assets/painting-cube.png",
                    "assets/painting-magnifier.png",
                    "assets/painting-mirror.png",
                    "assets/painting-music.png"
                ]
            }
        });
        this.last_time = performance.now() / 1000.0;

        document.body.addEventListener("mousemove", (evt) => {
            this.mouse_pos = {x: -1.0 + 2.0 * evt.clientX / (evt.target! as HTMLElement).clientWidth, y: 1.0 - 2.0 * evt.clientY / (evt.target! as HTMLElement).clientHeight};
            console.log(this.mouse_pos)
        });

        this.graphics.camera.eye_pos = vec3.fromValues(0.0, 3.0, 0.0);

        window.requestAnimationFrame(() => this.frame());
    }

    private frame() {
        const now = performance.now() / 1000.0;
        const dt = now - this.last_time;
        this.last_time = now;

        const camera = this.graphics.camera;

        // TODO: This math isn't right - aim to have 1/3 for each wall
        // const fov_x = 45.0 / this.viewport.height * this.viewport.width / 360.0 * 2 * Math.PI;
        // const d = 3.0 * Math.tan(fov_x / 6) * Math.tan(fov_x);
        const camera_target = vec3.fromValues(-2.0 * this.mouse_pos.x, 3.0 - 2.0 * this.mouse_pos.y, 6.0);
        vec3.lerp(camera.eye_pos, camera.eye_pos, camera_target, 1.0 - Math.exp(-3.0 * dt));
        camera.look_pos = vec3.fromValues(0.0, 3.0, -8.0);
        camera.update();

        const scene: Scene = {
            time: now,
            dt,
            light_pos: vec3.fromValues(Math.cos(performance.now() / 1000.0), 4.0, -2.0),
            light_dir: vec3.normalize(vec3.create(), vec3.fromValues(Math.cos(performance.now() / 1000.0), -1.0, 0.0)),
            light_color: vec3.fromValues(1.0, 1.0 /*0.5 * (1.0 + Math.cos(performance.now() / 1000.0))*/, 1.0),
            eye_pos: this.graphics.camera.eye_pos,
            models: [
                {
                    "name": "guy",
                    transform: mat4.fromRotationTranslation(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0, 0, 0),
                        vec3.fromValues(0.0, 3.0, 0.0)
                    )
                }
            ],
            paintings: [
                {
                    image_index: 0,
                    ripple_start: null,
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0.0, 90.0, 0.0),
                        vec4.fromValues(-3.9, 3.0, 0.0, 1.0),
                        vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    image_index: 1,
                    ripple_start: null,
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0.0, 90.0, 0.0),
                        vec4.fromValues(-3.9, 3.0, -4.0, 1.0),
                        vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    image_index: 2,
                    ripple_start: null,
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0.0, 0.0, 0.0),
                        vec4.fromValues(-2.0, 3.0, -5.9, 1.0),
                        vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    image_index: 3,
                    ripple_start: null,
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0.0, 0.0, 0.0),
                        vec4.fromValues(2.0, 3.0, -5.9, 1.0),
                        vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    image_index: 4,
                    ripple_start: null,
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0.0, -90.0, 0.0),
                        vec4.fromValues(3.9, 3.0, -4.0, 1.0),
                        vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                },
                {
                    image_index: 5,
                    ripple_start: null,
                    transform: mat4.fromRotationTranslationScaleOrigin(
                        mat4.create(),
                        quat.fromEuler(quat.create(), 0.0, -90.0, 0.0),
                        vec4.fromValues(3.9, 3.0, 0.0, 1.0),
                        vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                        vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                    )
                }
            ]
        }

        this.graphics.frame(scene);

        if (!this.halt) {
            window.requestAnimationFrame(() => this.frame());
        }
    }

    public doHalt() {
        this.halt = true;
    }
}

export default function() {
    const canvas_ref = React.useRef<HTMLCanvasElement>(null);
    const [background, setBackgound] = React.useState<Gallery | null>(null);

    React.useEffect(() => {
        if (canvas_ref.current !== null) {
            setBackgound(new Gallery(
                canvas_ref.current
            ));
        }

        return () => {
            if (background) {
                background.doHalt();
            }
        }
    }, [canvas_ref.current]);

    return <>
        <canvas ref={canvas_ref} style={{width: "100%", height: "100%", zIndex: 0, position: "fixed"}} />
    </>
}