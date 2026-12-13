import React, { ErrorInfo } from "react";
import {
    createBrowserRouter,
    RouteObject,
    RouterProvider,
} from "react-router-dom";

import HomePage from "web/pages/home";
import Error404Page from "web/pages/error404";
import ContactPage from "web/pages/contact";

import { Modal } from "./components/modal";
import { ArticleSelect } from "./pages/article-select";
import ArticleView from "./pages/article-view";

import { ApiError } from "./api/api";
import LoginPage from "web/pages/admin/login";
import { SerializedStores, StoreProvider } from "./stores/public-document-store";

export const createRoutes = () => { 
    return [
        {
            path: "/",
            element: <HomePage />,
            errorElement: <Error404Page />,
            children: [
                {path: "login", element: <LoginPage />},
                {path: "articles", element: <ArticleSelect />, children: [
                    {path: ":document_path", element: <ArticleView />},
                ]},
                {path: "articles/:section/:category", element: <ArticleSelect  />}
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

declare global {
    interface Window {
        __INITIAL_STATE__?: SerializedStores;
    }
}

export const App = ({router, init_state}: {router: ReturnType<typeof createBrowserRouter>, init_state: SerializedStores | null}) => {
    return <>
        <StoreProvider init_state={init_state}>
            <ErrorBoundary router={router}>
                <Modal></Modal>
                <RouterProvider router={router} />
            </ErrorBoundary>
        </StoreProvider>
    </>;
}

