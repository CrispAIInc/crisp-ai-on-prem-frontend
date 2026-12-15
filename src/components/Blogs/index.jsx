import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Field from '../Field';
import SourcesDropdown from '../SourcesDropdown';
import { MainContext } from '../../contexts/mainContext';
import { DEFAULT_TOTAL_PDF_PAGES, MAIN_STUDIO_PANELS } from '../../globals';
import TimestampPicker from '../TimestampPicker';
import PageNumbersPicker from '../PageNumbersPicker';
import { ProjectContext } from '../../contexts/projectContext';
import {
    Info,
    Sparkles,
    ChevronDown,
    Check
} from "lucide-react";
import { formatTime, isValidPageFrame, isValidTimeFrame, toSeconds } from '../../utils';
import useMetadata from '../../hooks/useMetadata';
import makeApiRequest from '../../api';
import { useToast } from '../../contexts/toastContext';


const STEPS = [
    "Generating metadata...",
    "Generating business intelligence...",
    "Generating blog content...",
    "Almost there..."
];
function Blogs({ embedded = false }) {

    const { isProjectReadOnly } = useContext(ProjectContext);

    const {
        knowledgeBase,
        setSelectedBlog,
        setBlogs,
        setActiveStudioPanel,
        categoryOptions
    } = useContext(MainContext);

    const { generateMetadata } = useMetadata();

    const { notify } = useToast();


    const [selectionMode, setSelectionMode] = useState('assets');
    const [selectedIndexIds, setSelectedIndexIds] = useState([]);
    const [isIndexesDropdownOpen, setIsIndexesDropdownOpen] = useState(false);
    const [indexesDropdownPlacement, setIndexesDropdownPlacement] = useState('bottom');
    const [indexesMenuMaxHeight, setIndexesMenuMaxHeight] = useState(240);
    const indexesDropdownRef = useRef(null);
    const indexesMenuRef = useRef(null);

    const indexOptions = (categoryOptions || []).filter(({ id, value }) => id !== 'N/A' && value !== 'all');


    const [sourceIds, setSourceIds] = useState([]);
    const [context, setContext] = useState("");
    const [fullLength, setFullLength] = useState(false);
    const [start, setStart] = useState({ h: "00", m: "00", s: "00" });
    const [end, setEnd] = useState({ h: "00", m: "00", s: "05" });
    const [from, setFrom] = useState("1");
    const [step, setStep] = useState("");
    const [isGenerating, setIsGenerating] = useState(false);
    const [title, setTitle] = useState("");
    const [businessSchema, setBusinessSchema] = useState("");
    const [schemaError, setSchemaError] = useState("");
    const [isSchemaInfoOpen, setIsSchemaInfoOpen] = useState(false);
    const fileInputRef = useRef(null);

    // const sources = knowledgeBase.filter(item => item.file_type === "video" || item.file_type === "pdf");
    const selectedSources = knowledgeBase.filter(item => sourceIds.includes(item.source_id));
    const selectedSourcesWithoutImages = selectedSources.filter(item => item.file_type !== "img");
    const [to, setTo] = useState(selectedSources[0]?.total_pages || DEFAULT_TOTAL_PDF_PAGES);
    const selectedSourceType = selectedSources[0]?.file_type;
    const canShowAssetLengthPicker = selectedSources.length === 1 && selectedSources.every(item => item.file_type !== "img");


    const isTimeRangeValid = fullLength || !canShowAssetLengthPicker || selectedSourceType !== "video" || toSeconds(end) > toSeconds(start);
    const canGenerate = !isProjectReadOnly && (sourceIds.length > 0 || selectedIndexIds.length > 0) && context.trim().length > 0 && !schemaError && isTimeRangeValid;
    const sourceHasMetadata = Boolean(selectedSources[0]?.metadata?.summary?.content?.length > 0 && selectedSources[0]?.metadata?.highlights?.content?.length > 0 && selectedSources[0]?.metadata?.chapters?.content?.length > 0);

    useEffect(() => {
        function handleClickOutside(event) {
            if (indexesDropdownRef.current && !indexesDropdownRef.current.contains(event.target)) {
                setIsIndexesDropdownOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useLayoutEffect(() => {
        if (!isIndexesDropdownOpen || !indexesDropdownRef.current || !indexesMenuRef.current) return;

        const positionMenu = () => {
            const triggerRect = indexesDropdownRef.current.getBoundingClientRect();
            const menuHeight = indexesMenuRef.current.scrollHeight;
            const gap = 6;
            const spaceAbove = Math.max(0, triggerRect.top - gap);
            const spaceBelow = Math.max(0, window.innerHeight - triggerRect.bottom - gap);
            const shouldOpenAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;
            const availableSpace = shouldOpenAbove ? spaceAbove : spaceBelow;

            setIndexesDropdownPlacement(shouldOpenAbove ? 'top' : 'bottom');
            setIndexesMenuMaxHeight(Math.min(240, availableSpace));
        };

        positionMenu();
        window.addEventListener('resize', positionMenu);
        window.addEventListener('scroll', positionMenu, true);

        return () => {
            window.removeEventListener('resize', positionMenu);
            window.removeEventListener('scroll', positionMenu, true);
        };
    }, [isIndexesDropdownOpen, indexOptions.length]);

    function changeSelectionMode(mode) {
        if (mode === selectionMode) return;
        setSelectionMode(mode);
        setSelectedIndexIds([]);
        setSourceIds([]);
        setIsIndexesDropdownOpen(false);
    }

    function toggleIndex(indexId) {
        // only include one index if array is empty, if there is an index, change it with indexId
        setSelectedIndexIds(previous => (
            previous.length === 0
                ? [indexId]
                : previous[0] === indexId
                    ? []
                    : [indexId]
        ));
        // setSelectedIndexIds(previous => (
        //     previous.includes(indexId)
        //         ? previous.filter(id => id !== indexId)
        //         : [...previous, indexId]
        // ));
    }

    function handleBusinessSchemaChange(value) {
        setBusinessSchema(value);
        if (!value.trim()) {
            setSchemaError("");
            return;
        }

        try {
            JSON.parse(value);
            setSchemaError("");
        } catch {
            setSchemaError("Invalid business schema!");
        }
    }

    function handleSchemaFileUpload(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            handleBusinessSchemaChange(String(reader.result || ""));
        };
        reader.onerror = () => {
            setSchemaError("Could not read the business schema file.");
        };
        reader.readAsText(file);
        event.target.value = "";
    }

    async function generateBlog() {
        try {
            if (!canGenerate) return;

            if (!fullLength && canShowAssetLengthPicker) {
                const source = selectedSources[0];

                switch (source.file_type) {
                    case "video":
                    case "audio":
                        if (!isValidTimeFrame(source.source_duration, start, end)) {
                            throw new Error("Invalid time frame selected.");
                        }
                        break;

                    case "pdf":
                        if (!isValidPageFrame(source.total_pages, from, to)) {
                            throw new Error("Invalid page frame selected.");
                        }
                        break;

                    default:
                        break;
                }
            }


            setIsGenerating(true);

            setStep("");

            // ============== generating metadata =====================
            // if (!sourceHasMetadata) {
            //     setStep(STEPS[0]);
            //     await generateMetadata("", "medium", [{ id: "summary" }, { id: "highlights" }, { id: "chapters" }], [selectedSources[0]], { isGraph: true });
            // }

            if (!sourceHasMetadata && selectedSourcesWithoutImages.length > 0) {
                setStep(STEPS[0]);
                await generateMetadata("", "medium", [{ id: "summary" }, { id: "highlights" }, { id: "chapters" }], selectedSources.filter(item => item.file_type !== 'img'), { isGraph: true });
            } else if (selectedIndexIds.length > 0) {
                setStep(STEPS[0]);
                await generateMetadata("", "medium", [{ id: "summary" }, { id: "highlights" }, { id: "chapters" }], knowledgeBase.filter(item => item.index_id === selectedIndexIds[0]).filter(item => item.file_type !== 'img'), { isGraph: true });
            }

            // =============== generating blog ===================
            setStep(STEPS[2]);
            const payload = {
                // sources: {
                //     file_type: selectedSources[0].file_type,
                //     source_id: selectedSources[0].source_id,
                //     index_id: selectedSources[0].index_id,
                //     source_path: selectedSources[0].source_path,
                //     category: selectedSources[0].category,
                // },
                sources: selectedSources.map(source => ({ file_type: source.file_type, source_id: source.source_id, index_id: source.index_id, source_path: source.source_path, category: source.category })),
                indexes: selectedIndexIds,
                isFullSource: canShowAssetLengthPicker ? fullLength : null,
                from: canShowAssetLengthPicker ? (selectedSources[0].file_type === "video" ? formatTime(start) : Number(from)) : undefined,
                to: canShowAssetLengthPicker ? (selectedSources[0].file_type === "video" ? formatTime(end) : Number(to)) : undefined,
                context,
                inputContext: context,
                title: title.trim(),
                ontology: businessSchema.trim(),
            };
            const { success, message, ...newBlog } = await makeApiRequest('/blog', 'POST', payload);

            if (success) {
                setStep(STEPS[3]);
                // setBlogs(prev => [...prev, newBlog]);
                setSelectedBlog(newBlog);
                setActiveStudioPanel(MAIN_STUDIO_PANELS.BLOGS);
                // setShowBlogModal(true);
            } else {
                throw new Error(message || "couldn't donwload the blog");
            }

        } catch (error) {
            console.log(error);
            notify({
                variant: "error",
                heading: "Couldn't generate blog",
                subheading: error.message || "Something went wrong. Please verify your inputs and try again..",
            });
        } finally {
            setIsGenerating(false);
            setStep("");
        }
    }

    const horizontalPadding = embedded ? "px-[14px]" : "px-[14px]";
    return (
        <div className="h-full min-h-0 flex flex-col overflow-hidden bg-white">
            {!embedded && (
                <div className={`${horizontalPadding} pt-4 pb-3 border-b border-border shrink-0`}>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-[14.5px] font-semibold text-ink">Generate Blogs</h2>
                    </div>
                    <p className="text-xs text-ink-secondary mt-0.5">Extract insights from your files and turn them into well-structured, publish-ready blogs.</p>
                </div>
            )}

            <div className={`flex-1 min-h-0 overflow-y-auto ${horizontalPadding} ${embedded ? "pt-3.5 pb-3 mb-0" : "mb-3"}`}>
                <Field label={selectionMode === 'assets' ? 'Assets' : 'Indexes'}>
                    <div className="flex items-center gap-1">
                        <div className="flex items-center rounded-lg border border-border p-0.5" role="group" aria-label="Selection type">
                            <button
                                type="button"
                                onClick={() => changeSelectionMode('assets')}
                                aria-pressed={selectionMode === 'assets'}
                                className={`rounded-md px-2.5 py-1.5 text-[11px] ${selectionMode === 'assets' ? 'bg-gray-200 text-ink' : 'text-ink-muted hover:text-ink'}`}
                            >
                                Assets
                            </button>
                            <button
                                type="button"
                                onClick={() => changeSelectionMode('indexes')}
                                aria-pressed={selectionMode === 'indexes'}
                                className={`rounded-md px-2.5 py-1.5 text-[11px] ${selectionMode === 'indexes' ? 'bg-gray-200 text-ink' : 'text-ink-muted hover:text-ink'}`}
                            >
                                Indexes
                            </button>
                        </div>
                        {selectionMode === 'indexes' ? (
                            <div ref={indexesDropdownRef} className="relative flex-1 w-full">
                                <button
                                    type="button"
                                    onClick={() => setIsIndexesDropdownOpen(open => !open)}
                                    aria-expanded={isIndexesDropdownOpen}
                                    className="flex items-center justify-between gap-2 border border-border rounded-lg p-2 text-[11px] text-ink bg-surface hover:border-border-strong w-full"
                                >
                                    <span className="whitespace-nowrap">
                                        {selectedIndexIds.length
                                            ? `${selectedIndexIds.length} index${selectedIndexIds.length > 1 ? 'es' : ''} selected`
                                            : 'Select index(es)'}
                                    </span>
                                    <ChevronDown size={14} className={`text-ink-muted shrink-0 transition-transform ${isIndexesDropdownOpen ? 'rotate-180' : ''}`} />
                                </button>
                                {isIndexesDropdownOpen && (
                                    <div
                                        ref={indexesMenuRef}
                                        style={{ maxHeight: indexesMenuMaxHeight }}
                                        className={`absolute z-30 left-0 min-w-full w-max max-w-64 overflow-x-hidden overflow-y-auto overscroll-contain bg-white border border-border rounded-xl shadow-md p-1.5 ${indexesDropdownPlacement === 'top' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'}`}
                                    >
                                        {indexOptions.length ? indexOptions.map(index => {
                                            const checked = selectedIndexIds.includes(String(index.id));
                                            const hasAssets = knowledgeBase.some(asset => String(asset.index_id) === String(index.id));
                                            return (
                                                <button
                                                    key={index.id}
                                                    type="button"
                                                    disabled={!hasAssets}
                                                    onClick={() => toggleIndex(String(index.id))}
                                                    title={!hasAssets ? 'This index cannot be used because it has no assets.' : undefined}
                                                    className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-left hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60"
                                                >
                                                    <span className="flex-1 text-[12.5px] text-ink truncate">{index.label}</span>
                                                    {!hasAssets && (
                                                        <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-ink-muted bg-gray-100">
                                                            No assets
                                                        </span>
                                                    )}
                                                    <span className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 ${checked ? 'bg-primary-300 border-primary-200 text-white' : 'border-border-strong'}`}>
                                                        {checked && <Check size={10} strokeWidth={3} />}
                                                    </span>
                                                </button>
                                            );
                                        }) : (
                                            <div className="px-2.5 py-3 text-[12.5px] text-ink-muted text-center">No indexes available</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex-1 w-full">
                                <SourcesDropdown
                                    sources={knowledgeBase}
                                    selectedSourceIds={sourceIds}
                                    onSelectedSourceIdsChange={setSourceIds}
                                />
                            </div>
                        )}
                    </div>
                    {/* {selectionMode === 'indexes' && (
                                        <p className="mt-1.5 text-[11px] text-ink-muted">
                                            Business intelligence generation currently requires selecting an asset.
                                        </p>
                                    )} */}
                </Field>

                <Field label="">
                    {/* FULL ASSET LENGTH */}
                    {
                        (canShowAssetLengthPicker) && (
                            <label className="flex items-center gap-2 text-[12.5px] font-medium text-ink cursor-pointer w-fit">
                                <input
                                    type="checkbox"
                                    checked={fullLength}
                                    onChange={(e) => setFullLength(e.target.checked)}
                                    className="w-4 h-4 rounded accent-primary"
                                />
                                Include full asset length
                            </label>
                        )
                    }

                    {
                        (!fullLength && canShowAssetLengthPicker) && (
                            <>
                                {
                                    (selectedSourceType === "video" || selectedSourceType === "audio") ? (
                                        <TimestampPicker
                                            start={start}
                                            setStart={setStart}
                                            end={end}
                                            setEnd={setEnd}
                                        />
                                    ) : selectedSourceType === "pdf" ? (
                                        <PageNumbersPicker
                                            totalPages={selectedSources[0]?.total_pages || DEFAULT_TOTAL_PDF_PAGES}
                                            setStart={setFrom}
                                            setEnd={setTo}
                                            isDisabled={fullLength}
                                        />
                                    ) : null
                                }
                            </>
                        )
                    }
                </Field>

                <Field label="Context">
                    <textarea
                        value={context}
                        onChange={(e) => setContext(e.target.value)}
                        placeholder="Add context to guide the generation (e.g. travel, finance, etc.)"
                        className="w-full min-h-[78px] border border-border rounded-lg px-2.5 py-2.5 text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-primary resize-y bg-gray-100"
                    />
                </Field>

                <div className="relative w-full pt-1">
                    <div className="mb-1 flex items-center gap-2">
                        <div className="relative flex flex-1 items-center gap-1">
                            <label className="text-[12.5px] font-semibold text-ink">Business Schema (Optional)</label>
                            <Info
                                aria-label="Business schema help"
                                onMouseEnter={() => setIsSchemaInfoOpen(true)}
                                onMouseLeave={() => setIsSchemaInfoOpen(false)}
                                className="relative w-5 cursor-help"
                            />
                            {isSchemaInfoOpen && (
                                <div className="absolute left-0 top-full z-40 w-[300px] max-w-full rounded-md border border-textColor-100/50 bg-background_workspace p-2 text-sm text-textColor-200 shadow-lg">
                                    Add a JSON schema to guide the blog&apos;s structure and the business information it covers. If omitted, the blog is based on the source and context.
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            className="rounded-lg border border-textColor-100 bg-transparent p-2 text-sm font-medium focus:outline-none"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            Upload JSON
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            accept=".json,application/json"
                            className="hidden"
                            onChange={handleSchemaFileUpload}
                        />
                    </div>
                    <textarea
                        value={businessSchema}
                        onChange={(e) => handleBusinessSchemaChange(e.target.value)}
                        placeholder="Paste or type business schema here (in JSON format)..."
                        className="w-full min-h-[78px] resize-y rounded-lg border border-border bg-gray-100 px-2.5 py-2.5 text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-primary"
                    />
                    {schemaError && (
                        <p role="alert" className="mt-1 text-xs font-medium text-red-500">{schemaError}</p>
                    )}
                </div>

                {/* FULL ASSET LENGTH */}
                {/* <Field label="">
                    {
                        selectedSources.length > 0 && (
                            <label className="flex items-center gap-2 text-[12.5px] font-medium text-ink cursor-pointer w-fit">
                                <input
                                    type="checkbox"
                                    checked={fullLength}
                                    onChange={(e) => setFullLength(e.target.checked)}
                                    className="w-4 h-4 rounded accent-primary"
                                />
                                Include full asset length
                            </label>
                        )
                    }

                    {
                        !fullLength && (
                            <>
                                {
                                    selectedSourceType === "video" ? (
                                        <TimestampPicker
                                            start={start}
                                            setStart={setStart}
                                            end={end}
                                            setEnd={setEnd}
                                        />
                                    ) : selectedSourceType === "pdf" ? (
                                        <PageNumbersPicker
                                            totalPages={selectedSources[0]?.total_pages || DEFAULT_TOTAL_PDF_PAGES}
                                            setStart={setFrom}
                                            setEnd={setTo}
                                            isDisabled={fullLength}
                                        />
                                    ) : null
                                }
                            </>
                        )
                    }
                </Field> */}

                <Field label="Title (Optional)">
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Write a title for the blog"
                        className="w-full rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-primary"
                    />
                </Field>
            </div>

            <div className={`${horizontalPadding} py-3.5 border-t border-border shrink-0`}>
                <button
                    type="button"
                    disabled={!canGenerate}
                    onClick={generateBlog}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg py-3 text-[13.5px] font-bold gradient-primary text-white text-xs hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                    <Sparkles size={14} className={`${isGenerating && "animate-customPulse"}`} />
                    <span className={`${isGenerating && "animate-customPulse"}`}>
                        {
                            isGenerating ? "Generating..." : "Generate"
                        }
                    </span>
                </button>
            </div>
        </div>
    );
}

export default Blogs;