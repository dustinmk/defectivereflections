import React from "react";
import { Outlet } from "react-router";

import MainMenu from "web/pages/main-menu";
import { ArticleSelect } from "./article-select";

const GalaxyBackground = React.lazy(() => import("web/pages/galaxy-background"));
const GalleryBackground = React.lazy(() => import("web/pages/gallery-background"));

const background_options = [
    <GalaxyBackground />,
    <GalleryBackground />
];

export default function() {
    const [mounted, setMounted] = React.useState(false);
    const [background_index, setBackgroundIndex] = React.useState(Math.floor(Math.random() * background_options.length));
    React.useEffect(() => setMounted(true), []);

    const decrement = () => {
        setBackgroundIndex(b => {
            if (b <= 0) {
                return background_options.length - 1;
            } else {
                return b - 1;
            }
        })
    }

    const increment = () => {
        setBackgroundIndex(b => {
            if (b >= background_options.length - 1) {
                return 0;
            } else {
                return b + 1;
            }
        })
        
    }

    return <div className="app" id="app" style={{backgroundColor: "#333956"}}>
        <div className="background-controls">
            <button onClick={decrement}><i className="fa-solid fa-caret-left"></i></button>
            <button onClick={increment}><i className="fa-solid fa-caret-right"></i></button>
        </div>
        {mounted && <React.Suspense fallback={null}>
            {background_options[background_index]}
        </React.Suspense>}
        <div className="app__content">
            <MainMenu />
            <ArticleSelect />
        </div>
    </div>
}