import app, { err } from "server/app";

import express from "express";
import {createRoutes} from "web/app";
import React from "react";
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from "react-router-dom/server";
import { renderToPipeableStream } from "react-dom/server";
import fs from "fs";
import { PassThrough } from "stream";
import path from "path";
import { StoreProvider, SerializedStores } from "web/stores/public-document-store";
import { EMPTY_DOCUMENT_VERSION, EMPTY_DOCUMENT } from "common/model";
import { fetchDocument, fetchDocumentVersion, listCategory, listDocuments, listSections, listStatus } from "./repository/documents";


const handler = createStaticHandler(createRoutes());

app.use(express.static(path.resolve(process.cwd(), "web"), { index: false }));

app.get(["/admin", "/admin/*"], (req, res) => {
    res.sendFile(path.resolve(process.cwd(), "web", "./index.html"));
});

app.get("/articles/:document_path", err(async (req, res) => {
    const status_list = await listStatus(undefined, undefined);
    const category_list = await listCategory(undefined, undefined);
    const section_list = await listSections(undefined, undefined);

    // const resolve_meta_id = <T extends {id: number, name: string},>(param: string, list: T[]) => {
    //     for (const s of list) {
    //         if (s.name.toLocaleLowerCase() === param.toLocaleLowerCase()) {
    //             return s.id;
    //         }
    //     }
    //     return null;
    // }

    // const section_id = resolve_meta_id(section, section_list);
    // const category_id = resolve_meta_id(category, category_list);
    const document_list = await listDocuments(null, null, null, null);

    const document = await fetchDocument(req.params.document_path);
    if (document === null) {
        res.status(404);
        return ssr_response(req, res, {
            status_list, category_list, section_list,
            documents: document_list,
            document: EMPTY_DOCUMENT,
            document_version: EMPTY_DOCUMENT_VERSION,
        });
    }

    const version_number = (document.versions.find(v => v.id === document.primary_document_version_id) || {version_number: null}).version_number;
    const document_version = await fetchDocumentVersion(document.path, version_number)

    const stores = {
        status_list: status_list,
        category_list: category_list,
        section_list: section_list,
        documents: document_list,
        document: document,
        document_version: document_version
    }

    ssr_response(req, res, stores);
}));

app.get(["/articles", "/articles/:section/:category"], err(async (req, res) => {
    const section = req.params.section;
    const category = req.params.category;

    const status_list = await listStatus(undefined, undefined);
    const category_list = await listCategory(undefined, undefined);
    const section_list = await listSections(undefined, undefined);

    const resolve_meta_id = <T extends {id: number, name: string},>(param: string, list: T[]) => {
        if (param === undefined || param === null) {
            return null;
        }

        for (const s of list) {
            if (s.name.toLocaleLowerCase() === param.toLocaleLowerCase()) {
                return s.id;
            }
        }
        return null;
    }

    const section_id = resolve_meta_id(section, section_list);
    const category_id = resolve_meta_id(category, category_list);
    const document_list = await listDocuments(category_id, section_id, null, null);

    const document = await fetchDocument(`${section}/${category}`);
    if (document !== null) {
        const version_number = (document.versions.find(v => v.id === document.primary_document_version_id) || {version_number: null}).version_number;
        const document_version = await fetchDocumentVersion(document.path, version_number )

        const stores = {
            status_list: status_list,
            category_list: category_list,
            section_list: section_list,
            documents: document_list,
            document: document,
            document_version: document_version
        }

        ssr_response(req, res, stores);
        return;
    }

    const stores = {
        status_list: status_list,
        category_list: category_list,
        section_list: section_list,
        documents: document_list,
        document: EMPTY_DOCUMENT,
        document_version: EMPTY_DOCUMENT_VERSION
    }

    ssr_response(req, res, stores);
}));

app.get("/:section/:category", err(async (req, res) => {
    const stores = {
        status_list: await listStatus(null, null),
        category_list: await listCategory(null, null),
        section_list: await listSections(null, null),
        documents: [],
        document: EMPTY_DOCUMENT,
        document_version: EMPTY_DOCUMENT_VERSION
    }

    ssr_response(req, res, stores);
}));

app.get("*", err(async (req, res) => {
    
    
    const stores = {
        status_list: await listStatus(null, null),
        category_list: await listCategory(null, null),
        section_list: await listSections(null, null),
        documents: [],
        document: EMPTY_DOCUMENT,
        document_version: EMPTY_DOCUMENT_VERSION
    }

    ssr_response(req, res, stores);
}));

const ssr_response = async (
    req: express.Request,
    res: express.Response,
    init_stores: SerializedStores
) => {
    const root_template = fs.readFileSync("web/index.html").toString("utf8");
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
    const json = JSON.stringify(init_stores).replace(/</g, "\\u003c");

    let has_error = false;
    const { pipe } = renderToPipeableStream(<>
        <StoreProvider init_state={init_stores}>
            <StaticRouterProvider router={router} context={context} />
        </StoreProvider>
    </>,
        {
            bootstrapScriptContent: `window.__INITIAL_STATE__ = ${json};`,
            onShellReady() {
                res.status(has_error ? 500 : context.statusCode);
                res.setHeader('content-type', 'text/html; charset=utf-8');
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
}