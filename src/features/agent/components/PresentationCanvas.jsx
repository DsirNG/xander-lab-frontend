import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { assetKey } from "./presentationCanvasModel";
import { safePresentationUrl } from "./presentation";
import styles from "./PresentationCanvas.module.css";

/** Element-based slide surface; raster images remain individual replaceable assets. */
export default function PresentationCanvas({ slide, palette, assets = [], editable = false, selected, onSelect, onChange, onCommit }) {
    const { t } = useTranslation();
    const host = useRef(null), drag = useRef(null);
    const [viewport, setViewport] = useState({ scale: 0.5, left: 0, top: 0 });
    const [typing, setTyping] = useState(null);
    const [loadedKey, setLoadedKey] = useState(null);
    const [failedKey, setFailedKey] = useState(null);
    const elements = slide.elements || [];
    const signature = JSON.stringify(elements.map(el => [el.fontFamily,el.bold,el.assetId,el.attachmentId]));
    const resourceKey = signature + JSON.stringify(assets.map(asset=>asset.url));
    const ready = loadedKey === resourceKey;
    const failed = failedKey === resourceKey;
    useEffect(() => {
        const resize = () => {
            const box = host.current?.getBoundingClientRect();
            if (!box?.width || !box?.height) return;
            const scale = Math.min((box.width-32)/1280,(box.height-32)/720);
            setViewport({ scale: Math.max(.05,scale), left: (box.width-1280*scale)/2, top:(box.height-720*scale)/2 });
        };
        resize();
        const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
        if (host.current) observer?.observe(host.current);
        window.addEventListener("resize",resize);
        return () => { observer?.disconnect(); window.removeEventListener("resize",resize); };
    }, []);
    useEffect(() => {
        let alive = true;
        const fonts = [...new Set(elements.filter(el=>el.type==="text").map(el=>`${el.bold ? 700 : 400} 28px "${el.fontFamily || "Noto Sans CJK SC"}"`))];
        const urls = elements.filter(el=>el.type==="image").map(el=>safePresentationUrl(assets.find(asset=>asset.key===assetKey(el))?.url)).filter(Boolean);
        const images = urls.map(url=>new Promise((resolve,reject)=>{
            const image=new Image(); image.onload=()=>{Promise.resolve(image.decode?.()).then(resolve,reject);};image.onerror=reject;image.src=url;
        }));
        Promise.all([...fonts.map(font=>document.fonts?.load(font)),...images]).then(()=>{ if(alive) setLoadedKey(resourceKey); }).catch(()=>{if(alive) setFailedKey(resourceKey);});
        return () => { alive=false; };
    // Fonts and images are rechecked when their identities change, not for every pointer move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resourceKey]);
    const patch = (index, update) => onChange?.({ ...slide, elements: elements.map((el,n)=>n===index ? {...el,...update} : el) });
    const start = (event,index,resize=false) => {
        if (!editable || event.button !== 0 || typing === index) return;
        event.stopPropagation(); event.preventDefault(); onSelect?.(index);
        drag.current={index,resize,x:event.clientX,y:event.clientY,element:elements[index],slide};
        event.currentTarget.setPointerCapture?.(event.pointerId);
    };
    const move = event => {
        const anchor=drag.current; if (!anchor) return;
        const dx=(event.clientX-anchor.x)/viewport.scale,dy=(event.clientY-anchor.y)/viewport.scale,el=anchor.element;
        const update=anchor.resize ? {width:Math.max(1,Math.min(1280-el.x,el.width+dx)),height:Math.max(1,Math.min(720-el.y,el.height+dy))}
            : {x:Math.max(0,Math.min(1280-el.width,el.x+dx)),y:Math.max(0,Math.min(720-el.height,el.y+dy))};
        const next={ ...slide, elements: elements.map((el,n)=>n===anchor.index ? {...el,...update} : el) };
        anchor.latest=next;onChange?.(next);
    };
    const end = () => { if (drag.current) { const next=drag.current.latest || drag.current.slide;drag.current=null; onCommit?.(next); } };
    const background=slide.background || palette?.background || "#0B192B";
    return <div ref={host} className={styles.viewport} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerDown={()=>onSelect?.(null)} aria-label={t("presentation.canvas")}>
        {failed ? <div role="alert">{t("presentation.previewFailed")}</div> : !ready ? <div className="p-4 text-caption text-ink-muted">{t("presentation.previewPending")}</div> : null}
        <div className={styles.canvas} style={{background,transform:`translate(${viewport.left}px,${viewport.top}px) scale(${viewport.scale})`,visibility:ready ? "visible" : "hidden"}}>
            {elements.map((el,index)=>{
                const isText=el.type==="text";
                const typography={fontFamily:el.fontFamily || "Noto Sans CJK SC",fontSize:el.fontSize || 28,fontWeight:el.bold ? 700 : 400,color:el.color || palette?.foreground || "#F5F8FC",textAlign:el.align || "left"};
                const url=el.type==="svg" ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(el.svg)}` : safePresentationUrl(assets.find(asset=>asset.key===assetKey(el))?.url);
                return <div key={index} role={editable ? "button" : undefined} tabIndex={editable ? 0 : undefined} aria-label={editable ? t("presentation.element",{index:index+1}) : undefined} aria-pressed={editable ? selected===index : undefined}
                    className={`${styles.element} ${editable ? styles.editable : ""} ${editable && selected===index ? styles.selected : ""}`}
                    style={{left:el.x,top:el.y,width:el.width,height:el.height,opacity:el.opacity ?? 1,...(isText ? typography : {})}}
                    onFocus={()=>editable && onSelect?.(index)} onPointerDown={event=>start(event,index)}
                    onDoubleClick={event=>{if(editable && isText){event.stopPropagation();onSelect?.(index);setTyping(index);}}}>
                    {isText ? typing===index ? <textarea autoFocus aria-label={t("presentation.textLayer",{index:index+1})} className={styles.textInput} style={typography} value={el.text}
                        onPointerDown={event=>event.stopPropagation()} onChange={event=>patch(index,{text:event.target.value})} onBlur={()=>{setTyping(null);onCommit?.(slide);}} onKeyDown={event=>event.stopPropagation()} />
                        : <div className={styles.text}>{el.text}</div>
                    : el.type==="shape" ? <svg width="100%" height="100%" viewBox={`0 0 ${el.width} ${el.height}`} aria-hidden="true">
                        {el.shape==="ellipse" ? <ellipse cx={el.width/2} cy={el.height/2} rx={Math.max(0,el.width/2-(el.strokeWidth||0)/2)} ry={Math.max(0,el.height/2-(el.strokeWidth||0)/2)} fill={el.fill || "none"} stroke={el.stroke || "none"} strokeWidth={el.strokeWidth ?? 1}/>
                        : el.shape==="line" ? <line x1="0" y1="0" x2={el.width} y2={el.height} stroke={el.stroke || "none"} strokeWidth={el.strokeWidth ?? 1}/>
                        : <rect x="0" y="0" width={el.width} height={el.height} rx={el.radius || 0} fill={el.fill || "none"} stroke={el.stroke || "none"} strokeWidth={el.strokeWidth ?? 1}/>}</svg>
                    : url ? <img draggable={false} src={url} alt={el.alt || ""} style={{width:"100%",height:"100%",objectFit:el.fit || "cover",borderRadius:el.radius || 0}} onError={()=>setFailedKey(resourceKey)}/>
                    : <div role="alert" className="p-3 text-caption text-danger">{t("presentation.assetMissing")}</div>}
                    {editable && selected===index && typing!==index ? <button type="button" className={styles.handle} aria-label={t("presentation.resize")} onPointerDown={event=>start(event,index,true)}/> : null}
                </div>;
            })}
        </div>
    </div>;
}
