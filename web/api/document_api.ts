import { Attachment, Document, DocumentVersion, Status } from "common/model"
import { del, get, post, put } from "./api"


export const document_api = {
    list_documents: async (filter?: {category_id?: number | string | null, section_id?: number | string | null, status_id?: number | string | null, sort_method: string | null}) => {
        const result = await get(`document`, filter ? {category_id: filter.category_id || "", section_id: filter.section_id || "", status_id: filter.status_id || "", sort_method: filter.sort_method || ""} : {})
        return result.documents as Document[]
    },
    fetch_document: async (document_path: string) => {
        const result = await get(`document/${encodeURIComponent(document_path)}`);
        return result.document as Document;
    },
    fetch_document_version: async (document_path: string, version_number: number | null) => {
        const version = await get(`document/${encodeURIComponent(document_path)}/${version_number}`);
        return version.document_version as DocumentVersion
    },
    save_document: async (document: Document, document_version: DocumentVersion) => {
        return await put(`document/${encodeURIComponent(document.path)}/${document_version.version_number}`, {document, document_version}) as {document: Document, document_version: DocumentVersion}
    },
    set_primary_version: async (document_path: string, version_number: number) => {
        return (await post(`document/${encodeURIComponent(document_path)}/primary/${version_number}`, {})).document as Document
    },
    remove_primary_version: async (document_path: string) => {
        return (await del(`document/${encodeURIComponent(document_path)}/primary`, {})).document as Document
    },
    remove_version: async (document_path: string, version_number: number) => {
        return (await del(`document/${encodeURIComponent(document_path)}/${version_number}`, {})).document as Document
    },
    remove_document: async (document_path: string) => {
        await del(`document/${encodeURIComponent(document_path)}`);
    },
    add_attachment: async (document_path: string, version_number: number, name: string, content_path: string) => {
        return (await post(`document/${encodeURIComponent(document_path)}/${version_number}/attachment`, {name, content_path})).attachments as Attachment[]
    },
    update_attachment_content: async (document_path: string, version_number: number, attachment_id: number, content_path: string) => {
        return (await put(`document/${encodeURIComponent(document_path)}/${version_number}/attachment/${attachment_id}`, {content_path})).attachments as Attachment[]
    },
    update_attachment_name: async (document_path: string, version_number: number, attachment_id: number, name: string) => {
        return (await put(`document/${encodeURIComponent(document_path)}/${version_number}/attachment/${attachment_id}`, {name})).attachments as Attachment[]
    },
    remove_attachment: async (document_path: string, version_number: number, attachment_id: number) => {
        return (await del(`document/${encodeURIComponent(document_path)}/${version_number}/attachment/${attachment_id}`)).attachments as Attachment[]
    },
    upload_file: async (file: File, on_progress?: (p: number) => void) => {
        const slice_size = 1024 * 1024;

        const content = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const result = reader.result as string;
                const content = result.split(",");
                resolve(content[1])
            }
            reader.onerror = error => reject(error);
            reader.readAsDataURL(file);
        });

        const first_chunk = content.slice(0, slice_size);
        const path = (await post(`upload`, {content: first_chunk})).path as string;
        on_progress && on_progress(slice_size / content.length);

        let start = slice_size;
        while (start < content.length) {
            await post(`upload/${path}`, {content: content.slice(start, start + slice_size)});
            start += slice_size;
            on_progress && on_progress((start + slice_size) / content.length)
        }

        return path;
    }
}
