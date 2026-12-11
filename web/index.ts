import "./index.scss";

import React from "react";
import ReactDOM, { hydrateRoot } from "react-dom/client";
import { App, createRoutes } from "web/app";

import { enableMapSet } from "immer";
import { createBrowserRouter } from "react-router-dom";

enableMapSet();

// const root = document.createElement("div");
// document.body.replaceChildren(root);
// root.classList.add("root");
const router = createBrowserRouter(createRoutes())
// ReactDOM.createRoot(root).render(React.createElement(App, {router}));
hydrateRoot(document.getElementById("app")!, React.createElement(App, {router}));
