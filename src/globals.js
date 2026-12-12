export const ACCESS_TOKEN_KEY = 'accessToken';
export const REFRESH_TOKEN_KEY = 'refreshToken';
export const EXPIRES_AT_KEY = 'expiresAt';
export const AUTH_TOKEN_CHANGED_EVENT = "auth-token-changed";
export const CURRENT_PROJECT_STORAGE_KEY = "current_project";
export const REDUCED_TIMESTAMP_SECONDS = 5;

export function clearStoredCurrentProject() {
    localStorage.removeItem(CURRENT_PROJECT_STORAGE_KEY);
}
export function readStoredCurrentProject() {
    try {
        const raw = localStorage.getItem(CURRENT_PROJECT_STORAGE_KEY);
        if (raw == null || raw === "null") {
            return null;
        }
        return JSON.parse(raw);
    } catch {
        clearStoredCurrentProject();
        return null;
    }
}
// export const CURRENT_PROJECT_STORAGE_KEY = "current_project";

// export function clearStoredCurrentProject() {
//     localStorage.removeItem(CURRENT_PROJECT_STORAGE_KEY);
// }

// export function readStoredCurrentProject() {
//     try {
//         const raw = localStorage.getItem(CURRENT_PROJECT_STORAGE_KEY);
//         if (raw == null || raw === "null") {
//             return null;
//         }
//         return JSON.parse(raw);
//     } catch {
//         clearStoredCurrentProject();
//         return null;
//     }
// }
export const DEFAULT_TOTAL_PDF_PAGES = 1;
export const VERBOSITY_OPTIONS = ["Low", "Medium", "High"];
export const REEL_VERBOSITY_OPTIONS = ["Short", "Medium", "Long"];
export const MAIN_STUDIO_PANELS = {
    METADATA: "metadata",
    SHORTS: "shorts",
    BLOGS: "blogs",
    DASHBOARDS: "dashboards",
    TIME_SEGMENTS: "time-segments",
    FIND_MOMENTS: "find-moments",
    BUSINESS_INTELLIGENCE: "business-intelligence"
};
export const ANALYTICS_TABS = {
    TIME_SEGMENTS: "time-segments",
    FIND_MOMENTS: "find-moments"
};
export const ENRICH_TABS = {
    METADATA: "metadata",
    BUSINESS_INTELLIGENCE: "business-intelligence"
};
export const ENGAGE_TABS = {
    CORPUS_INTERACTION: "corpus-interaction",
    ASSET_INTERACTION: "asset-interaction"
};
export const CREATE_TABS = {
    BLOGS: "blogs",
    SHORTS: "shorts",
    DASHBOARDS: "dashboards",
};

export const FILE_TYPES = {
    video: "Video",
    audio: "Audio",
    img: "Image",
    pdf: "PDF"
};