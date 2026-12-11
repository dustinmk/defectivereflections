import { Document, EMPTY_DOCUMENT, EMPTY_DOCUMENT_VERSION, Section, Status, Category } from "common/model"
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
        const [state, setState] = React.useState(init_state);

        const actions = React.useMemo(() => {
            return store_actions(updater => setState(prev => produce(prev, updater)));
        }, []);

        return (
            <StoreActionsContext.Provider value={actions}>
                <StoreContext.Provider value={injected_state === undefined ? state : injected_state}>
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
        update(s => {s.document = document_result});
        const version_result = await document_api.fetch_document_version(path || "", document_result.versions.length > 0 ? document_result.versions[0].version_number : null);
        update(s => {s.document_version = version_result})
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