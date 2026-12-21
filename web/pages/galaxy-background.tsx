import { vec3 } from "gl-matrix";
import React from "react";
import { useNavigate } from "react-router";
import { computeText, FontAtlas, GlassTextInstance } from "web/graphics/compute-text";
import { GalaxyGraphics } from "web/graphics/galaxy/galaxy-graphics";
import { selected_document_store, ui_store } from "web/stores/public-document-store";

// const link_assets = [
//     {link: "/articles/all/game%20design", label: ["Game Engine", "&Design"], model: "/assets/tank.glb", scale: 0.35, center: [1.5, 0.2, 0]},
//     {link: "/articles/review/music", label: ["Music", "Reviews"], model: "/assets/piano.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
//     {link: "/articles/poetry/all", label: ["Poetry", "&Literature"], model: "/assets/scroll.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
//     {link: "/articles/research/philosophy", label: ["Philosophy", "&Research"], model: "/assets/books.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
//     {link: "/articles/all/programming", label: ["Algorithms", "&Programming"], model: "/assets/computer.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
//     {link: "/articles/essay/all", label: ["Personal", "&Essays"], model: "/assets/window.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
// ];

const link_assets: Array<{link: string, label: string[], model: string, scale: number, center: [number, number, number], next_frame?: number}> = [
    {link: "", label: ["", ""], model: "/assets/tank.glb", scale: 0.35, center: [1.5, 0.2, 0]},
    {link: "", label: ["", ""], model: "/assets/piano.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
    {link: "/articles/poetry/all", label: ["Poetry", "&Literature"], model: "/assets/scroll.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
    {link: "", label: ["", ""], model: "/assets/books.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
    {link: "/articles/all/programming", label: ["Algorithms", "&Programming"], model: "/assets/computer.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
    {link: "/articles/essay/all", label: ["Personal", "&Essays"], model: "/assets/window.glb", scale: 0.35, center: [0.2, 0.2, 1.5]},
];

for (let i = 0; i < link_assets.length; i++) {
    const step_angle = 2.0 * Math.PI / link_assets.length;
    link_assets[i].center = [
        Math.cos(step_angle * i),
        0.1,
        Math.sin(step_angle * i)
    ]
}

let pause = localStorage.getItem("pause") === "true" || false;

const center_asset = {link: "/articles/all/all", center: [0.0, 0.0, 0.0], scale: 0.3}
class GalaxyBackground {
    private last_time: number;
    private graphics: GalaxyGraphics;
    private mouse_pos: [number, number] = [0.0, 0.0];
    private halt = false;
    private current_logo_text = ["defective", "reflections"];
    private base_logo_text = ["defective", "reflections"];
    private font_atlas: FontAtlas | null = null;
    private text_boxes: Array<{
        x0: number,
        y0: number,
        x1: number,
        y1: number
    }> = [];
    private listeners: {[index: string]: (evt: any) => any} = {}
    private resize_observer: ResizeObserver;

    public constructor(
        private canvas: HTMLCanvasElement,
        private navigate: (path: string) => void
    ) {
        this.graphics = new GalaxyGraphics(canvas);
        this.graphics.createFontAtlas("assets/font.json", "assets/font.png")
            .then(atlas => this.font_atlas = atlas)

        this.listeners = {
            mousemove: (evt: MouseEvent) => {
                this.mouse_pos = [
                    evt.clientX / document.body.clientWidth * 2.0 - 1.0,
                    -1.0 * (evt.clientY / document.body.clientHeight * 2.0 - 1.0)
                ];
            },
            touchmove: (evt: TouchEvent) => {
                evt.preventDefault();

                const touch = evt.touches.item(0);
                if (touch !== null) {
                    this.mouse_pos = [
                        touch.clientX / document.body.clientWidth * 2.0 - 1.0,
                        -1.0 * (touch.clientY / document.body.clientHeight * 2.0 - 1.0)
                    ];
                }
            },
            touchstart: (evt: TouchEvent) => {
                evt.preventDefault();
                
                const touch = evt.touches.item(0);
                if (touch !== null) {
                    this.mouse_pos = [
                        touch.clientX / document.body.clientWidth * 2.0 - 1.0,
                        -1.0 * (touch.clientY / document.body.clientHeight * 2.0 - 1.0)
                    ];
                }
            },
            click: (evt: PointerEvent) => {
                if ((evt.target as HTMLElement).closest(".nav-menu > li, .sidebar, .content-container")) {
                    return;
                }

                if ((evt.target as HTMLElement).closest(".admin")) {
                    return;
                }

                const i = this.mouseIntersectsText();
                if (i !== null) {
                    if (link_assets[i].link.length > 0) {
                        navigate(link_assets[i].link);
                    }
                }
                
                for (const path of [center_asset, ...link_assets]) {
                    if (this.mouseIntersects(path.center, path.scale)) {
                        if (path.link.length > 0) {
                            navigate(path.link);
                        }
                    }
                }
            }
        }

        for (const key of Object.keys(this.listeners)) {
            document.body.addEventListener(key, this.listeners[key]);
        }

        this.resize_observer = new ResizeObserver((elements) => {
            this.graphics.resize();
        });

        this.resize_observer.observe(document.body);

        this.last_time = performance.now();

        window.requestAnimationFrame(() => this.frame());
    }

    private mouseIntersectsText() {
        // TODO: Handle depth
        for (let i = 0; i < this.text_boxes.length && i < link_assets.length; i++) {
            const text_box = this.text_boxes[i];
            if (this.mouse_pos[0] >= text_box.x0
                && this.mouse_pos[0] <= text_box.x1
                && this.mouse_pos[1] >= text_box.y0
                && this.mouse_pos[1] <= text_box.y1
            ) {
                return i;
            }
        }

        return null
    }

    private mouseIntersects(center: vec3, radius: number) {
        const [ray_start, ray_dir] = this.graphics.camera.toWorldRay(this.mouse_pos);
        const a = vec3.dot(ray_dir, ray_dir);
        const origin_center = vec3.sub(vec3.create(), ray_start, center);
        const b = 2.0 * vec3.dot(ray_dir, origin_center);
        const c = vec3.dot(origin_center, origin_center) - radius * radius;
        const discriminant = b * b - 4.0 * a * c;
        return discriminant > 0.0;
    }

    public frame() { 
        const now = performance.now() / 1000.0;
        const dt = now - this.last_time;
        this.last_time = now;

        let intersect: boolean = false;
        let asset_index = 1;
        let highlighted_asset_index: number | null = null;
        for (const asset of link_assets) {
            if (this.mouseIntersects(asset.center, 0.3)) {
                intersect = true;
                highlighted_asset_index = asset_index;
            }

            asset_index += 1;
        }

        for (const asset of link_assets) {
            if (asset.link.length === 0) {
                for (let line = 0; line < asset.label.length; line++) {
                    if (asset.label[line].length === 0) {
                        let text = "";
                        for (let i = 0; i < 10; i++) {
                            text += String.fromCharCode("0".charCodeAt(0) + (Math.random() * 74));
                        }
                        asset.label[line] = text;
                        asset.next_frame = now + Math.random()
                    } else if (asset.next_frame !== undefined && asset.next_frame <= now) {
                        asset.next_frame = now + 0.2 * Math.random();
                        const line_index = Math.floor(Math.random() * asset.label.length)
                        const char_index = Math.floor(Math.random() * asset.label[line_index].length);
                        const text = asset.label[line_index]
                        asset.label[line_index] = text.slice(0, char_index) + String.fromCharCode("0".charCodeAt(0) + (Math.random() * 74)) + text.slice(char_index + 1);
                    }
                }
            }
        }

        if (intersect || this.mouseIntersects(center_asset.center, center_asset.scale) || this.mouseIntersectsText() !== null) {
            document.body.style.cursor = "pointer";
        } else {
            document.body.style.cursor = "auto";
        }

        if (Math.floor(now) % 4.0 === 0.0) {
            if (this.current_logo_text[0] === this.base_logo_text[0] && this.current_logo_text[1] === this.base_logo_text[1]) {
                const line_index = Math.floor(Math.random() * 1.99999);
                const letter_index = Math.floor(Math.random() * this.base_logo_text[line_index].length - 0.0000001);
                this.current_logo_text[line_index] = this.base_logo_text[line_index].slice(0, letter_index) + this.base_logo_text[line_index].slice(letter_index + 1, this.base_logo_text[line_index].length);
            }
        } else {
            this.current_logo_text = [...this.base_logo_text]
        }

        const text_objects: GlassTextInstance[] = [];

        const calcHeight = (pos: vec3) => {
            const world_bottom = vec3.add(vec3.create(), pos, vec3.fromValues(0.0, 0.0, 0.0));
            const world_top = vec3.add(vec3.create(), pos, vec3.fromValues(0.0, 0.05, 0.0));
            const bottom_center = this.graphics.camera.toScreenPos(world_bottom);
            const top_center = this.graphics.camera.toScreenPos(world_top);
            return top_center[1] - bottom_center[1];
        }

        if (this.font_atlas !== null) {
            this.text_boxes = [];
            
            for (let i = 0; i < link_assets.length; i++) {
                const asset = link_assets[i];
                
                const height_ratio = calcHeight(asset.center) / calcHeight([0, 0, 0])
                const em = 1.5 * height_ratio
                const bottom_center = this.graphics.camera.toScreenPos([asset.center[0], asset.center[1] + 0.1, asset.center[2]]);
                const text_object: GlassTextInstance = {
                    lines: asset.label.map(label => ({text: label, invert: false})),
                    em,
                    bottom_center: [0.5 * (bottom_center[0] + 1.0), 0.5 * (bottom_center[1] + 1.0)]
                };

                text_objects.push(text_object);

                const metrics = computeText(this.font_atlas, [text_object], this.graphics.viewport);
                const extent = {
                    x0: Infinity, x1: 0, y0: Infinity, y1: 0
                }
                for (const rect of metrics.text_rects) {
                    const [left, top, width, height] = rect;
                    extent.x0 = Math.min(extent.x0, left);
                    extent.x1 = Math.max(extent.x1, left + width);
                    extent.y0 = Math.min(extent.y0, top);
                    extent.y1 = Math.max(extent.y1, top + height);
                }
                this.text_boxes.push({
                    x0: extent.x0 * 2 - 1,
                    x1: extent.x1 * 2 - 1,
                    y0: extent.y0 * 2 - 1,
                    y1: extent.y1 * 2 - 1,
                });
            }
        }

        this.graphics.frame({
            font_atlas: this.font_atlas,
            mouse_pos: this.mouse_pos,
            particle_field: {
                assets: [
                    {path: "/assets/terrain2.glb", scale: [1.0, 1.0, 1.0], translate: [0, 0, 0]},
                    ...link_assets.map(asset => ({
                        path: asset.model,
                        scale: [asset.scale, asset.scale, asset.scale],
                        translate: asset.center
                    }))
                ],
                highlighted_asset_index,
                mouse_ray: this.graphics.camera.toWorldRay(this.mouse_pos)
            },
            glass_text: [
                {
                    lines: [
                        {text: this.current_logo_text[0], invert: false},
                        {text: this.current_logo_text[1], invert: true}
                    ],
                    em: 4.0,
                    bottom_left: [0.01, 0.01]
                },
                ...text_objects
            ]
        });

        if (!this.halt && !pause) {
            window.requestAnimationFrame(() => this.frame());
        }
    }

    public doHalt() {
        this.halt = true;

        for (const key of Object.keys(this.listeners)) {
            document.body.addEventListener(key, this.listeners[key]);
        }

        this.resize_observer.disconnect();
    }
}

export default function() {
    const navigate = useNavigate();
    const ui_actions = ui_store.useActions();
    const selected_doc_actions = selected_document_store.useActions();
    const graphics_canvas = React.useRef<HTMLCanvasElement>(null);
    const [graphics_background, setGraphicsBackground] = React.useState<GalaxyBackground | null>(null);
    const [internalPause, setInternalPause] = React.useState(pause);

    React.useEffect(() => {
        if (graphics_canvas.current === null) {
            return;
        }

        const background = new GalaxyBackground(
            graphics_canvas.current,
            (path: string) => {
                selected_doc_actions.clear();
                ui_actions.setHide(false);
                navigate(path);

            }
        );
        
        setGraphicsBackground(background);

        return () => {
            background.doHalt();
        }

    }, [])

    return <>
        <canvas ref={graphics_canvas} style={{width: "100%", height: "100%", zIndex: 0, position: "fixed"}} />
        <button
            style={{position: "absolute", right: "0", zIndex: "10000", opacity: "30%"}}
            onClick={() => {
                if (!pause) {
                    pause = true;
                    setInternalPause(pause);
                    localStorage.setItem("pause", "true");
                } else {
                    pause = false;
                    setInternalPause(pause);
                    localStorage.setItem("pause", "false");
                    graphics_background && graphics_background.frame()
                }
            }}
        >
            {!internalPause && <i className="fa-solid fa-pause"></i>}
            {internalPause && <i className="fa-solid fa-play"></i>}
        </button>
    </>;
}