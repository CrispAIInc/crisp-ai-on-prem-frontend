import { useContext, useEffect, useRef, useState } from "react";
import Modal from "react-bootstrap/Modal";
import { CalendarDays, Download, FileText, SaveCheck, X } from "lucide-react";
import { renderAsync } from "docx-preview";
import { MainContext } from "../../contexts/mainContext";
import { useToast } from "../../contexts/toastContext";
import { formatReadableDate } from "../../utils";
import makeApiRequest from '../../api';
import RippleButton from '../RippleButton';

export default function BlogsDetails() {
    const { selectedBlog, setSelectedBlog, setBlogs } = useContext(MainContext);

    const { notify } = useToast();


    const viewerRef = useRef(null);

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [isDownloading, setIsDownloading] = useState(false);
    const [renderAttempt, setRenderAttempt] = useState(0);

    const [isSaving, setIsSaving] = useState(false);
    const [showTitleModal, setShowTitleModal] = useState(false);
    const [titleValue, setTitleValue] = useState(selectedBlog?.title || "");

    useEffect(() => {
        setTitleValue(selectedBlog?.title || "");
    }, [selectedBlog?.title]);

    useEffect(() => {
        let isCurrent = true;

        async function renderBlog() {
            setIsLoading(true);
            setLoadError("");

            try {
                if (!selectedBlog?.blog_url) {
                    throw new Error("The generated blog document is unavailable.");
                }

                const publicUrl = selectedBlog.blog_url;
                if (!publicUrl) {
                    throw new Error("Could not retrieve the blog document.");
                }

                const response = await fetch(publicUrl);
                if (!response.ok) {
                    throw new Error(`Could not load the blog document (${response.status}).`);
                }
                const blob = await response.blob();

                if (isCurrent && viewerRef.current) {
                    viewerRef.current.innerHTML = "";
                    await renderAsync(blob, viewerRef.current);
                }
            } catch (error) {
                if (isCurrent) setLoadError(error.message || "Failed to load the blog document.");
            } finally {
                if (isCurrent) setIsLoading(false);
            }
        }

        renderBlog();
        return () => {
            isCurrent = false;
        };
    }, [selectedBlog?.blog_url, renderAttempt]);

    async function handleDownload() {
        setIsDownloading(true);
        try {
            const publicUrl = selectedBlog.blog_url;
            if (!publicUrl) {
                throw new Error("Could not retrieve the blog document.");
            }

            const response = await fetch(publicUrl);
            if (!response.ok) {
                throw new Error(`Could not download the blog document (${response.status}).`);
            }

            const blobUrl = URL.createObjectURL(await response.blob());
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = `${selectedBlog.title || "blog"}.docx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(blobUrl);
        } catch (error) {
            notify({
                variant: "error",
                heading: "Couldn't download blog",
                subheading: error.message || "An error occurred while downloading the blog.",
            });
        } finally {
            setIsDownloading(false);
        }
    }

    async function handleSave() {
        const title = titleValue.trim();
        if (!title) {
            notify({
                variant: "error",
                heading: "Title required",
                subheading: "Please enter a title before saving the blog.",
            });
            return;
        }

        setIsSaving(true);
        try {
            const saveBlogPayload = {
                ...selectedBlog,
                title
            };
            const savedBlog = await makeApiRequest("/blogs/save", "POST", saveBlogPayload);
            setBlogs((previous) => [...previous, savedBlog]);
            setSelectedBlog(savedBlog);
            setShowTitleModal(false);
            notify({
                variant: "success",
                heading: "Blog saved",
                subheading: "Your blog has been saved successfully.",
            });
        } catch (error) {
            notify({
                variant: "error",
                heading: "Couldn't save blog",
                subheading: error.message || "An error occurred while saving the blog.",
            });
        } finally {
            setIsSaving(false);
        }
    }

    if (!selectedBlog) return null;

    const isSaved = Boolean(selectedBlog.blog_id);

    return (
        <div className="flex h-full min-h-0 flex-col">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                    <FileText size={18} className="shrink-0 text-primary-300" />
                    <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-semibold text-ink">{selectedBlog.title}</h2>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
                            <CalendarDays size={12} />
                            {selectedBlog.created_at
                                ? formatReadableDate(new Date(selectedBlog.created_at))
                                : isSaved ? "Generated blog" : "Generated blog · Not saved"}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    {isSaved ? (
                        <button
                            type="button"
                            onClick={handleDownload}
                            disabled={isDownloading || !selectedBlog.blog_url}
                            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-primary-300 hover:text-primary-300 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <Download size={14} />
                            {isDownloading ? "Downloading..." : "Download"}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setShowTitleModal(true)}
                            disabled={isSaving}
                            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-primary-300 px-3 py-2 text-xs font-medium text-primary-300 transition-colors hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <SaveCheck size={14} />
                            Save blog
                        </button>
                    )}

                    <RippleButton
                        cssClasses="px-2 flex items-center gap-1 py-2 text-sm rounded"
                        onClick={() => setSelectedBlog(null)}
                    >
                        <X size={16} />
                        Close
                    </RippleButton>
                </div>
            </header>

            <div className="min-h-0 flex-1 overflow-auto bg-surface-alt p-4">
                <div
                    ref={viewerRef}
                    className="min-h-full rounded-lg bg-white p-4 shadow-sm [&_.docx-wrapper]:!bg-white [&_.docx-wrapper>section]:!m-0 [&_.docx-wrapper>section]:!max-w-full [&_.docx-wrapper>section]:!rounded-lg [&_.docx-wrapper>section]:!shadow-none [&_.docx-wrapper>section]:!p-8"
                />
                {(isLoading || loadError) && (
                    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center">
                        {loadError ? (
                            <>
                                <p className="text-sm text-red-600">{loadError}</p>
                                <button
                                    type="button"
                                    onClick={() => setRenderAttempt((attempt) => attempt + 1)}
                                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:border-primary-300"
                                >
                                    Retry
                                </button>
                            </>
                        ) : (
                            <p className="animate-customPulse text-sm text-ink-muted">Loading blog...</p>
                        )}
                    </div>
                )}
            </div>

            <footer className="shrink-0 border-t border-border px-4 py-2.5">
                <p className="truncate text-[11px] text-ink-muted">
                    Source: {selectedBlog.source_path || selectedBlog.filename || "Unknown"}
                    {" | "}
                    {selectedBlog.is_full_source
                        ? "Full source"
                        : `Range: ${selectedBlog.range_from || "-"} - ${selectedBlog.range_to || "-"}`}
                </p>
            </footer>

            <Modal
                show={showTitleModal}
                onHide={() => !isSaving && setShowTitleModal(false)}
                size="md"
                centered
                dialogClassName="text-left"
            >
                <Modal.Header>
                    <div className="flex flex-col gap-1">
                        <Modal.Title className="text-lg font-semibold text-gray-900">Save blog</Modal.Title>
                        <p className="m-0 text-sm text-gray-500">Choose a title before saving this generated blog.</p>
                    </div>
                </Modal.Header>
                <Modal.Body>
                    <label htmlFor="blogTitle" className="block text-sm font-medium text-gray-700">Blog title</label>
                    <input
                        type="text"
                        id="blogTitle"
                        value={titleValue}
                        onChange={(event) => setTitleValue(event.target.value)}
                        onKeyDown={(event) => event.key === "Enter" && handleSave()}
                        placeholder="Enter a title for this blog"
                        className="mt-1 block w-full rounded-xl border border-gray-300 bg-white p-2 text-gray-900 outline-none"
                        maxLength={200}
                    />
                </Modal.Body>
                <Modal.Footer>
                    <button
                        type="button"
                        className="flex w-fit items-center justify-center gap-2 rounded-md px-3 py-2 transition hover:bg-light-hover-100"
                        onClick={() => setShowTitleModal(false)}
                        disabled={isSaving}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="flex w-fit items-center justify-center gap-2 rounded-md px-3 py-2 font-medium text-purple-600 transition hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-50"
                        onClick={handleSave}
                        disabled={!titleValue.trim() || isSaving}
                    >
                        {isSaving ? "Saving..." : "Save blog"}
                    </button>
                </Modal.Footer>
            </Modal>
        </div>
    );
}
