import React from "react";
import { Outlet } from "react-router";

import MainMenu from "web/pages/main-menu";
import { ArticleSelect } from "./article-select";
import GalleryBackground from "./gallery-background";

const GraphicsBackground = React.lazy(() => import("web/pages/galaxy-background"));

export default function() {
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    return <div className="app" id="app" style={{backgroundColor: "#333956"}}>
        {mounted && <React.Suspense fallback={null}>
            <GalleryBackground />
        </React.Suspense>}
        <div className="app__content">
            <MainMenu />
            <ArticleSelect />
        </div>
    </div>
}