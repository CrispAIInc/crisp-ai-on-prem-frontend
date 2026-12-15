import React, { useContext, useEffect, useState } from 'react';
import { MainContext } from "../../contexts/mainContext.jsx";
import { ArrowUpFromLine, AudioLines } from 'lucide-react';
import { generatePdfThumbnail } from '../../utils.js';
import FileCard from "../FileCard";

const formatDuration = (s) => {
    if (s == null) return null;
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

const getMediaDuration = (url, kind) =>
    new Promise((resolve) => {
        const el = document.createElement(kind); // "audio" | "video"
        el.preload = "metadata";
        el.onloadedmetadata = () =>
            resolve(Number.isFinite(el.duration) ? el.duration : null);
        el.onerror = () => resolve(null);
        el.src = url;
    });

const WORD_TYPES = [
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const getKind = (type) =>
    type.startsWith("audio/") ? "audio"
        : type.startsWith("video/") ? "video"
            : type.startsWith("image/") ? "image"
                : type === "application/pdf" ? "pdf"
                    : WORD_TYPES.includes(type) ? "doc"
                        : "unknown";


const FileUploader = ({ isFineGrained, setIsFineGrained, selectedFiles, setSelectedFiles, selectedFileFormat = '', setSelectedFileFormat, setIsVideoIncluded }) => {

    const { isFileUploading } = useContext(MainContext);


    const [fileThumbnails, setFileThumbnails] = useState([]);
    // const [isInfoTooltipOpen, setIsInfoTooltipOpen] = useState(false);

    const handleFileUpload = async (event) => {
        const files = Array.from(event.target.files);
        setSelectedFiles((prev) => [...prev, ...files]);

        const thumbnails = await Promise.all(
            files.map(async (file) => {
                const kind = getKind(file.type);
                let preview = null;
                let duration = null;

                if (["image", "video", "audio"].includes(kind)) {
                    preview = URL.createObjectURL(file);
                } else if (kind === "pdf") {
                    preview = await generatePdfThumbnail(file);
                }

                if (kind === "audio" || kind === "video") {
                    duration = formatDuration(await getMediaDuration(preview, kind));
                }

                return { file, preview, type: kind, duration };
            })
        );

        setSelectedFileFormat(files[0]?.type ?? "");
        setFileThumbnails((prev) => [...prev, ...thumbnails]);
    };

    const handleRemoveThumbnail = (index) => {
        setFileThumbnails((prev) => {
            const updated = [...prev];
            if (updated[index].preview) {
                URL.revokeObjectURL(updated[index].preview); // Clean up URL for images/videos
            }
            updated.splice(index, 1);
            return updated;
        });
    };

    useEffect(() => {
        setSelectedFiles(fileThumbnails?.map(item => item?.file));
        // if no video files in the selected files, set isVideoNotIncluded to true, else false
        const hasVideo = fileThumbnails.some(item => item.file.type.startsWith('video/'));
        setIsVideoIncluded(hasVideo);
    }, [fileThumbnails]);

    const renderThumbnail = (thumbnail, index) => {
        const { file, preview, type } = thumbnail;

        if (type.startsWith('image/') || type === 'application/pdf') {
            return (
                <img
                    src={preview}
                    alt={file.name}
                    className="object-cover w-full h-full rounded-xl !border !border-primary-200"
                />
            );
        } else if (type.startsWith('audio')) {
            return (
                <div className="flex flex-col items-center justify-center rounded-lg bg-purple-50 p-4">
                    <AudioLines size={32} className="text-primary-300" />

                    {/* <p className="mt-2 text-sm font-medium truncate">
                        {file.name}
                    </p> */}
                </div>
            );
        } else if (type.startsWith('video/')) {
            return (
                <video
                    src={preview}
                    className="object-cover w-full h-full rounded-xl !border !border-primary-200"
                    controls
                />
            );
        } else if (
            type === 'application/msword' ||
            type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
            return (
                <div className="flex flex-col items-center justify-center w-full h-32 bg-blue-200 rounded-md">
                    <p className="font-bold text-blue-700">DOC</p>
                    <p className="text-xs text-center text-gray-500 break-all">{file.name}</p>
                </div>
            );
        } else {
            return (
                <div className="flex flex-col items-center justify-center w-full h-32 bg-gray-300 rounded-md">
                    <p className="font-bold text-gray-700">Unsupported</p>
                    <p className="text-xs text-gray-500">{file.name}</p>
                </div>
            );
        }
    };

    return (
        <div className={`relative flex flex-col items-center p-4 border-dashed border-[0.5px] rounded-xl border-primary-200 bg-primary-100/50 w-full min-w-0 h-full overflow-x-hidden`}>
            <input
                type="file"
                multiple
                // accept={selectedFileFormat || ''}
                accept="application/*, video/*, image/*, audio/*"
                className="hidden"
                id="file-input"
                onChange={handleFileUpload}
            />
            <label
                htmlFor="file-input"
                className="w-full p-4 text-center cursor-pointer text-primary-300"
            >
                {!isFileUploading ? <>
                    <ArrowUpFromLine size={40} className="mx-auto mb-3" />
                    <p className="font-bold">Click to browse files</p>

                    <p className="mt-1 text-sm">
                        If fine-grained mode selected, videos longer than <span className="font-medium">15 minutes</span> will be processed in <span className="font-medium">normal mode</span>
                    </p>

                    <p className="mt-1 text-sm">
                        Supported: Videos, Audio files, Images & PDFs | Size ≤2GB | Video duration ≤5 hours
                    </p>
                </> : <p className="text-sm">Processing source ingestion...</p>
                }
            </label>
            <div className="w-full max-h-[35vh] flex items-start gap-2 flex-wrap mt-3 pt-2 overflow-y-auto overflow-x-hidden">
                {fileThumbnails.map((thumbnail, index) => (
                    <FileCard
                        key={`${thumbnail.file.name}-${index}`}
                        thumbnail={thumbnail}
                        onRemove={() => handleRemoveThumbnail(index)}
                    />
                ))}
            </div>
        </div>
    );
};

export default FileUploader;
