import { useContext } from 'react';
import { MainContext } from "../contexts/mainContext.jsx";
import { useToast } from "../contexts/toastContext.jsx";
import { MAIN_STUDIO_PANELS } from '../globals.js';

export default function useReferenceLinkClick(isFromChat = false) {
    const {
        setFromChat,
        knowledgeBase,
        onThumbnailClick,
        setActiveStudioPanel
    } = useContext(MainContext);

    const {
        notify
    } = useToast();

    const openResource = (resource) => {
        setFromChat(isFromChat);
        onThumbnailClick(null, resource);
        setActiveStudioPanel(MAIN_STUDIO_PANELS.METADATA);
    };

    const handleVideoLinkClick = (video) => openResource(video);

    const handlePDFLinkClick = (pdf) => openResource(pdf);

    const handleSourceLinkClick = (event, source) => {
        if (!source) return;
        const sourceId = source?.source_id ?? source?.id;
        const sourceExist = knowledgeBase.find(item => {
            const itemId = item?.source_id ?? item?.id;

            return (sourceId != null && itemId != null && String(itemId) === String(sourceId))
                || (source?.source_path && item?.source_path === source.source_path);
        });

        if (!sourceExist) {
            notify({
                variant: 'info',
                heading: 'The source may have been deleted',
            });
            return;
        }

        if (event) event.preventDefault();

        const resolvedSource = {
            ...source,
            ...sourceExist,
            timestamp: source.timestamp ?? sourceExist.timestamp,
            page: source.page ?? sourceExist.page,
        };
        openResource(resolvedSource);
    };

    return {
        handleVideoLinkClick,
        handlePDFLinkClick,
        handleSourceLinkClick
    };
}