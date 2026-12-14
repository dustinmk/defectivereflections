import path from "path";
import express from "express";
import session from "express-session";
import RedisStore from "connect-redis";
import * as redis from "redis";
import config from "server/config";

declare module "express-session" {
    interface SessionData {
        username: string;
        roles: string[];
    }
}

const app = express();

app.use(express.json({ limit: "4mb" }));
app.set("trust proxy", 1);

// https://www.npmjs.com/package/connect-redis

const redis_client = redis.createClient({
    url: `redis://:${config.redis.password}@${config.redis.host}:${config.redis.port}`
});

redis_client.connect().catch(console.error);
const redis_store = new RedisStore({
    client: redis_client,
    prefix: "web:"
});

redis_client.on("error", err => {
    console.error(err);
})

// TODO: secret generated in db, pass array of secrets to session
app.use(session({
    store: redis_store,
    secret: config.session_secret,
    resave: false,
    saveUninitialized: false,
    cookie: process.env.DEBUG === "true"
        ? {
            secure: false,
            httpOnly: false,
            maxAge: 1000 * 60 * 10
        }
        : {
            secure: true,
            httpOnly: true,
            maxAge: 1000 * 60 * 10
        }
}));

// Forwards rejections from async route handlers to Express's error handling instead of crashing the process
export const err = (handler: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<any>) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
    handler(req, res, next)
    .catch(next);
}

export default app;