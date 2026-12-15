import React from "react";
import { useMatch, useParams } from "react-router";
import { MarkdownView, transformMarkdown } from "web/components/markdown-view";
import { meta_store, selected_document_store } from "web/stores/public-document-store";

export default function() {
    const params = useParams<{document_path: string}>();
    const doc_state = selected_document_store.useState();
    const meta_state = meta_store.useState();
    const doc_actions = selected_document_store.useActions();
    const match = useMatch("/articles/:section/:category")

    const has_doc = doc_state.document.id !== null;
    const [collapsed, setCollapsed] = React.useState(!has_doc);
    React.useEffect(() => {
        if (has_doc) {
            setCollapsed(false)
        }
    }, [has_doc]);

    React.useEffect(() => {
        if (params.document_path !== undefined) {
            doc_actions.fetch(params.document_path);
        } else if (match !== null) {
            doc_actions.fetch(`${match.params.section}/${match.params.category}`)
        }

    }, [params.document_path, match && match.params.section, match && match.params.category]);

    const content = {...doc_state.document, current_version: doc_state.document_version};

    const word_count = content.current_version.content.split(" ").reduce((prev, elem) => prev + 1, 0);
    const section = meta_state.section_list.get(content.section_id || -1)
    const status = meta_state.status_list.get(content.current_version.status_id || -1);
    const categories = [...meta_state.category_list.values()].map(category => meta_state.category_list.get(category.id)).filter(category => category !== undefined);

    const classes = [
        "content-container",
        doc_state.document.id === null ? "content-container--hide" : "content-container--show",
        !has_doc && collapsed ? "content-container--gone" : ""
    ].join(" ");

    return <div className={` ${classes}`} onAnimationEnd={e => e.target === e.currentTarget && !has_doc && setCollapsed(true)}>
        <div className="content-view" id="content">
            {!has_doc && <>{Array.from({length: 50}, (_, i) => <h1 key={i}>&nbsp;</h1>)}</>}
            {has_doc && <>
            <h1>{content.name}</h1>
            
            <div className="content-preamble">
                <div>
                    <p>{content.current_version.subtitle}</p>
                </div>
                <div>
                    <p>Edited: {formatDate(content.edited)}</p>
                    <p>Created: {formatDate(content.created)}</p>
                </div>
                <div>
                    {section && <p>Section: {section.display_name}</p>}
                    {status && <p>Status: {status.display_name}</p>}
                    {categories.length > 0 && <p>{categories.length === 1 ? "Category:" : "Categories:"} {categories.map(category => category.name).join(", ")}</p>}
                    {content.current_version.revision.length > 0 && <p>Revision: {content.current_version.revision}</p>}
                    <p>Version: {content.current_version.version_number}</p>
                </div>
                {content.current_version.comments.length > 0 && <p>{content.current_version.comments}</p>}
                <div>
                    <p>{word_count} Words</p>
                    <p><i className="fa-solid fa-clock"></i> Slow (200wpm): {Math.ceil(word_count / 200)}m</p>
                    <p><i className="fa-solid fa-clock"></i> Fast (600wpm): {Math.ceil(word_count / 600)}m</p>
                </div>
            </div>
            <MarkdownView
                value={content.current_version.content}
                transform={value => transformMarkdown(value, content.current_version.attachments)}
            />
            {content.current_version.references && content.current_version.references.trim().length > 0 && <>
                <h1>References</h1>
                <MarkdownView
                    value={content.current_version.references}
                    transform={value => transformMarkdown(value, content.current_version.attachments)}
                />
            </>}
            </>}
        </div>
    </div>;
}

function formatDate(d: Date | null | string) {
    if (d === null) {
        return "";
    }

    if (typeof d === "string") {
        d = new Date(d);
    }

    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
