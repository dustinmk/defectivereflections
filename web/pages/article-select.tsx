import React from "react";
import { Category, Document, Section, SORT_OPTIONS as SORT_OPTIONS, SortMethod, Status } from "common/model";
import { Outlet, useMatch, useParams } from "react-router";
import { Link } from "react-router-dom";
import { document_list_store, meta_store, selected_document_store, ui_store } from "web/stores/public-document-store";
import { Chooser } from "web/components/chooser";
import ArticleView from "./article-view";

export function ArticleSelect() {

    const match = useMatch("/articles/*");
    const params = useArticleParams();
    const meta_actions = meta_store.useActions();
    const meta_state = meta_store.useState();
    const doc_actions = document_list_store.useActions();
    const doc_state = document_list_store.useState();
    const current_doc_state = selected_document_store.useState();
    const ui_state = ui_store.useState();

    const show = match !== null && !ui_state.hide_article_list;
    const [collapsed, setCollapsed] = React.useState(!show);
    React.useEffect(() => {
        if (show) {
            setCollapsed(false);
        }
    }, [show]);

    const sidebar_ref = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        meta_actions.fetchMeta();
    }, [params.filter_category?.id, params.filter_section?.id]);

    const update = () => {
        const elem = sidebar_ref.current;
        if (!elem || elem.getClientRects().length === 0) return;
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const top = Math.max(elem.getBoundingClientRect().top, rem);
        elem.style.setProperty("--sidebar-top", `${top}px`);
    };

    React.useEffect(() => {
        
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    const sidebar_classes = [
        "sidebar",
        current_doc_state.document.id === null ? "sidebar--full" : "sidebar--side",
        match !== null ? "sidebar--show" : "sidebar--hide",
        ui_state.hide_article_list ? "sidebar--user-hidden" : "",
        !show && collapsed && match === null ? "sidebar--gone" : "",
        !show && collapsed && ui_state.hide_article_list ? "sidebar--user-gone" : ""
    ].join(" ")

    React.useLayoutEffect(update, [sidebar_classes]);

    const [filter_status, setFilterStatus] = React.useState<Status | null>(null);
    const [sort_method, setSortMethod] = React.useState<SortMethod | null>(null);

    React.useEffect(() => {
        doc_actions.fetchDocuments({
            category_id: params.filter_category ? params.filter_category.id : null,
            section_id: params.filter_section ? params.filter_section.id : null,
            status_id: filter_status ? filter_status.id : null,
            sort_method: sort_method ? sort_method.name : null
        });
    }, [params.filter_section?.id, params.filter_category?.id, filter_status, sort_method]);

    const document_groups = new Map<number, Map<number, Document[]>>();

    for (const document of doc_state.documents) {
        const section_id = document.section_id || -1;
        let section_map = document_groups.get(section_id);
        if (section_map === undefined) {
            section_map = new Map<number, Document[]>();
            document_groups.set(section_id, section_map);
        }

        let category_ids = [...document.categories];
        if (category_ids.length <= 0) {
            category_ids.push(-1);
        }

        for (const category_id of category_ids) {
            let document_list = section_map.get(category_id);
            if (document_list === undefined) {
                document_list = [];
                section_map.set(category_id, document_list);
            }

            document_list.push(document);
        }
    }

    const changePath = (section: Section | null, category: Category | null) => {
        return `/articles/${section === null ? "all" : section.name.toLocaleLowerCase()}/${category === null ? "all" : category.name.toLocaleLowerCase()}`;
    }

    

    return <div className="horiz-layout">
        <div ref={sidebar_ref} className={sidebar_classes} onAnimationEnd={() => !show && setCollapsed(true)}>
            <PublicChooser
                item_list={[...meta_state.section_list.values()].map(value => ({name: value.display_name, id: value.id}))}
                value={params.filter_section}
                makeUrl={v => changePath(v as Section | null, params.filter_category)} />
            <PublicChooser
                item_list={[...meta_state.category_list.values()]}
                value={params.filter_category}
                makeUrl={v => changePath(params.filter_section, v as Category | null)} />
            <Chooser
                item_list={[...meta_state.status_list.values()].map(value => ({name: value.display_name, id: value.id}))}
                value={filter_status ? {name: filter_status.name, id: filter_status.id} : null}
                setItem={v => setFilterStatus(v === null ? null : meta_state.status_list.get(v.id) || null)}
            />
            <Chooser
                item_list={SORT_OPTIONS.map(sort => ({name: sort.display, id: sort.id}))}
                value={sort_method}
                setItem={v => setSortMethod(v === null ? null : SORT_OPTIONS.find(sort => sort.id === v.id) || null)} />
            <div className="document-page">
                {[...document_groups.entries()].sort((a, b) => {
                    if (a[0] === -1) {
                        return 1;
                    }

                    if (b[0] === -1) {
                        return -1;
                    }

                    const a_section = meta_state.section_list.get(a[0]);
                    const b_section = meta_state.section_list.get(b[0]);

                    return (a_section ? a_section.display_name : "").localeCompare(b_section ? b_section.display_name : "");
                    
                }).map(section_entry => {
                    return <SectionGroup
                        key={`${section_entry[0]}+${section_entry[1]}`}
                        section_id={section_entry[0]}
                        category_map={section_entry[1]} />
                })}
            </div>
        </div>
        <ArticleView />
    </div>
}

function SectionGroup({section_id, category_map}: {section_id: number, category_map: Map<number, Document[]>}) {
    const meta_state = meta_store.useState();

    const section = meta_state.section_list.get(section_id);

    return <div className="document-list">
        {section ? <h1>{section.display_name}</h1> : <h1 className="secondary">[Other]</h1>}
        {[...category_map.entries()].sort((a, b) => {
            if (a[0] === -1) {
                return 1;
            }

            if (b[0] === -1) {
                return -1;
            }

            const a_category = meta_state.category_list.get(a[0]);
            const b_category = meta_state.category_list.get(b[0]);

            return (a_category ? a_category.name : "").localeCompare(b_category ? b_category.name : "");
            
        }).map(category_entry => {
            const category = meta_state.category_list.get(category_entry[0]);

            return <div key={category_entry[0]} className="document-list">
                {category ? <h2>{category.name}</h2> : <h2 className="secondary">[Uncategorized]</h2>}
                <ul>
                    {category_entry[1].map(document => {
                        return <DocumentItem key={document.id} document={document} />
                    })}
                </ul>
            </div>
        })}
    </div>
}

function DocumentItem({document}: {document: Document}) {
    const meta_state = meta_store.useState();
    const ui_actions = ui_store.useActions();

    const document_version = document.versions.find(version => version.id === document.primary_document_version_id);
    const status = document_version ? meta_state.status_list.get(document_version.status_id) : null;
    const subtitle = document_version ? document_version.subtitle : null;
    const categories = document.categories.map(category => meta_state.category_list.get(category)).filter(category => category)
    const elem = <div className="document-item">
        <span className="document-item__name">{document.name}</span>
        {subtitle && <span className="document-item__subtitle">{subtitle}</span>}
        {categories.length > 0 && <span className="document-item__categories">{categories.length === 1 ? "Category:" : "Categories:"} {categories.map(category => category?.name)}</span>}
        {status && <span className="document-item__status">Status: {status.display_name}</span>}
    </div>
    return <li>
        <Link to={`/articles/${encodeURIComponent(document.path)}`} onClick={() => ui_actions.setHide(true)}>
            {elem}
        </Link>
    </li>
}

export const PublicChooser = <T extends {id: number, name: string | React.ReactElement}>({
    item_list,
    value,
    makeUrl
}: {
    item_list: T[],
    value: T | null,
    makeUrl: (value: T | null) => string
}) => {
    return <div className="chooser">
        <Link
            to={makeUrl(null)}
            className={!value ? "chooser--active" : ""}
        >
            All
        </Link>
        {[...item_list.values()].map(item => {
            const url = makeUrl(item);
            return <Link
                key={url}
                to={url}
                className={value && value.id === item.id ? "chooser--active" : ""}
            >
                {item.name}
            </Link>
        })}
    </div>
}

const useArticleParams = () => {
    const meta_state = meta_store.useState();
    const params = useParams<"section" | "category">();

    const [filter, setFilter] = React.useState<{
        filter_section: Section | null,
        filter_category: Category | null
    }>({
        filter_section: null,
        filter_category: null
    });
    
    if (params.section !== undefined) {
        const section = [...meta_state.section_list.values()].find(section => {
            return params.section && section.name.toLocaleLowerCase().trim() === params.section.toLocaleLowerCase().trim()
        });

        if (section !== undefined && filter.filter_section?.id !== section.id) {
            setFilter(f => ({...f, filter_section: section}))
        } else if (section === undefined && filter.filter_section !== null) {
            setFilter(f => ({...f, filter_section: null}))
        }
    }

    if (params.category !== undefined) {
        const category = [...meta_state.category_list.values()].find(category => {
            return params.category && category.name.toLocaleLowerCase().trim() === params.category.toLocaleLowerCase().trim()
        });

        if (category !== undefined && filter.filter_category?.id !== category.id) {
            setFilter(f => ({...f, filter_category: category}))
        } else if (category === undefined && filter.filter_category !== null) {
            setFilter(f => ({...f, filter_category: null}))
        }
    }

    return filter;
}