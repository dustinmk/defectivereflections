import { mat4, quat, vec3, vec4 } from "gl-matrix";
import { Scene } from "./gallery-frame";
import { SceneSpec } from "./gallery-graphics";


export class Simulation {
    private guys: Guy[] = [];

    public constructor(private readonly scene_spec: SceneSpec) {
        for (let i = 0; i < 4; i++) { this.guys.push(new Guy(scene_spec)) };
    }

    public frame(scene: Scene) {
        for (const guy of this.guys) {
            const [pos, rot] = guy.frame(scene);

            scene.models.push({
                "name": "guy",
                transform: mat4.fromRotationTranslation(
                    mat4.create(),
                    rot,
                    pos
                )
            });
        }

        scene.paintings = this.scene_spec.painting_spec.paintings.map((p, i) => {
            return {
                image_index: i,
                ripple_start: null,
                transform: mat4.fromRotationTranslationScaleOrigin(
                    mat4.create(),
                    quat.fromEuler(quat.create(), p.orientation[0], p.orientation[1], p.orientation[2]),
                    p.position,
                    vec4.fromValues(3.0, 3.0, 3.0, 1.0),
                    vec4.fromValues(0.0, 0.0, 0.0, 1.0)
                )
            }
        });

        return scene;
    }
}


interface Action {
    frame(scene: Scene): Action | null;
}

class Guy {
    public pos = vec3.fromValues(0.0, 0.0, 0.0);
    public dir = vec3.normalize(vec3.create(), vec3.fromValues(Math.random(), 0.0, Math.random()));
    public goal_dir = vec3.clone(this.dir)
    public speed = Math.random() + 0.5;
    public vel = vec3.fromValues(0.0, 0.0, 0.0);
    private action: Action | null;

    public constructor(private readonly spec: SceneSpec) {
        this.pos = vec3.fromValues(
            Math.random() * 2.0 * spec.room_spec.width - spec.room_spec.width,
            0.0,
            Math.random() * 2.0 * spec.room_spec.depth - spec.room_spec.depth)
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

        return [this.pos, quat.rotationTo(quat.create(), vec3.fromValues(0.0, 0.0, 1.0), this.dir)];
    }

}

class MoveAction implements Action {
    private start_pos: vec3;
    private end_move: number;
    private dist: number;

    constructor(private guy: Guy, private start_time: number, private readonly spec: SceneSpec) {
        this.start_pos = vec3.clone(guy.pos);
        this.end_move = start_time + Math.random() * 5.0 + 2.0;
        this.dist = 0;
    }

    public frame(scene: Scene) {
        if (scene.time > this.end_move) {
            return new WaitAction(this.guy, scene.time, this.spec);
        }

        let new_pos = vec3.scaleAndAdd(vec3.create(), this.guy.pos, this.guy.dir, scene.dt);
        if (new_pos[0] < -1.0 * this.spec.room_spec.width || new_pos[0] > this.spec.room_spec.width) {
            this.guy.dir[0] = -1.0 * this.guy.dir[0];
        } else if (new_pos[2] < -1.0 * this.spec.room_spec.depth || new_pos[2] > this.spec.room_spec.depth) {
            this.guy.dir[2] = -1.0 * this.guy.dir[2];
        }
        
        const peak_height = 0.5;
        const gravity = 9.81

        // Solution to y'' = -g, y' = -gt + v_0, and f(x) = ax^2 + bx + c
        const b = 0.0;
        const p = this.guy.speed * Math.sqrt(2 * peak_height / gravity);        
        const a = -peak_height / (p * p);
        const x = (this.dist % (2.0 * p) - p);
        const height = a * x * x + b * x + peak_height;

        vec3.scaleAndAdd(this.guy.pos, this.guy.pos, this.guy.dir, scene.dt);
        this.dist += scene.dt;
        this.guy.vel = vec3.scale(this.guy.vel, this.guy.dir, this.guy.speed);
        this.guy.vel[1] = -gravity * x / this.guy.speed / this.guy.speed;
        this.guy.pos[1] = height;

        return null;
    }
}

class WaitAction {
    private next_turn: number;
    private end_wait: number;
    private goal_turn: vec3;
    
    constructor(private guy: Guy, private start_time: number, private readonly spec: SceneSpec) {
        this.next_turn = start_time + Math.random() * 1.0 + 0.25;
        this.end_wait = start_time + Math.random() * 5.0 + 2.0;
        this.goal_turn = vec3.clone(guy.dir);
    }

    public frame(scene: Scene) {
        if (scene.time > this.next_turn) {
            this.goal_turn = vec3.normalize(vec3.create(), vec3.fromValues(2.0 * Math.random() - 1.0, 0.0, 2.0 * Math.random() - 1.0));
            this.next_turn = scene.time + Math.random() * 1.0 + 0.25;
        }

        if (scene.time > this.end_wait) {
            return new MoveAction(this.guy, scene.time, this.spec);
        }

        this.guy.pos[1] = Math.max(0.0, scene.dt * this.guy.vel[1] + this.guy.pos[1]);
        this.guy.vel[1] -= scene.dt * 9.81;
        if (this.guy.pos[1] <= 0.0) {
            this.guy.vel[1] = 0.0;
        }

        vec3.lerp(this.guy.dir, this.guy.dir, this.goal_turn, 1.0 - Math.exp(-8.0 * scene.dt));
        vec3.normalize(this.guy.dir, this.guy.dir);

        return null;
    }
}
