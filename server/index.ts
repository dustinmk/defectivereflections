import path from "path";
import express from "express";
import config from "server/config";

import "server/api/users";
import "server/api/documents";
import "server/routes";

import app from "server/app";

// app.get("/articles/:document_path", async () => {

// });

// app.get("/articles/:section/:category", async () => {

// });

// app.get("/*", (req, res) => {
//     res.sendFile(path.resolve(process.cwd(), "web", "./index.html"));
// });

const server = app.listen(config.port, "0.0.0.0", async () => {
    console.log(`Example app listening on ${config.port}`);
    console.log(`Static root at ${path.resolve(process.cwd(), "./web")}`);
});



