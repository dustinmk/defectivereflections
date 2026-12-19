import React from "react";
import { GalleryGraphics } from "web/graphics/gallery/gallery-graphics";


class Gallery {
    private graphics: GalleryGraphics;
    private last_time: number;
    private halt = false;

    public constructor(canvas: HTMLCanvasElement) {
        this.graphics = new GalleryGraphics(canvas, [{
            name: "guy",
            model_file: "assets/guy.glb",
            color_file: "assets/guy.jpg",
            normal_file: "assets/guy.jpg"
        }]);
        this.last_time = performance.now() / 1000.0;

        window.requestAnimationFrame(() => this.frame());
    }

    private frame() {
        const now = performance.now() / 1000.0;
        const dt = now - this.last_time;
        this.last_time = now;

        this.graphics.frame();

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