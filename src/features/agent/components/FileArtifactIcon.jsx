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

export default function FileArtifactIcon({ filename, format, className = 'h-14 w-14' }) {
    return <img src={icons[fileIconType(filename, format)]} alt="" aria-hidden="true" className={`shrink-0 object-contain ${className}`} />;
}
