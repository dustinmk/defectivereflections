import { Document, EMPTY_DOCUMENT, EMPTY_DOCUMENT_VERSION, Section, Status, Category } from "common/model"
import {create, createStore} from "zustand";
import {combine} from "zustand/middleware";
import { document_api } from "../api/document_api";
import { meta_api } from "../api/meta_api";
import {immer} from "zustand/middleware/immer";

export const public_init_state = {
    documents: [] as Document[],
    status_list: new Map<number, Status>(),
    section_list: new Map<number, Section>(),
    category_list: new Map<number, Category>(),
    document: EMPTY_DOCUMENT,
    document_version: EMPTY_DOCUMENT_VERSION
};

export type DocumentState = typeof public_init_state;

export const publicDocumentActions = (set: (state: Partial<DocumentState>) => void) => {
    return {
        fetchMeta: async (section_id?: number | string | null, status_id?: number | string | null, category_id?: number | string | null) => {
            const status_result = await meta_api.fetch_status_list(section_id || null, category_id || null)
            set({status_list: new Map<number, Status>(status_result.map(status => [status.id, status]))});

            const section_result = await meta_api.fetch_section_list(status_id || null, category_id || null)
            set({section_list: new Map<number, Section>(section_result.map(section => [section.id, section]))});

            const category_result = await meta_api.fetch_category_list(status_id || null, section_id || null)
            set({category_list: new Map<number, Category>(category_result.map(category => [category.id, category]))});

            return {status: status_result, section: section_result, category: category_result};
        },
        fetchDocuments: async (filter?: {category_id?: number | string | null, section_id?: number | string |null, status_id?: number | string | null, sort_method: string | null}) => {
            const result = await document_api.list_documents(filter)
            set({ documents: result })
        },
        fetch: async (path: string | undefined) => {
            if (path === undefined) {
                set({document: EMPTY_DOCUMENT, document_version: EMPTY_DOCUMENT_VERSION});
                return;
            }

            const document_result = await document_api.fetch_document(path)
            set({document: document_result});
            const version_result = await document_api.fetch_document_version(path || "", document_result.versions.length > 0 ? document_result.versions[0].version_number : null);
            set({document_version: version_result})
        }
    }
}

export type PublicDocumentsType = DocumentState & ReturnType<typeof publicDocumentActions>;

export const createPublicDocumentsStore = (init_state: DocumentState) => {
    return createStore<PublicDocumentsType>()(set => ({
        ...init_state,
        ... publicDocumentActions(set)
    }));
}