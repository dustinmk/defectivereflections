import { mat4, quat, vec3, vec4 } from "gl-matrix";
import React from "react";
import { useNavigate } from "react-router";
import { Scene } from "web/graphics/gallery/gallery-frame";
import { GalleryGraphics, SceneSpec } from "web/graphics/gallery/gallery-graphics";
import { TextSpec } from "web/graphics/gallery/glass-text";
import { Simulation } from "web/graphics/gallery/simulation";

const paintings = [
    {
        file_path: "/assets/painting-programming.jpg",
        title: "Programming",
        link: "/articles/all/programming",
        attribution: "Zdzisław Beksiński"
    },
    {
        file_path: "/assets/painting-music.jpg",
        title: "Music",
        link: "",
        attribution: "Victor Bregada"
    },
    {
        file_path: "/assets/painting-everything.jpg",
        title: "Home",
        link: "/articles/all/all",
        attribution: "Hieronymus Bosch"
    },
    {
        file_path: "/assets/painting-books.jpg",
        title: "Philosophy",
        link: "/articles/essays/philosophy",
        attribution: "Archimboldo"
    },
    {
        file_path: "/assets/painting-essay.jpg",
        title: "Essays",
        link: "",
        attribution: "Robert Venosa"
    },
    {
        file_path: "/assets/painting-game.jpg",
        title: "Game Dev",
        link: "",
        attribution: "W. Krogman"
    }
];
class Gallery {
    private graphics: GalleryGraphics;
    private simulation: Simulation;
    private last_time: number;
    private mouse_pos = {x: 0, y: 0};
    private halt = false;
    private scene_spec: SceneSpec;
    private listeners: {[index: string]: (evt: any) => any} = {};
    private resize_observer: ResizeObserver;

    public constructor(canvas: HTMLCanvasElement, private navigate: (path: string) => void) {
        this.scene_spec = this.buildSceneSpec(canvas);

        this.graphics = new GalleryGraphics(canvas, this.scene_spec);
        this.simulation = new Simulation(this.scene_spec);

        this.last_time = performance.now() / 1000.0;

        this.listeners = {
            mousemove: (evt: MouseEvent) => {
                this.mouse_pos = {
                    x: evt.clientX / document.body.clientWidth * 2.0 - 1.0,
                    y: -1.0 * (evt.clientY / document.body.clientHeight * 2.0 - 1.0)
                };
            },
            touchstart: (evt: TouchEvent) => {
                evt.preventDefault();
                
                const touch = evt.touches.item(0);
                if (touch !== null) {
                    this.mouse_pos = {
                        x: touch.clientX / document.body.clientWidth * 2.0 - 1.0,
                        y: -1.0 * (touch.clientY / document.body.clientHeight * 2.0 - 1.0)
                    };
                }
            },
            touchmove: (evt: TouchEvent) => {
                evt.preventDefault();

                const touch = evt.touches.item(0);
                if (touch !== null) {
                    this.mouse_pos = {
                        x: touch.clientX / document.body.clientWidth * 2.0 - 1.0,
                        y: -1.0 * (touch.clientY / document.body.clientHeight * 2.0 - 1.0)
                    };
                }
            },
            click: (evt: PointerEvent) => {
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
            }
        }
        
        for (const key of Object.keys(this.listeners)) {
            document.body.addEventListener(key, this.listeners[key])
        }

        this.resize_observer = new ResizeObserver(entries => {
            const new_spec = this.buildSceneSpec(canvas);
            Object.assign(this.scene_spec, new_spec);
            this.simulation.resize();
            this.graphics.resize();
        });

        this.resize_observer.observe(document.body);

        this.graphics.camera.eye_pos = vec3.fromValues(0.0, 3.0, 0.0);

        window.requestAnimationFrame(() => this.frame());
    }

    private buildSceneSpec(canvas: HTMLCanvasElement): SceneSpec {
        const aspect_ratio = canvas.clientWidth / canvas.clientHeight;
        const vertical_orientation = aspect_ratio < 1.0;
        const text_multiplier = 1.0 - 0.2 * Math.abs(aspect_ratio - 1.0)

        const room_spec = vertical_orientation
            ? {
                width: 2.0,
                height: 9.0,
                depth: 6.0
            } : {
                width: 4.0,
                height: 6.0,
                depth: 6.0
            };

        

        const painting_pos = vertical_orientation
        ? [
            {
                position: vec3.fromValues(-1.99, 2.5, -4.0),
                rotation: 90.0,
                text_pos: vec3.fromValues(-1.98, 2.0, -5.0)
            },
            {
                position: vec3.fromValues(-1.99, 6.0, -4.0),
                rotation: 90.0,
                text_pos: vec3.fromValues(-1.98, 5.5, -5.0)
            },
            {
                position: vec3.fromValues(0.0, 2.5, -5.99),
                rotation: 0.0,
                text_pos: vec3.fromValues(1.0, 2.0, -5.98)
            },
            {
                position: vec3.fromValues(0.0, 6.0, -5.99),
                rotation: 0.0,
                text_pos: vec3.fromValues(1.0, 5.5, -5.98)
            },
            {
                position: vec3.fromValues(1.99, 2.5, -4.0),
                rotation: -90.0,
                text_pos: vec3.fromValues(1.98, 2.0, -3.0)
            },
            {
                position: vec3.fromValues(1.99, 6.0, -4.0),
                rotation: -90.0,
                text_pos: vec3.fromValues(1.98, 5.5, -3.0)
            }
        ] : [
            {
                position: vec3.fromValues(-3.99, 3.0, 0.0),
                rotation: 90.0,
                text_pos: vec3.fromValues(-3.98, 2.5, -1.0)
            },
            {
                position: vec3.fromValues(-3.99, 3.0, -3.5),
                rotation: 90.0,
                text_pos: vec3.fromValues(-3.98, 2.5, -4.5)
            },
            {
                position: vec3.fromValues(-1.75, 3.0, -5.99),
                rotation: 0.0,
                text_pos: vec3.fromValues(-0.75, 2.5, -5.98)
            },
            {
                position: vec3.fromValues(1.75, 3.0, -5.99),
                rotation: 0.0,
                text_pos: vec3.fromValues(2.75, 2.5, -5.98)
            },
            {
                position: vec3.fromValues(3.99, 3.0, 0.0),
                rotation: -90.0,
                text_pos: vec3.fromValues(3.98, 2.5, 1.0)
            },
            {
                position: vec3.fromValues(3.99, 3.0, -3.5),
                rotation: -90.0,
                text_pos: vec3.fromValues(3.98, 2.5, -2.5)
            }
        ];

        const text_spec: TextSpec[] = (vertical_orientation
        ? [
            {
                text: "defective",
                invert: false,
                rotation: 0.0,
                position: vec3.fromValues(1.0, 9.1, -5.9),
                size: 0.4
            },
            {
                text: "reflections",
                invert: true,
                rotation: 0.0,
                position: vec3.fromValues(1.0, 8.6, -5.9),
                size: 0.4
            }
        ] : [
            {
                text: "defective",
                invert: false,
                rotation: 0.0,
                position: vec3.fromValues(0.0, 5.6, -5.9),
                size: 0.4
            },
            {
                text: "reflections",
                invert: true,
                rotation: 0.0,
                position: vec3.fromValues(2.0, 5.6, -5.9),
                size: 0.4
            }
        ]).concat(...paintings.map((p, i) => {
                return {
                    text: p.title,
                    invert: false,
                    rotation: painting_pos[i].rotation,
                    position: painting_pos[i].text_pos,
                    size: 0.4
                } as TextSpec
            })
        );

        return {
            font_spec: {
                image_path: "/assets/font.png",
                atlas_path: "/assets/font.json"
            },
            text_spec,
            room_spec,
            model_specs: [
                {
                    name: "lamp",
                    model_file: "/assets/lamp.glb",
                    color_file: "/assets/lamp.jpg",
                    normal_file: "/assets/lamp.jpg"
                },
                {
                    name: "baseboard",
                    model_file: "/assets/baseboard.glb",
                    color_file: "/assets/ceiling-color.jpg",
                    normal_file: "/assets/ceiling-color.jpg"
                },
                {
                    name: "grok",
                    model_file: "/assets/grok.glb",
                    color_file: "/assets/grok.jpg",
                    normal_file: "/assets/grok.jpg"
                }
            ],
            painting_spec: {
                resolution: 64,
                paintings: paintings.map((p, i) => {
                    return {
                        ...p,
                        position: painting_pos[i].position,
                        orientation: vec3.fromValues(0.0, painting_pos[i].rotation, 0.0)
                    }
                })
            }
        };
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

        const aspect = this.graphics.viewport.width / this.graphics.viewport.height;
        const fov_y = 45.0 / 360.0 * 2 * Math.PI;
        const dist = this.scene_spec.room_spec.width / (aspect * Math.tan(fov_y / 2.0));
        const camera_target = vec3.fromValues(-2.0 * this.mouse_pos.x, 3.0 - 2.0 * this.mouse_pos.y, 0.5 * this.scene_spec.room_spec.depth + (aspect > 1.0 ? 1.0 : 0.5) * dist);
        vec3.lerp(camera.eye_pos, camera.eye_pos, camera_target, 1.0 - Math.exp(-3.0 * dt));
        camera.look_pos = vec3.fromValues(0.0, this.scene_spec.room_spec.height / 2.0, -1.0 * this.scene_spec.room_spec.depth);
        camera.update();

        const intersect_index = this.mouseIntersects()
        if (intersect_index !== null) {
            document.body.style.cursor = "pointer";
        } else {
            document.body.style.cursor = "auto";
        }

        const lamp_pivot = vec3.fromValues(0.0, this.scene_spec.room_spec.height, -2.0);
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
        for (const key of Object.keys(this.listeners)) {
            document.body.removeEventListener(key, this.listeners[key])
        }
        this.resize_observer.disconnect();
    }
}

export default function() {
    const canvas_ref = React.useRef<HTMLCanvasElement>(null);
    const [background, setBackgound] = React.useState<Gallery | null>(null);
    const navigate = useNavigate();

    const [expand_attributions, setExpandAttributions] = React.useState(false);

    React.useEffect(() => {
        if (canvas_ref.current === null) {
            return;
        }

        const gallery_background = new Gallery(
            canvas_ref.current,
            navigate
        );

        setBackgound(gallery_background);

        return () => {
            gallery_background.doHalt();
        }
    }, []);

    return <>
        <div className="attributions">
            {expand_attributions && paintings.map(p => {
                return <p>{p.title}: {p.attribution}</p>
            })}
            <p onClick={() => {
                setExpandAttributions(true);
                const handler = () => {
                    setExpandAttributions(false)
                    document.body.removeEventListener("click", handler);
                }
                document.body.addEventListener("click", handler);
            }}>Attributions</p>
        </div>
        <canvas ref={canvas_ref} style={{width: "100%", height: "100%", zIndex: 0, position: "fixed"}} />
    </>
}