import React from "react";
import { Outlet, Route, Routes, useNavigate } from "react-router";
import { NavLink } from "react-router-dom";
import { Link } from "react-router-dom";
import { useAuth } from "web/api/auth_api";

import Documents from "web/pages/admin/documents";
import DocumentsEdit from "web/pages/admin/documents-edit";
import { CategoryPage, DocumentParamsPage, SectionPage, StatusPage } from "web/pages/admin/document-params";

export default function() {
    const navigate = useNavigate();
    const auth = useAuth();

    React.useEffect(() => {
        if (auth.roles.length <= 0 || auth.roles.indexOf("admin") < 0) {
            auth.isSignedIn().then(is_signed_in => !is_signed_in && navigate("/login"))
        }
    }, [auth.roles]);

    if (auth.roles.indexOf("admin") < 0) {
        return <></>
    }

    return <div className="admin">
        <ul className="menu-toolbar">
            <button onClick={() => auth.logout().then(() => navigate("/login"))}>Logout</button>
            <li><NavLink to="/admin/documents">Documents</NavLink></li>
            <li><NavLink to="/admin/params">Params</NavLink></li>
        </ul>
        <Routes>
            <Route path="documents" element={<Documents />}>
                <Route path="edit" element={<DocumentsEdit />} />
                <Route path="edit/:document_path" element={<DocumentsEdit />} />
            </Route>
            <Route path="params" element={<DocumentParamsPage />}>
                <Route path="status" element={<StatusPage />} />
                <Route path="sections" element={<SectionPage />} />
                <Route path="categories" element={<CategoryPage />} />
            </Route>
        </Routes>
    </div>
}