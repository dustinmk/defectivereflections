import React from "react";
import { Link } from "react-router-dom";
import { selected_document_store, ui_store } from "web/stores/public-document-store";

interface MenuItemData {
    name: string;
    children: MenuItemData[];
    path: string | null;
}

export default function() {    
    const selected_doc_actions = selected_document_store.useActions();
    const ui_actions = ui_store.useActions();

    return <ul className="nav-menu">
        <li>
            <Link to="/" onClick={() => selected_doc_actions.clear()}><i className="fa-solid fa-home"></i></Link>
        </li>
        <li>
            <Link to="/articles" onClick={() => {selected_doc_actions.clear(); ui_actions.setHide(false)}}>Articles</Link>
        </li>
        <li className="mobile-only">
            <button onClick={() => ui_actions.toggleHide()}><i className="fa-solid fa-bars"></i></button>
        </li>
    </ul>
}
