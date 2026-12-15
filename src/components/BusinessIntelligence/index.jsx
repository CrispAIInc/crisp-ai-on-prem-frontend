import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Field from "../Field";
import SourcesDropdown from '../SourcesDropdown';
import { MainContext } from '../../contexts/mainContext';
import { useToast } from '../../contexts/toastContext';
import { ProjectContext } from '../../contexts/projectContext';
import {
    Sparkles,
    Info,
    Check,
    ChevronDown
} from "lucide-react";
import BaseHeading from '../BaseHeading';
import TimestampPicker from '../TimestampPicker';
import PageNumbersPicker from '../PageNumbersPicker';
import { DEFAULT_TOTAL_PDF_PAGES } from '../../globals';
import useMetadata from '../../hooks/useMetadata';
import { formatTime, toSeconds } from '../../utils';
import makeApiRequest from '../../api';


const STEPS = [
    "Generating metadata...",
    "Generating business intelligence...",
    "Generating graph content...",
    "Almost there..."
];

function BusinessIntelligence({ embedded = false }) {

    const { isProjectReadOnly } = useContext(ProjectContext);
    const [selectionMode, setSelectionMode] = useState('assets');
    const [selectedIndexIds, setSelectedIndexIds] = useState([]);
    const [isIndexesDropdownOpen, setIsIndexesDropdownOpen] = useState(false);
    const [indexesDropdownPlacement, setIndexesDropdownPlacement] = useState('bottom');
    const [indexesMenuMaxHeight, setIndexesMenuMaxHeight] = useState(240);
    const indexesDropdownRef = useRef(null);
    const indexesMenuRef = useRef(null);

    const {
        knowledgeBase,
        categoryOptions,
        setSelectedJsonEntity,
        sourceIds, setSourceIds,
        isGenerating, setIsGenerating,
        context, setContext,
        title, setTitle,
        isInfoTooltipOpen, setIsInfoTooltipOpen,
        formatted, setFormatted,
        jsonInput, setJsonInput,
        fileInputRef,
        error, setError,
        fullLength, setFullLength,
        start, setStart,
        end, setEnd,
        from, setFrom,
        to, setTo,
        step, setStep,
    } = useContext(MainContext);

    const {
        notify
    } = useToast();

    const { generateMetadata } = useMetadata();



    // const sources = knowledgeBase.filter(item => item.file_type === "video" || item.file_type === "pdf");
    const selectedSources = knowledgeBase.filter(item => sourceIds.includes(item.source_id));
    const indexOptions = (categoryOptions || []).filter(({ id, value }) => id !== 'N/A' && value !== 'all');
    // This state displays the current process description during the generation phase.


    const selectedSourceType = selectedSources[0]?.file_type;
    const usesTimestampPicker = !fullLength && selectedSources.length === 1 && (selectedSourceType === "video" || selectedSourceType === "audio");
    const isTimeRangeValid = !usesTimestampPicker || toSeconds(end) > toSeconds(start);
    const canGenerate = !isProjectReadOnly && (sourceIds.length > 0 || selectedIndexIds.length > 0) && context.trim().length > 0 && isTimeRangeValid;
    const selectedSourcesWithoutImages = selectedSources.filter(item => item.file_type !== "img");
    // const sourceHasMetadata = Boolean(selectedSources[0]?.metadata?.summary?.content?.length > 0 && selectedSources[0]?.metadata?.highlights?.content?.length > 0 && selectedSources[0]?.metadata?.chapters?.content?.length > 0);
    const sourceHasMetadata = selectedSourcesWithoutImages.some(source => source.metadata?.summary?.content?.length > 0 && source.metadata?.highlights?.content?.length > 0 && source.metadata?.chapters?.content?.length > 0);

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


    const formatJSON = (json) => {
        try {
            const parsed = JSON.parse(json);
            const pretty = JSON.stringify(parsed, null, 2);
            setFormatted(pretty);
            setError("");
        } catch (err) {
            setError("Invalid business schema!");
            setFormatted("");
        }
    };

    const handleChange = (e) => {
        const value = e.target.value;
        setJsonInput(value);
        formatJSON(value);
    };

    const handleFileUpload = (e) => {

        const file = e.target.files[0];
        if (!file) return;

        console.log("sd");
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target.result;
            setJsonInput(text);
            formatJSON(text);
        };
        reader.readAsText(file);
    };

    const handleTabClick = (e) => {
        if (e.key === "Tab") {
            e.preventDefault();

            const start = e.target.selectionStart;
            const end = e.target.selectionEnd;

            if (e.shiftKey) {
                // Remove tab
                const before = jsonInput.substring(0, start);
                if (before.endsWith("\t")) {
                    const newValue =
                        jsonInput.substring(0, start - 1) +
                        jsonInput.substring(end);
                    setJsonInput(newValue);

                    setTimeout(() => {
                        e.target.selectionStart = e.target.selectionEnd = start - 1;
                    }, 0);
                }
            } else {
                // Add tab
                const newValue =
                    jsonInput.substring(0, start) +
                    "\t" +
                    jsonInput.substring(end);

                setJsonInput(newValue);

                setTimeout(() => {
                    e.target.selectionStart = e.target.selectionEnd = start + 1;
                }, 0);
            }
        }
    };

    async function handleGenerateEntity() {
        try {
            if (!canGenerate) return;

            console.log(toSeconds(to));
            console.log(toSeconds(from));

            if (!fullLength && toSeconds(to) <= toSeconds(from)) {
                throw new Error("'To' value must be later than From value.");
            }

            setIsGenerating(true);
            setStep("");

            if (!sourceHasMetadata && selectedSourcesWithoutImages.length > 0) {
                setStep(STEPS[0]);
                await generateMetadata("", "medium", [{ id: "summary" }, { id: "highlights" }, { id: "chapters" }], selectedSources.filter(item => item.file_type !== 'img'), { isGraph: true });
            } else if (selectedIndexIds.length > 0) {
                setStep(STEPS[0]);
                await generateMetadata("", "medium", [{ id: "summary" }, { id: "highlights" }, { id: "chapters" }], knowledgeBase.filter(item => item.index_id === selectedIndexIds[0]).filter(item => item.file_type !== 'img'), { isGraph: true });
            }

            setStep(STEPS[1]);
            const payload = {
                sources: selectedSources.map(source => ({ file_type: source.file_type, source_id: source.source_id, index_id: source.index_id })),
                indexes: selectedIndexIds,
                selectedOptions: ["graph"],
                inputContext: context,
                ontology: jsonInput,
                title,
                isFullSource: fullLength,
                from: selectedSources.length > 0 ? ((selectedSources[0].file_type === "video" || selectedSources[0].file_type === "audio") ? formatTime(start) : Number(from)) : undefined,
                to: selectedSources.length > 0 ? ((selectedSources[0].file_type === "video" || selectedSources[0].file_type === "audio") ? formatTime(end) : Number(to)) : undefined,
            };
            let response = await makeApiRequest('/graphs', 'POST', payload);

            setStep(STEPS.at(-1));
            setSelectedJsonEntity(response);
            notify({
                variant: "success",
                heading: "Entity generated successfully!"
            });
            setContext("");
        } catch (error) {
            console.log(error);
        } finally {
            setIsGenerating(false);
            setStep("");
        }

    }


    const horizontalPadding = "px-[14px]";

    return (
        <div className={`h-full min-h-0 flex flex-col overflow-hidden bg-white ${embedded ? "" : horizontalPadding}`}>
            {!embedded && (
                <div className="pt-4 pb-3 border-b border-border shrink-0">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-[14.5px] font-semibold text-ink">Business Intelligence</h2>
                    </div>
                    <p className="text-xs text-ink-secondary mt-0.5">Analyze videos and documents and turn their content into detailed, machine-readable JSON format.</p>
                </div>
            )}

            <div className={`flex-1 min-h-0 overflow-y-auto ${embedded ? `${horizontalPadding} pt-3.5 pb-3` : "mb-3"}`}>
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
                        (selectedSources.length === 1 && selectedSources.every(item => item.file_type !== "img")) && (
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
                        (!fullLength && selectedSources.length === 1 && selectedSources.every(item => item.file_type !== "img")) && (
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

                {/* JSON INPUT */}
                <div className="relative w-full pt-4">
                    <div className="flex items-center gap-2 mb-1">
                        <div className="relative flex items-center gap-1 flex-1">
                            <label className="block text-[12.5px] font-semibold text-ink">Business Schema (optional)</label>
                            <Info onMouseOver={() => setIsInfoTooltipOpen(true)} onMouseLeave={() => setIsInfoTooltipOpen(false)} className={`!relative !w-5`} />

                            {
                                isInfoTooltipOpen && (
                                    <div className={`absolute right-0 p-2 bg-background_workspace shadow-lg rounded-md w-[300px] max-w-[300px] left-0 z-40 top-full text-textColor-200 !border !border-textColor-100/50 text-sm`}>If no business schema was provided, the generation will be based on the context.</div>
                                )
                            }
                        </div>
                        <button className={`font-medium text-sm p-2 bg-transparent border border-textColor-100 rounded-lg focus:outline-none`}
                            onClick={() => fileInputRef.current.click()}
                        >
                            Upload JSON
                        </button>
                        <input type="file" ref={fileInputRef} accept=".json" style={{ display: 'none' }} onChange={handleFileUpload} />
                    </div>
                    <textarea
                        value={jsonInput}
                        onChange={handleChange}
                        placeholder="Paste or type business schema here (in JSON format)..."
                        className="w-full min-h-[78px] border border-border rounded-lg px-2.5 py-2.5 text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-primary resize-y bg-gray-100"
                        onKeyDown={handleTabClick}
                    />

                    {/* Error */}
                    {(error && jsonInput.trim().length > 0) && (
                        <BaseHeading className="!text-red-500 font-medium" text={error} />
                    )}
                </div>

                <Field label="Title (Optional)">
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder='Write a title for the entity'
                        className="flex-1 outline-none border border-gray-200 w-full text-[12.5px] text-ink placeholder:text-ink-muted bg-gray-100 rounded-lg px-3 py-2"
                    />
                </Field>
            </div>

            <div className={`py-3.5 border-t border-border shrink-0 ${embedded ? horizontalPadding : ""}`}>
                <button
                    type="button"
                    disabled={!canGenerate}
                    onClick={handleGenerateEntity}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg py-3 text-[13.5px] font-bold gradient-primary text-white text-xs hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                    <Sparkles size={14} className={`${isGenerating && "animate-customPulse"}`} />
                    <span className={`${isGenerating && "animate-customPulse"}`}>
                        {
                            isGenerating ? `${step}` : "Generate"
                        }
                    </span>
                </button>
            </div>
        </div>
    );
}

export default BusinessIntelligence;