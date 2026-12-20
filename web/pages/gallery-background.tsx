import { mat4, quat, vec3, vec4 } from "gl-matrix";
import React from "react";
import { useNavigate } from "react-router";
import { Scene } from "web/graphics/gallery/gallery-frame";
import { GalleryGraphics, SceneSpec } from "web/graphics/gallery/gallery-graphics";
import { Simulation } from "web/graphics/gallery/simulation";

class Gallery {
    private graphics: GalleryGraphics;
    private simulation: Simulation;
    private last_time: number;
    private mouse_pos = {x: 0, y: 0};
    private halt = false;
    private scene_spec: SceneSpec;

    public constructor(canvas: HTMLCanvasElement, private navigate: (path: string) => void) {
        this.scene_spec = {
            room_spec: {
                width: 4.0,
                height: 6.0,
                depth: 6.0
            },
            model_specs: [
                {
                    name: "lamp",
                    model_file: "assets/lamp.glb",
                    color_file: "assets/lamp.jpg",
                    normal_file: "assets/lamp.jpg"
                },
                {
                    name: "baseboard",
                    model_file: "assets/baseboard.glb",
                    color_file: "assets/ceiling-color.jpg",
                    normal_file: "assets/ceiling-color.jpg"
                },
                {
                    name: "guy",
                    model_file: "assets/guy.glb",
                    color_file: "assets/guy.jpg",
                    normal_file: "assets/guy.jpg"
                }
            ],
            painting_spec: {
                resolution: 64,
                paintings: [
                    {
                        file_path: "assets/painting-book.png",
                        position: vec3.fromValues(-3.9, 3.0, 0.0),
                        orientation: vec3.fromValues(0, 90.0, 0.0),
                        link: "/articles"
                    },
                    {
                        file_path: "assets/painting-cube.png",
                        position: vec3.fromValues(-3.9, 3.0, -4.0),
                        orientation: vec3.fromValues(0, 90.0, 0.0),
                        link: ""
                    },
                    {
                        file_path: "assets/painting-magnifier.png",
                        position: vec3.fromValues(-2.0, 3.0, -5.9),
                        orientation: vec3.fromValues(0, 0.0, 0.0),
                        link: ""
                    },
                    {
                        file_path: "assets/painting-mirror.png",
                        position: vec3.fromValues(2.0, 3.0, -5.9),
                        orientation: vec3.fromValues(0, 0.0, 0.0),
                        link: ""
                    },
                    {
                        file_path: "assets/painting-music.png",
                        position: vec3.fromValues(3.9, 3.0, 0.0),
                        orientation: vec3.fromValues(0, -90.0, 0.0),
                        link: ""
                    },
                    {
                        file_path: "assets/painting-computer.png",
                        position: vec3.fromValues(3.9, 3.0, -4.0),
                        orientation: vec3.fromValues(0, -90.0, 0.0),
                        link: ""
                    }
                ]
            }
        };

        this.graphics = new GalleryGraphics(canvas, this.scene_spec);
        this.simulation = new Simulation(this.scene_spec);

        this.last_time = performance.now() / 1000.0;

        document.body.addEventListener("mousemove", evt => {
            this.mouse_pos = {
                x: evt.clientX / document.body.clientWidth * 2.0 - 1.0,
                y: -1.0 * (evt.clientY / document.body.clientHeight * 2.0 - 1.0)
            };
        });

        document.body.addEventListener("touchstart", evt => {
            evt.preventDefault();
            
            const touch = evt.touches.item(0);
            if (touch !== null) {
                this.mouse_pos = {
                    x: touch.clientX / document.body.clientWidth * 2.0 - 1.0,
                    y: -1.0 * (touch.clientY / document.body.clientHeight * 2.0 - 1.0)
                };
            }
        })

        document.body.addEventListener("touchmove", evt => {
            evt.preventDefault();

            const touch = evt.touches.item(0);
            if (touch !== null) {
                this.mouse_pos = {
                    x: touch.clientX / document.body.clientWidth * 2.0 - 1.0,
                    y: -1.0 * (touch.clientY / document.body.clientHeight * 2.0 - 1.0)
                };
            }
        });

        document.body.addEventListener("click", evt => {
            // TODO: Filter out only buttons and content - add classes to .nav-menu > li
            if ((evt.target as HTMLElement).closest(".nav-menu > li, .sidebar, .content-container")) {
                return;
            }

            if ((evt.target as HTMLElement).closest(".admin")) {
                return;
            }

            const i = this.mouseIntersects();
            if (i !== null) {
                const link = this.scene_spec.painting_spec.paintings[i].link;
                if (link.length > 0) {
                    navigate(link);
                }
            }
        })

        this.graphics.camera.eye_pos = vec3.fromValues(0.0, 3.0, 0.0);

        window.requestAnimationFrame(() => this.frame());
    }

    private mouseIntersects() {
        const [ray_start, ray_dir] = this.graphics.camera.toWorldRay([this.mouse_pos.x, this.mouse_pos.y]);
        for (let i = 0; i < this.scene_spec.painting_spec.paintings.length; i++) {
            const painting = this.scene_spec.painting_spec.paintings[i];
            const angle = painting.orientation[1] / 360.0 * 2 * Math.PI;
            const normal = vec3.fromValues(
                Math.sin(angle),
                0.0,
                Math.cos(angle)
            );

            // https://www.scratchapixel.com/lessons/3d-basic-rendering/minimal-ray-tracer-rendering-simple-shapes//ray-plane-and-ray-disk-intersection.html
            const denom = vec3.dot(normal, ray_dir);
            if (Math.abs(denom) < 1e-6) {
                continue;
            }

            const diff = vec3.sub(vec3.create(), painting.position, ray_start);
            const t = vec3.dot(diff, normal) / denom;

            if (t < 0) {
                continue;
            }

            const intersect = vec3.scaleAndAdd(vec3.create(), ray_start, ray_dir, t);
            const offset = vec3.sub(vec3.create(), intersect, painting.position);
            const right = vec3.fromValues(normal[2], 0.0, -normal[0]);
            const up = vec3.fromValues(0.0, 1.0, 0.0);
            const u = vec3.dot(offset, right);
            const v = vec3.dot(offset, up);

            const size = 1.5;
            if (Math.abs(u) <= size && Math.abs(v) <= size) {
                return i;
            }
        }

        return null;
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

        const intersect_index = this.mouseIntersects()
        if (intersect_index !== null) {
            document.body.style.cursor = "pointer";
        } else {
            document.body.style.cursor = "auto";
        }

        const lamp_pivot = vec3.fromValues(0.0, 6.0, -2.0);
        const cord_length = 1.0;
        const theta = 0.4 * Math.sin(now);
        const light_dir = vec3.fromValues(Math.sin(theta), -Math.cos(theta), 0.0);
        const light_pos = vec3.scaleAndAdd(vec3.create(), lamp_pivot, light_dir, cord_length);
        const lamp_rot  = quat.setAxisAngle(quat.create(), [0, 0, 1], theta);

        const root_scene: Scene = {
            time: now,
            dt,
            light_pos: vec3.scaleAndAdd(vec3.create(), light_pos, light_dir, 0.3),
            light_dir,
            light_color: vec3.fromValues(1.0, 1.0 /*0.5 * (1.0 + Math.cos(performance.now() / 1000.0))*/, 1.0),
            eye_pos: this.graphics.camera.eye_pos,
            intersected_painting: intersect_index,
            models: [{
                name: "lamp",
                transform: mat4.fromRotationTranslation(
                    mat4.create(),
                    lamp_rot,
                    light_pos
                )
            }],
            paintings: []
        }

        const scene = this.simulation.frame(root_scene);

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
    const navigate = useNavigate();

    React.useEffect(() => {
        if (canvas_ref.current !== null && background === null) {
            setBackgound(new Gallery(
                canvas_ref.current,
                navigate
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