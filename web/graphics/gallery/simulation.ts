import { mat4, quat, vec3, vec4 } from "gl-matrix";
import { Scene } from "./gallery-frame";
import { SceneSpec } from "./gallery-graphics";
import { PaintingInstance, PaintingSpec } from "./painting-draw";
import { del } from "web/api/api";


export class Simulation {
    private groks: Grok[] = [];
    private paintings: PaintingInstance[] = [];

    public constructor(private readonly scene_spec: SceneSpec) {
        for (let i = 0; i < 4; i++) { this.groks.push(new Grok(scene_spec)) };

        this.paintings = this.scene_spec.painting_spec.paintings.map((p, i) => {
            return {
                image_index: i,
                ripple_start: null,
                transform: mat4.fromRotationTranslationScaleOrigin(
                    mat4.create(),
                    quat.fromEuler(quat.create(), 0.0, p.orientation[1], 0.0),
                    p.position,
                    vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                    vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                )
            }
        });
    }

    public resize() {
        for (const grok of this.groks) {
            const room = this.scene_spec.room_spec;
            if (grok.pos[0] < -1.0 * room.width || grok.pos[1] > room.width || grok.pos[2] < -1.0 * room.depth || grok.pos[2] > room.depth) {
                const spawn_x = this.scene_spec.room_spec.width - 0.5;
                const spawn_z = this.scene_spec.room_spec.depth - 0.5;
                grok.pos = vec3.fromValues(
                    Math.random() * 2.0 * spawn_x - spawn_x,
                    0.0,
                    -1.0 * Math.random() * spawn_z
                );
            }
        }

        this.paintings = this.scene_spec.painting_spec.paintings.map((p, i) => {
            return {
                image_index: i,
                ripple_start: null,
                transform: mat4.fromRotationTranslationScaleOrigin(
                    mat4.create(),
                    quat.fromEuler(quat.create(), 0.0, p.orientation[1], 0.0),
                    p.position,
                    vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                    vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                )
            }
        });
    }

    public frame(scene: Scene) {
        scene.paintings = this.paintings;

        scene.models.push({
            name: "baseboard",
            transform: mat4.fromRotationTranslationScale(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, 0.0, 0.0),
                vec3.fromValues(-this.scene_spec.room_spec.width, 0.0, this.scene_spec.room_spec.depth),
                vec3.fromValues(1.0, 1.0, 2 * this.scene_spec.room_spec.depth)
            )
        }, {
            name: "baseboard",
            transform: mat4.fromRotationTranslationScale(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, 180, 0.0),
                vec3.fromValues(this.scene_spec.room_spec.width, 0.0, -this.scene_spec.room_spec.depth),
                vec3.fromValues(1.0, 1.0, 2 * this.scene_spec.room_spec.depth)
            )
        }, {
            name: "baseboard",
            transform: mat4.fromRotationTranslationScale(
                mat4.create(),
                quat.fromEuler(quat.create(), 0.0, -90.0, 0.0),
                vec3.fromValues(-this.scene_spec.room_spec.width, 0.0, -this.scene_spec.room_spec.depth),
                vec3.fromValues(1.0, 1.0, 2 * this.scene_spec.room_spec.width)
            )
        })

        for (const grok of this.groks) {
            const [pos, rot] = grok.frame(scene);

            if (grok.visible) {
                scene.models.push({
                    name: "grok",
                    transform: mat4.fromRotationTranslation(
                        mat4.create(),
                        rot,
                        pos
                    )
                });
            }
        }

        return scene;
    }
}


interface Action {
    frame(scene: Scene): Action | null;
}

class Grok {
    public pos = vec3.fromValues(0.0, 0.0, 0.0);
    public dir = vec3.normalize(vec3.create(), vec3.fromValues(Math.random(), 0.0, Math.random()));
    public goal_dir = vec3.clone(this.dir)
    public speed = Math.random() + 0.5;
    public vel = vec3.fromValues(0.0, 0.0, 0.0);
    private action: Action | null;
    public visible = true;

    public constructor(private readonly spec: SceneSpec) {
        const spawn_x = spec.room_spec.width - 0.5;
        const spawn_z = spec.room_spec.depth - 0.5;
        this.pos = vec3.fromValues(
            Math.random() * 2.0 * spawn_x - spawn_x,
            0.0,
            -1.0 * Math.random() * spawn_z)
        this.action = null;
    }

    public frame(scene: Scene): [vec3, quat] {
        if (this.action === null) {
            this.action = new MoveAction(this, scene.time, this.spec);
        }
        
        const next_action = this.action.frame(scene);
        if (next_action !== null) {
            this.action = next_action;
        }

        const yaw = Math.atan2(this.dir[0], this.dir[2]);
        const pitch = Math.asin(Math.max(-1.0, Math.min(1.0, this.dir[1])));
        const rot = quat.create();
        quat.rotateY(rot, rot, yaw);
        quat.rotateX(rot, rot, -pitch);

        return [this.pos, rot];
    }

}

class MoveAction implements Action {
    private start_pos: vec3;
    private end_move: number;
    private dist: number;

    constructor(private grok: Grok, private start_time: number, private readonly spec: SceneSpec) {
        this.start_pos = vec3.clone(grok.pos);
        this.end_move = start_time + Math.random() * 5.0 + 2.0;
        this.dist = 0;
    }

    public frame(scene: Scene) {
        if (scene.time > this.end_move) {
            return new WaitAction(this.grok, scene.time, this.spec);
        }

        const max_x = this.spec.room_spec.width - 0.5;
        const min_x = -1.0 * max_x;
        const min_z = -1.0 * (this.spec.room_spec.depth - 0.5);
        const max_z = 0.0 ; //this.spec.room_spec.depth / 2.0;

        let new_pos = vec3.scaleAndAdd(vec3.create(), this.grok.pos, this.grok.dir, scene.dt);
        if (new_pos[0] < min_x) {
            this.grok.dir[0] = Math.abs(this.grok.dir[0])
        }
        if (new_pos[0] > max_x) {
            this.grok.dir[0] = -1.0 * Math.abs(this.grok.dir[0])
        }
        if (new_pos[2] < min_z) {
            this.grok.dir[2] = Math.abs(this.grok.dir[2])
        }
        if (new_pos[2] > max_z) {
            this.grok.dir[2] = -1.0 * Math.abs(this.grok.dir[2])
        }
        
        const peak_height = 0.5;
        const gravity = 9.81

        // Solution to y'' = -g, y' = -gt + v_0, and f(x) = ax^2 + bx + c
        const b = 0.0;
        const p = this.grok.speed * Math.sqrt(2 * peak_height / gravity);        
        const a = -peak_height / (p * p);
        const x = (this.dist % (2.0 * p) - p);
        const height = a * x * x + b * x + peak_height;

        vec3.scaleAndAdd(this.grok.pos, this.grok.pos, this.grok.dir, scene.dt);
        this.dist += scene.dt;
        this.grok.vel = vec3.scale(this.grok.vel, this.grok.dir, this.grok.speed);
        this.grok.vel[1] = -gravity * x / this.grok.speed / this.grok.speed;
        this.grok.pos[1] = height;

        return null;
    }
}

class WaitAction {
    private next_turn: number;
    private end_wait: number;
    private goal_turn: vec3;
    
    constructor(private grok: Grok, private start_time: number, private readonly spec: SceneSpec) {
        this.next_turn = start_time + Math.random() * 1.0 + 0.25;
        this.end_wait = start_time + Math.random() * 5.0 + 2.0;
        this.goal_turn = vec3.clone(grok.dir);
    }

    public frame(scene: Scene) {
        if (scene.time > this.next_turn) {

            const t = Math.random();
            if (t < 0.8) {
                const target_painting = this.spec.painting_spec.paintings[Math.floor(Math.random() * this.spec.painting_spec.paintings.length)];
                this.goal_turn = vec3.normalize(vec3.create(), vec3.sub(vec3.create(), target_painting.position, this.grok.pos));
            } else {
                this.goal_turn = vec3.normalize(vec3.create(), vec3.sub(vec3.create(), scene.eye_pos, this.grok.pos));
            }

            //this.goal_turn = vec3.normalize(vec3.create(), vec3.fromValues(2.0 * Math.random() - 1.0, 0.0, 2.0 * Math.random() - 1.0));
            this.next_turn = scene.time + Math.random() * 1.0 + 0.5;
        }

        if (scene.time > this.end_wait) {
            this.grok.dir[1] = 0;
            vec3.normalize(this.grok.dir, this.grok.dir);

            const t = Math.random();
            if (t > 0.8) {
                return new MoveAction(this.grok, scene.time, this.spec);
            } else {
                return new JumpAction(this.grok, this.spec, Math.floor(this.spec.painting_spec.paintings.length * Math.random()))
            }
        }

        this.grok.pos[1] = Math.max(0.0, scene.dt * this.grok.vel[1] + this.grok.pos[1]);
        this.grok.vel[1] -= scene.dt * 9.81;
        if (this.grok.pos[1] <= 0.0) {
            this.grok.vel[1] = 0.0;
        }

        vec3.lerp(this.grok.dir, this.grok.dir, this.goal_turn, 1.0 - Math.exp(-4.0 * scene.dt));
        vec3.normalize(this.grok.dir, this.grok.dir);

        return null;
    }
}

class JumpAction {
    private start_pos: vec3;
    private v0: vec3 = vec3.fromValues(0.0, 0.0, 0.0);
    private start_wait: number | null = null;
    private wait_time: number;
    private exit_time: number | null = null;
    
    constructor(private grok: Grok, private readonly spec: SceneSpec, private painting_index: number) {
        const painting_spec = this.spec.painting_spec.paintings[this.painting_index]
        const painting_center = painting_spec.position;

        this.start_pos = vec3.clone(grok.pos);
        this.wait_time = Math.random() * 5.0 + 0.5;

        const delta = vec3.sub(vec3.create(), painting_center, this.start_pos);

        const g = 9.81;
        const t = Math.sqrt(2.0 * delta[1] / g);
        this.v0 = vec3.fromValues(
            delta[0] / t,
            g * t,
            delta[2] / t
        )
    }

    public frame(scene: Scene) {
        const painting_spec = this.spec.painting_spec.paintings[this.painting_index]
        const painting_center = painting_spec.position;

        if (!this.exit_time && this.start_wait === null) {
            
            if (vec3.dist(painting_center, this.grok.pos) > 2.0) {
                this.grok.dir = vec3.normalize(vec3.create(), vec3.sub(vec3.create(), painting_center, this.grok.pos));
            }

            vec3.scaleAndAdd(this.grok.pos, this.grok.pos, this.v0, scene.dt);
            this.v0[1] -= 9.81 * scene.dt;

            const painting_floor = vec3.clone(painting_center);
            painting_floor[1] = 0.0;
            if (
                this.grok.pos[0] < -this.spec.room_spec.width - 0.0
                || this.grok.pos[0] > this.spec.room_spec.width + 0.0
                || this.grok.pos[2] < -this.spec.room_spec.depth - 0.0
                || this.grok.pos[2] > this.spec.room_spec.depth + 0.0

            ) {
                scene.paintings[this.painting_index].ripple_start = scene.time;
                this.start_wait = scene.time;
                this.grok.visible = false;
            }

        } else if (!this.exit_time && this.start_wait !== null && scene.time > this.start_wait + this.wait_time) {
            this.grok.pos = vec3.clone(painting_center);
            const rad = painting_spec.orientation[1] / 360 * 2 * Math.PI;
            this.grok.dir = vec3.fromValues(
                Math.sin(rad),
                0.0,
                Math.cos(rad)
            )
            this.exit_time = scene.time;
            scene.paintings[this.painting_index].ripple_start = scene.time;
            this.grok.visible = true;

        } else if (this.exit_time && this.grok.pos[1] > 0.001) {
            vec3.scaleAndAdd(this.grok.pos, this.grok.pos, this.grok.dir, this.grok.speed * scene.dt);
            const fall_time = scene.time - this.exit_time;
            this.grok.pos[0] += this.grok.dir[0] * this.grok.speed * scene.dt;
            this.grok.pos[1] = Math.max(0.0, painting_center[1] - 0.5 * 9.81 * fall_time * fall_time);
            this.grok.pos[2] += this.grok.dir[2] * this.grok.speed * scene.dt;

        } else if (this.exit_time) {
            return new MoveAction(this.grok, scene.time, this.spec);
        }

        return null;
    }
}
