import { FileText, File, Film, X } from "lucide-react";
import Waveform from '../WaveForm';


const formatSize = (bytes) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const renderPreview = ({ file, preview, type }) => {
    switch (type) {
        case "image":
        case "pdf":
            return <img src={preview} alt={file.name} className="h-full w-full object-cover" />;
        case "video":
            return (
                <div className="relative h-full w-full bg-black">
                    <video
                        src={`${preview}#t=0.1`}
                        preload="metadata"
                        muted
                        className="h-full w-full object-cover"
                    />
                    <span className="absolute left-2 bottom-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                        <Film size={14} />
                    </span>
                </div>
            );
        case "audio":
            return (
                <div className="flex h-full w-full items-center justify-center bg-purple-50">
                    <Waveform />
                </div>
            );
        case "doc":
            return (
                <div className="flex h-full w-full items-center justify-center bg-blue-50">
                    <FileText size={36} className="text-blue-500" />
                </div>
            );
        default:
            return (
                <div className="flex h-full w-full items-center justify-center bg-gray-100">
                    <File size={36} className="text-gray-400" />
                </div>
            );
    }
};

export default function FileCard({ thumbnail, onRemove }) {
    const { file, type, duration } = thumbnail;
    const ext = file.name.includes(".") ? file.name.split(".").pop().toUpperCase() : "FILE";
    const meta = [ext, duration, formatSize(file.size)].filter(Boolean).join(" · ");

    return (
        <div className="relative w-44 overflow-hidden rounded-2xl border border-primary-200 bg-white">
            <div className="h-24 w-full">{renderPreview(thumbnail)}</div>

            <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${file.name}`}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center"
            >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-white">
                    <X size={12} strokeWidth={2.5} />
                </span>
            </button>

            <div className="p-2">
                <p className="truncate text-sm font-semibold text-gray-900" title={file.name}>
                    {file.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-gray-600">{meta}</p>
            </div>
        </div>
    );
}