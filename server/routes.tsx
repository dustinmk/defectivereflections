import app from "server/app";

import express from "express";
import {App, createRoutes} from "web/app";
import React from "react";
import { createStaticHandler, createStaticRouter, StaticRouter, StaticRouterProvider } from "react-router-dom/server";
import { renderToPipeableStream, renderToString } from "react-dom/server";
import fs from "fs";
import { PassThrough } from "stream";
import path from "path";
import { document_list_store, meta_store, selected_document_store } from "web/stores/public-document-store";
import { Category, Section, Status } from "common/model";

const root_template = fs.readFileSync("web/index.html").toString("utf8");
const handler = createStaticHandler(createRoutes());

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
    const { pipe } = renderToPipeableStream(<>
        <meta_store.Provider injected_state={{
            status_list: new Map<number, Status>([
                [1, {id: 1, name: "draft", display_name: "Draft"}],
                [2, {id: 2, name: "published", display_name: "Published"}],
                [3, {id: 3, name: "archived", display_name: "Archived"}],
            ]),
            section_list: new Map<number, Section>([
                [1, {id: 1, parent_id: 0, name: "writing", display_name: "Writing"}],
                [2, {id: 2, parent_id: 1, name: "essays", display_name: "Essays"}],
                [3, {id: 3, parent_id: 1, name: "fiction", display_name: "Fiction"}],
            ]),
            category_list: new Map<number, Category>([
                [1, {id: 1, parent_id: null, name: "Technology"}],
                [2, {id: 2, parent_id: 1, name: "Graphics"}],
                [3, {id: 3, parent_id: null, name: "Philosophy"}],
            ]),
        }}>
        <selected_document_store.Provider>
        <document_list_store.Provider>
            <StaticRouterProvider router={router} context={context} />
        </document_list_store.Provider>
        </selected_document_store.Provider>
        </meta_store.Provider>
    </>,
        {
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
    );
});