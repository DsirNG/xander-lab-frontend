import pdf from "../assets/file-icons/pdf.svg";
import xls from "../assets/file-icons/xls.svg";
import audio from "../assets/file-icons/audio.svg";
import txt from "../assets/file-icons/txt.svg";
import img from "../assets/file-icons/img.svg";
import zip from "../assets/file-icons/zip.svg";
import code from "../assets/file-icons/code.svg";
import ppt from "../assets/file-icons/ppt.svg";
import md from "../assets/file-icons/md.svg";
import doc from "../assets/file-icons/doc.svg";
import { fileIconType } from './fileIconType';
const icons = { pdf, xls, audio, txt, img, zip, code, ppt, md, doc };

const STACK_LAYER_STYLES = [
    "relative z-30 drop-shadow-sm",
    "relative -ml-5 z-20 scale-[0.94] rotate-[6deg] opacity-95 drop-shadow-sm",
    "relative -ml-5 z-10 scale-[0.88] rotate-[11deg] opacity-90 drop-shadow-sm",
    "relative -ml-5 z-0 scale-[0.84] rotate-[15deg] opacity-85 drop-shadow-sm",
];

export default function FileArtifactIcon({ filename, format, className = 'h-14 w-14' }) {
    return <img src={icons[fileIconType(filename, format)]} alt="" aria-hidden="true" className={`shrink-0 object-contain ${className}`} />;
}

export function FileArtifactIconStack({
    files = [],
    activePath,
    format,
    className = "h-10 w-10",
    maxVisible = 4,
}) {
    const ordered = [];
    if (activePath) {
        const primary = files.find((file) => file?.path === activePath);
        if (primary) ordered.push(primary);
    }
    for (const file of files) {
        if (file && !ordered.includes(file)) ordered.push(file);
    }
    const singleFileFormat = files.length === 1 ? format : undefined;
    const distinctTypes = [];
    for (const file of ordered) {
        const type = fileIconType(file?.path, file?.format || singleFileFormat);
        if (!distinctTypes.includes(type)) {
            distinctTypes.push(type);
        }
        if (distinctTypes.length >= maxVisible) break;
    }
    if (distinctTypes.length <= 1) {
        const fallback = ordered[0];
        return (
            <FileArtifactIcon
                filename={fallback?.path}
                format={fallback?.format || singleFileFormat}
                className={className}
            />
        );
    }
    return (
        <span
            aria-hidden="true"
            data-testid="file-artifact-icon-stack"
            data-types={distinctTypes.join(",")}
            className="relative inline-flex shrink-0 items-center pr-1"
        >
            {distinctTypes.map((type, index) => (
                <img
                    key={type}
                    src={icons[type]}
                    alt=""
                    aria-hidden="true"
                    className={`shrink-0 object-contain ${className} ${STACK_LAYER_STYLES[index] || STACK_LAYER_STYLES[STACK_LAYER_STYLES.length - 1]}`}
                />
            ))}
        </span>
    );
}
