import { mat4, vec2 } from "gl-matrix";
import { Viewport } from "./camera";

interface Glyph {
    unicode: number;
    advance: number;
    planeBounds: {
        left: number;
        bottom: number;
        right: number;
        top: number;
    },
    atlasBounds: {
        left: number;
        bottom: number;
        right: number;
        top: number;
    }
}


export interface FontAtlasData {
    atlas: {
        type: "string",
        distanceRange: number;
        distanceRangeMiddle: number;
        size: number;
        width: number;
        height: number;
        yOrigin: string;
        grid: {
            cellWidth: number;
            cellheight: number;
            columns: number;
            rows: number;
            originY: number;
        }
    }
    metrics: {
        emSize: number;
        lineHeight: number;
        ascender: number;
        descender: number;
        underlineY: number;
        underlineThickness: number;
    }
    glyphs: Glyph[];
    kerning: {
        unicode1: number;
        unicode2: number;
        advance: number;
    }[];
}

export interface FontAtlas extends FontAtlasData{
    json_path: string;
    image_path: string;
    texture: WebGLTexture;
}


export interface TextMetrics {
    glyph_rects: number[][],
    char_rects: number[][],
    text_rects: number[][],
    char_count: number
}

export interface GlassTextInstance {
    em: number;
    top_left?: vec2;
    bottom_center?: vec2;
    bottom_left?: vec2;
    transform?: mat4;
    lines: {text: string, invert: boolean}[];
}

export function computeText(font_atlas: FontAtlas, text_instances: GlassTextInstance[], viewport: Viewport, world_size = false): TextMetrics {
    if (!font_atlas) {
        return {
            glyph_rects: [],
            char_rects: [],
            text_rects: [],
            char_count: 0
        }
    }

    const glyph_rects: number[][] = [];
    const char_rects: number[][] = [];
    const text_rects: number[][] = [];
    let max_height: number = 0;

    const glyph_map = new Map<number, Glyph>();
    for (const glyph of font_atlas.glyphs) {
        glyph_map.set(glyph.unicode, glyph);
        const height = glyph.planeBounds.top - glyph.planeBounds.bottom;
        max_height = Math.max(max_height, height);
    }

    const kerning_map = new Map<number, Map<number, number>>();
    for (const kerning of font_atlas.kerning) {
        if (!kerning_map.has(kerning.unicode1)) {
            kerning_map.set(kerning.unicode1, new Map());
        }

        const advance_map = kerning_map.get(kerning.unicode1);
        advance_map?.set(kerning.unicode2, kerning.advance);
    }

    let char_count = 0;

    for (const text_instance of text_instances) {
        let h_cursor = 0;
        let v_cursor = 0;
        const em = world_size
        ? [
            0.5 * text_instance.em,
            0.5 * text_instance.em / max_height
            //text_instance.em / max_height,
        ] : [
            text_instance.em * 16 / viewport.width,
            text_instance.em * 16 / viewport.height / max_height
        ];
        let line_widths: number[] = [];
        let total_height = 0;
        let total_width = 0;

        const text_lines = text_instance.lines;

        for (const line of text_lines) {
            const text = line.text;

            let line_width = 0;
            for (let i = 0; i < text.length; i++) {
                const char = text[i];
                const char_code = char.charCodeAt(0);
                const glyph = glyph_map.get(char_code);
                if (!glyph) {
                    h_cursor += 0.25 * em[0];
                    continue;
                }

                if (i > 0) {
                    const advance_map = kerning_map.get(text.charCodeAt(i - 1));
                    if (advance_map !== undefined) {
                        const advance = advance_map.get(text.charCodeAt(i));
                        if (advance !== undefined) {
                            h_cursor += em[0] * advance;
                        }
                    }
                }

                const x = h_cursor + (em[0] * glyph.planeBounds.left);
                const w = (h_cursor + (em[0] * glyph.planeBounds.right)) - x;
                h_cursor += em[0] * glyph.advance;
                line_width = h_cursor;
            }
            line_widths.push(line_width);
            total_width = Math.max(total_width, line_width);
            v_cursor -= em[1] / max_height * (1 + font_atlas.metrics.lineHeight);
            h_cursor = 0;
        }

        total_height = text_lines.length * (em[1] * max_height * (1 + font_atlas.metrics.lineHeight));

        let top_left: vec2 = [0.0, 0.0];
        if (text_instance.top_left) {
            top_left = text_instance.top_left;
        }
        else if (text_instance.bottom_center) {
            top_left = [
                text_instance.bottom_center[0] - (total_width / 2.0),
                text_instance.bottom_center[1] + total_height
            ];
        } else if (text_instance.bottom_left) {
            top_left = [
                text_instance.bottom_left[0],
                text_instance.bottom_left[1] + total_height
            ]
        }

        text_rects.push([top_left[0] - 0.005, top_left[1] - total_height - 0.005, total_width + 0.01, total_height + 0.01]);

        h_cursor = top_left[0];
        //v_cursor = top_left[1] - em[1] * max_height * (1 + this.font_atlas.metrics.lineHeight);
        v_cursor = top_left[1] - em[1] * max_height * (1 + font_atlas.metrics.lineHeight);
        for (let line_index = 0; line_index < text_lines.length; line_index++) {
            const line = text_lines[line_index];
            const text = line.text;
            const line_width = line_widths[line_index];
            const line_offset = (total_width - line_width) / 2.0;

            if (!line.invert) {
                h_cursor = top_left[0] + line_offset;
            } else {
                h_cursor = top_left[0] + total_width - line_offset
            }

            const text_dir = line.invert ? -1.0 : 1.0;
            
            for (let i = 0; i < text.length; i++) {
                const char = text[i];
                const char_code = char.charCodeAt(0);
                const glyph = glyph_map.get(char_code);
                if (!glyph) {
                    h_cursor += text_dir * 0.25 * em[0];
                    continue;
                }

                char_count += 1;

                if (i > 0) {
                    const advance_map = kerning_map.get(text.charCodeAt(i - 1));
                    if (advance_map !== undefined) {
                        const advance = advance_map.get(text.charCodeAt(i));
                        if (advance !== undefined) {
                            h_cursor += text_dir * em[0] * advance;
                        }
                    }
                }

                if (!line.invert) {
                    const x = h_cursor + (em[0] * glyph.planeBounds.left);
                    const y = v_cursor + (em[1] * glyph.planeBounds.bottom);
                    const w = ((h_cursor + (em[0] * glyph.planeBounds.right)) - x);
                    const h = (v_cursor + (em[1] * glyph.planeBounds.top)) - y;
                    char_rects.push([
                        x,
                        y,
                        w,
                        h,
                    ]);
                } else {
                    const x = h_cursor - (em[0] * glyph.planeBounds.left);
                    const y = v_cursor + (em[1] * glyph.planeBounds.bottom);
                    const w = (h_cursor - (em[0] * glyph.planeBounds.right)) - x;
                    const h = (v_cursor + (em[1] * glyph.planeBounds.top)) - y;
                    char_rects.push([
                        x,
                        y,
                        w,
                        h,
                    ]);
                }

                h_cursor += text_dir * em[0] * glyph.advance;

                if (!line.invert) {
                    glyph_rects.push([
                        glyph.atlasBounds.left / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.bottom / font_atlas.atlas.height,
                        glyph.atlasBounds.right / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.top / font_atlas.atlas.height,
                    ]);
                } else {
                    glyph_rects.push([
                        glyph.atlasBounds.left / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.top / font_atlas.atlas.height,
                        glyph.atlasBounds.right / font_atlas.atlas.width,
                        1.0 - glyph.atlasBounds.bottom / font_atlas.atlas.height
                    ]);
                }
            }

            v_cursor -= em[1] * (1 + font_atlas.metrics.lineHeight);
            h_cursor = 0;
        }
    }

    return {
        glyph_rects,
        char_rects,
        text_rects,
        char_count
    }
}
