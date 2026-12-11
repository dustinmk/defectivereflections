import React from "react";
import ArticleSelect from "./article-select";
import { usePublicDocuments } from "web/stores/public-document-store";

export function ArticlesPage() {
    const doc_store = usePublicDocuments();

    React.useEffect(() => {
        doc_store.fetchMeta();
    }, [])

    return <ArticleSelect />
}

