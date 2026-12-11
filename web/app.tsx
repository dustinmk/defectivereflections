import React, { ErrorInfo, useContext } from "react";
import {
    createBrowserRouter,
    RouteObject,
    RouterProvider,
    Router,
    RouterProps
} from "react-router-dom";

import HomePage from "web/pages/home";
import Error404Page from "web/pages/error404";
import ContactPage from "web/pages/contact";

import { Modal } from "./components/modal";
import { ArticlesPage } from "./pages/main-pages";
import ArticleView from "./pages/article-view";

import { ApiError } from "./api/api";
import LoginPage from "web/pages/admin/login";
import { useStore } from "zustand";
import { Immer, produce, WritableDraft } from "immer";
import { Category, EMPTY_DOCUMENT, EMPTY_DOCUMENT_VERSION, Section, Status } from "common/model";
import { meta_api } from "./api/meta_api";
import { document_api } from "./api/document_api";
import { document_list_store, meta_store, selected_document_store } from "./stores/public-document-store";

export const createRoutes = () => { 
    return [
        {
            path: "/",
            element: <HomePage />,
            errorElement: <Error404Page />,
            children: [
                {path: "login", element: <LoginPage />},
                {path: "articles", element: <ArticlesPage />, children: [
                    {path: ":document_path", element: <ArticleView />},
                ]},
                {path: "articles/:section/:category", element: <ArticlesPage  />}
            ],
        },
        {   
            path: "admin/*",
            lazy: () => import(/* webpackChunkName: "admin" */ "web/pages/admin/admin").then(m => ({ Component: m.default })),
        },
    ] as RouteObject[];
}


type ErrorProps = React.PropsWithChildren<{router: ReturnType<typeof createBrowserRouter>}>
class ErrorBoundary extends React.Component<ErrorProps, {hasError: boolean}> {
    constructor(props: ErrorProps) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error) {
        // Update state so the next render will show the fallback UI.
        return { hasError: true };
    }

    override componentDidCatch(error: Error, info: ErrorInfo) {
        if (error instanceof ApiError && (error as ApiError).status === "auth") {
            this.props.router.navigate("/admin");
        }
    }

    override render() {
        if (this.state.hasError) {
            return <p>Error!</p>
        }

        return this.props.children;
    }
}



export const App = ({router}: {router: ReturnType<typeof createBrowserRouter>}) => {
    return <>
        <meta_store.Provider>
        <selected_document_store.Provider>
        <document_list_store.Provider>
            <ErrorBoundary router={router}>
                <Modal></Modal>
                <RouterProvider router={router} />
            </ErrorBoundary>
        </document_list_store.Provider>
        </selected_document_store.Provider>
        </meta_store.Provider>
    </>;
}

