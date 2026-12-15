import {
    Sparkles
} from "lucide-react";
import { useContext } from "react";
import makeApiRequest from '../../api';
import { MainContext } from '../../contexts/mainContext';
import { ProjectContext } from '../../contexts/projectContext';
import { useToast } from '../../contexts/toastContext';
import { MAIN_STUDIO_PANELS, REEL_VERBOSITY_OPTIONS } from '../../globals';
import CollapsibleSection from "../CollapsibleSection";
import Field from '../Field';
import MetadataVerbosity from '../MetadataVerbosity';
import SourcesDropdown from "../SourcesDropdown";


export default function Shorts({ embedded = false }) {

    const { isProjectReadOnly } = useContext(ProjectContext);
    const {
        knowledgeBase,
        setSelectedReel,
        setActiveStudioPanel,
        shortsSourceIds,
        setShortsSourceIds,
        isGeneratingShorts,
        setIsGeneratingShorts,
        shortsContext,
        setShortsContext,
        shortsTitle,
        setShortsTitle,
        shortsVerbosity,
        setShortsVerbosity
    } = useContext(MainContext);

    const {
        notify
    } = useToast();

    const firstSelectedAssetFiletype = knowledgeBase.find(item => item.source_id === shortsSourceIds[0])?.file_type;

    const supportedAssets = firstSelectedAssetFiletype ? knowledgeBase.filter(item => (item.file_type === firstSelectedAssetFiletype)) : knowledgeBase.filter(item => (item.file_type === "video" || item.file_type === "audio"));

    const canGenerate = !isProjectReadOnly && shortsSourceIds.length > 0;

    async function generateShort() {
        if (isProjectReadOnly) return;

        const payload = {
            sources: knowledgeBase.filter(i => shortsSourceIds.includes(i.source_id)).map(source => ({ source_id: source.source_id, index_id: source.index_id })),
            context: shortsContext,
            title: shortsTitle,
            verbosityValue: shortsVerbosity //shortsReelDuration
        };

        try {
            setIsGeneratingShorts(true);
            const { success, message, newReel } = await makeApiRequest('/reels', 'POST', payload);
            console.log(newReel);

            if (!success) {
                throw new Error(message);
            }

            setSelectedReel(newReel);
            setActiveStudioPanel(MAIN_STUDIO_PANELS.SHORTS);

            // setIsReelGenerated(true);
            setShortsContext('');

        } catch (error) {
            console.log(error);
            notify({
                variant: "error",
                heading: "Couldn't generate reel!",
                subheading: error?.message || "",
            });
        } finally {
            setIsGeneratingShorts(false);
        }
    }

    const horizontalPadding = embedded ? "px-[14px]" : "px-[18px]";

    return (
        <div className="h-full min-h-0 flex flex-col overflow-hidden bg-white">
            {!embedded && (
                <div className={`${horizontalPadding} pt-4 pb-3 border-b border-border shrink-0`}>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-[14.5px] font-semibold text-ink">Generate Shorts</h2>
                    </div>
                    <p className="text-xs text-ink-secondary mt-0.5">Turn long-form content into engaging Shorts in minutes.</p>
                </div>
            )}

            <div className={`flex-1 min-h-0 overflow-y-auto ${horizontalPadding} ${embedded ? "pt-3.5 pb-3" : ""}`}>
                <Field label="Assets">
                    <SourcesDropdown
                        sources={supportedAssets}
                        selectedSourceIds={shortsSourceIds}
                        onSelectedSourceIdsChange={setShortsSourceIds}
                    />
                </Field>

                <Field label="Context">
                    <p className="text-xs text-ink-secondary mt-1 mb-2">When no context or topic is provided, the Short will be based on the existing highlights.</p>
                    <textarea
                        value={shortsContext}
                        onChange={(e) => setShortsContext(e.target.value)}
                        placeholder="Add context to guide the generation — audience, tone, or what to focus on…"
                        className="w-full min-h-[78px] border border-border rounded-lg px-2.5 py-2.5 text-[12.5px] text-ink placeholder:text-ink-muted outline-none focus:border-primary resize-y bg-gray-100"
                    />
                </Field>

                <Field label="Title">
                    <input
                        type="text"
                        value={shortsTitle}
                        onChange={(e) => setShortsTitle(e.target.value)}
                        placeholder='Write a title for the Short'
                        className="flex-1 outline-none border border-gray-200 w-full text-[12.5px] text-ink placeholder:text-ink-muted bg-gray-100 rounded-lg px-3 py-2"
                    />
                </Field>

                <CollapsibleSection title="Advanced settings" defaultOpen>
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <label className="text-sm font-medium text-ink-secondary">Short duration</label>
                            {/* <p className="text-sm p-1 rounded-md font-bolt bg-primary-100/50 text-primary-200">{convertSecondsToHumanText(reelDuration)}</p> */}
                        </div>
                        {/* <VerbositySlider value={shortsReelDuration} onChange={setShortsReelDuration} /> */}
                        <MetadataVerbosity options={REEL_VERBOSITY_OPTIONS} onChange={setShortsVerbosity} />
                        <p className="text-[11.5px] text-ink-muted mt-3">
                            Controls how much detail is included in the generated Short.
                        </p>
                    </div>
                </CollapsibleSection>
            </div>

            <div className={`${horizontalPadding} py-3.5 border-t border-border shrink-0`}>
                <button
                    type="button"
                    disabled={!canGenerate}
                    onClick={generateShort}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg py-3 text-[13.5px] font-bold gradient-primary text-white text-xs hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                    <Sparkles size={14} className={`${isGeneratingShorts && "animate-customPulse"}`} />
                    <span className={`${isGeneratingShorts && "animate-customPulse"}`}>
                        {
                            isGeneratingShorts ? "Generating Short" : "Generate Short"
                        }
                    </span>
                </button>
            </div>
        </div>
    );
}