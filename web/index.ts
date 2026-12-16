import "./index.scss";

import React from "react";
import ReactDOM, { createRoot, hydrateRoot } from "react-dom/client";
import { App, createRoutes } from "web/app";
import GalleryBackground from "web/pages/gallery-background";

import { enableMapSet } from "immer";
import { createBrowserRouter } from "react-router-dom";
import { SerializedStores } from "./stores/public-document-store";

enableMapSet();

// const root = document.createElement("div");
// document.body.replaceChildren(root);
// root.classList.add("root");
const router = createBrowserRouter(createRoutes())
// ReactDOM.createRoot(root).render(React.createElement(App, {router}));
const init_state: SerializedStores | null = window.__INITIAL_STATE__ || null;
// const app = React.createElement(App, {router, init_state});
// if (init_state !== null) {
//     hydrateRoot(document.body, app);
// } else {
//     createRoot(document.body).render(app)
// }

createRoot(document.body).render(React.createElement(GalleryBackground))