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
import { createPublicDocumentsStore, DocumentState, public_init_state, PublicDocumentsType } from "./stores/public-document-store";
import { useStore } from "zustand";

export const createRoutes = (doc_store: PublicDocumentsType) => { 
    return [
        {
            path: "/",
            element: <HomePage />,
            errorElement: <Error404Page />,
            children: [
                {path: "login", element: <LoginPage />},
                {path: "articles", element: <ArticlesPage />, children: [
                    {path: ":document_path", element: <ArticleView />},
                ], loader: () => doc_store.fetchMeta() },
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

export const DocumentContext = React.createContext<ReturnType<typeof createPublicDocumentsStore> | null>(null);

export function DocumentContextProvider({ init_state, children }: {init_state: DocumentState, children: React.ReactNode }) {
    const [store] = React.useState(() => createPublicDocumentsStore(init_state));
    return <DocumentContext.Provider value={store}>{children}</DocumentContext.Provider>
}

export function usePublicDocumentStore<T>(selector: (state: PublicDocumentsType) => T): T {
    const store = useContext(DocumentContext);
    if (!store) {
        throw new Error("usePublicDocumentStore must be used within DocumentStoreProvider");
    }
    return useStore(store, selector);
}

export const App = ({router}: {router: ReturnType<typeof createBrowserRouter>}) => {
    return <>
    <DocumentContextProvider init_state={public_init_state}>
        <ErrorBoundary router={router}>
            <Modal></Modal>
            <RouterProvider router={router} />
        </ErrorBoundary>
    </DocumentContextProvider>
    </>;
}

