import { Document, EMPTY_DOCUMENT, EMPTY_DOCUMENT_VERSION, Section, Status, Category, DocumentVersion } from "common/model"
import { document_api } from "../api/document_api";
import { meta_api } from "../api/meta_api";
import React from "react";
import { produce, WritableDraft } from "immer";

type Updater<StateType> = (c: (s: WritableDraft<StateType>) => void) => void;

export function createStore<StateType, ActionType>(
    init_state: StateType,
    store_actions: (update: Updater<StateType>) => ActionType
) {
    const StoreContext = React.createContext(init_state);
    const StoreActionsContext = React.createContext<(ReturnType<typeof store_actions>) | null>(null)

    const StoreContextProvider = ({children, injected_state}: React.PropsWithChildren<{injected_state?: StateType}>) => {
        const [state, setState] = React.useState(injected_state === undefined ? init_state : injected_state);

        const actions = React.useMemo(() => {
            return store_actions(updater => setState(prev => produce(prev, updater)));
        }, []);

        return (
            <StoreActionsContext.Provider value={actions}>
                <StoreContext.Provider value={state}>
                    {children}
                </StoreContext.Provider>
            </StoreActionsContext.Provider>
        );
    }

    return {
        useState: () => React.useContext(StoreContext) as StateType,
        useActions: () => React.useContext(StoreActionsContext) as ActionType,
        Provider: StoreContextProvider
    }
}

export const meta_store = createStore({
    status_list: new Map<number, Status>(),
    section_list: new Map<number, Section>(),
    category_list: new Map<number, Category>(),
}, update => ({
    fetchMeta: async (section_id?: number | string | null, status_id?: number | string | null, category_id?: number | string | null) => {
        const status_result = await meta_api.fetch_status_list(section_id || null, category_id || null)
        update(s => {s.status_list = new Map<number, Status>(status_result.map(status => [status.id, status]))});

        const section_result = await meta_api.fetch_section_list(status_id || null, category_id || null)
        update(s => {s.section_list = new Map<number, Section>(section_result.map(section => [section.id, section]))});

        const category_result = await meta_api.fetch_category_list(status_id || null, section_id || null)
        update(s => {s.category_list = new Map<number, Category>(category_result.map(category => [category.id, category]))});

        return {status: status_result, section: section_result, category: category_result};
    }
}));

export const selected_document_store = createStore({
    document: EMPTY_DOCUMENT,
    document_version: EMPTY_DOCUMENT_VERSION
}, update => ({
    fetch: async (path: string | undefined) => {
        if (path === undefined) {
            update(s => ({document: EMPTY_DOCUMENT, document_version: EMPTY_DOCUMENT_VERSION}));
            return;
        }

        const document_result = await document_api.fetch_document(path)
        if (document_result !== null) {
            update(s => {s.document = document_result});
            const version_result = await document_api.fetch_document_version(path || "", document_result.versions.length > 0 ? document_result.versions[0].version_number : null);
            update(s => {s.document_version = version_result});
            
        } else {
            update(s => ({document: EMPTY_DOCUMENT, document_version: EMPTY_DOCUMENT_VERSION}));
        }
    },
    clear: () => {
        update(s => ({document: EMPTY_DOCUMENT, document_version: EMPTY_DOCUMENT_VERSION}));
    }
}));

export const document_list_store = createStore({
    documents: [] as Document[]
}, update => ({
    fetchDocuments: async (filter?: {category_id?: number | string | null, section_id?: number | string |null, status_id?: number | string | null, sort_method: string | null}) => {
        const result = await document_api.list_documents(filter)
        update(d => {d.documents = result});
    }
}));

export const ui_store = createStore({
    hide_article_list: false
}, update => ({
    setHide: (do_hide: boolean) => {
        update(d => {d.hide_article_list = do_hide});
    },
    toggleHide: () => {
        update(d => {d.hide_article_list = !d.hide_article_list});
    }
}));

export interface SerializedStores {
    status_list: Status[];
    section_list: Section[];
    category_list: Category[];
    documents: Document[];
    document: Document;
    document_version: DocumentVersion;
}


export const StoreProvider = ({children, init_state}: React.PropsWithChildren<{init_state: SerializedStores | null}>) => {
    if (init_state === null) {
        return (
            <meta_store.Provider>
            <selected_document_store.Provider>
            <document_list_store.Provider>
            <ui_store.Provider>
                {children}
            </ui_store.Provider>
            </document_list_store.Provider>
            </selected_document_store.Provider>
            </meta_store.Provider>
        )
    }

    return (
        <meta_store.Provider injected_state={{
            status_list: new Map<number, Status>(init_state.status_list.map(s => ([s.id, s]))),
            section_list: new Map<number, Section>(init_state.section_list.map(s => ([s.id, s]))),
            category_list: new Map<number, Category>(init_state.category_list.map(s => ([s.id, s]))),
        }}>
        <selected_document_store.Provider injected_state={{
            document: init_state.document,
            document_version: init_state.document_version
        }}>
        <document_list_store.Provider injected_state={{
            documents: init_state.documents
        }}>
        <ui_store.Provider>
            {children}
        </ui_store.Provider>
        </document_list_store.Provider>
        </selected_document_store.Provider>
        </meta_store.Provider>
    );
}