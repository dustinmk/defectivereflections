import app from "server/app";

import express from "express";
import {App, createRoutes} from "web/app";
import React from "react";
import { createStaticHandler, createStaticRouter, StaticRouter, StaticRouterProvider } from "react-router-dom/server";
import { renderToPipeableStream, renderToString } from "react-dom/server";
import fs from "fs";
import { PassThrough } from "stream";
import path from "path";
import { public_init_state, publicDocumentActions } from "web/stores/public-document-store";

const root_template = fs.readFileSync("web/index.html").toString("utf8");
const handler = createStaticHandler(createRoutes({...public_init_state, ...publicDocumentActions(() => {})}));

app.use(express.static(path.resolve(process.cwd(), "web"), { index: false }));

app.get(["/admin", "/admin/*"], (req, res) => {
    res.sendFile(path.resolve(process.cwd(), "web", "./index.html"));
});

app.get("*", async (req, res) => {
    const r = /^(.*\<body\>)(.*)(\<\/body\>.*)$/s;
    const splits = root_template.match(r);
    if (splits === null || splits.length < 4) {
        throw new Error("Invalid HTML template!");
    }

    const url = new URL(req.originalUrl, `${req.protocol}://${req.get("host")}`);
    const context = await handler.query(new Request(url.href, {method: req.method}));
    if (context instanceof Response) {
        return res.redirect(context.status, context.headers.get("Location") || "/");
    }

    const router = createStaticRouter(handler.dataRoutes, context);

    let has_error = false;
    const { pipe } = renderToPipeableStream(
        <StaticRouterProvider router={router} context={context} />, {
            onShellReady() {
                res.status(has_error ? 500 : context.statusCode);
                res.setHeader('content-type', 'text/html');
                res.write(splits[1]);
                const body = new PassThrough();
                body.pipe(res, { end: false });
                body.on("end", () => res.end(splits[3]));
                pipe(body);
            },
            onShellError(err) {
                res.status(500).setHeader("Content-Type", "text/html");
                res.end(splits[1] + "<p>Server returned error 500</p>")
            },
            onError(err) {
                has_error = true;
                console.error(err);
            }
        }
    )

    const response = root_template.slice().replace(r, () => `^(.*<body>)(\s*)(</body>)$`);
});