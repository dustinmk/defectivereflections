import { mat4, vec4, vec3, mat3, vec2 } from "gl-matrix";

export interface Viewport {
    width: number;
    height: number;
}

export class Camera {
    public eye_pos = vec3.fromValues(1, 0, 0); 
    public look_pos = vec3.fromValues(0, 0, 0);
    public eye_dir = vec3.fromValues(1, 0, 0);
    public projection = mat4.identity(mat4.create()); 
    public perspective = mat4.identity(mat4.create()); 

    public constructor(private viewport: Viewport) {
    }

    public resize(viewport: Viewport) {
        this.viewport = viewport;
    }

    public frame(now: number) {
        //now = 0.0;
        const aspect = this.viewport.width / this.viewport.height;
        this.eye_pos = vec3.fromValues(3.0 * Math.sin(0.1 * now / 1000.0), Math.max(1.0, 2.0 / aspect), 3.0 * Math.cos(0.1 * now / 1000.0));
        this.look_pos = vec3.fromValues(0.0, 0.0, 0.0);
        this.eye_dir = vec3.sub(vec3.create(), this.look_pos, this.eye_pos);
        vec3.normalize(this.eye_dir, this.eye_dir);
        this.projection = mat4.lookAt(mat4.create(), this.eye_pos, this.look_pos, [0, 1, 0]);

        const angle = Math.tan(1.5 / vec3.len(this.eye_pos));
        this.perspective = mat4.perspective(mat4.create(), angle * 2.0 / aspect, aspect, 0.01, 100.0);
    }

    public update() {
        const aspect = this.viewport.width / this.viewport.height;
        vec3.normalize(this.eye_dir, this.eye_dir);
        this.projection = mat4.lookAt(mat4.create(), this.eye_pos, this.look_pos, [0, 1, 0]);
        this.perspective = mat4.perspective(mat4.create(), 45.0 / 360.0 * 2 * Math.PI, aspect, 0.01, 100.0);
    }

    public toWorldRay(screen_ray: vec2) {
        const transform = mat4.mul(mat4.create(), this.perspective, this.projection);
        const inv_transform = mat4.invert(mat4.create(), transform);
        if (inv_transform === null) {
            throw new Error("Couldn't invert projection matrix");
        }
        const near_plane_point = vec3.transformMat4(vec3.create(), vec3.fromValues(screen_ray[0], screen_ray[1], 1.0), inv_transform);
        const ray_dir = vec3.sub(vec3.create(), near_plane_point, this.eye_pos);
        vec3.normalize(ray_dir, ray_dir);
        const ray_start = this.eye_pos;

        return [ray_start, ray_dir] as [vec4, vec4];
    }

    public toScreenPos(world_pos: vec3) {
        const transform = mat4.mul(mat4.create(), this.perspective, this.projection);
        return vec3.transformMat4(vec3.create(), world_pos, transform);
    }
}