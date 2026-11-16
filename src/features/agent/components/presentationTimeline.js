import { objectPayload } from "./resultCardModel";
import { presentationResult, presentationTools } from "./presentation";

export const presentationSupportTools = new Set(["prepare_presentation_image","search_presentation_images","import_presentation_image","report_presentation_progress"]);
export function presentationEntry(entry) {
    const payload=objectPayload(entry.content);
    const tool=entry.tool || entry.toolName || payload.tool;
    const raw=entry.result || payload.result || payload;
    const result=objectPayload(raw).result || raw;
    return {tool,result,presentation:presentationResult(result)};
}

/** Result cards belong after the turn's narrative; active runs expose progress only. */
export function arrangePresentationTimeline(entries, active = false) {
    const out=[], deliveries=new Map();
    const flush=show=>{if(show)out.push(...deliveries.values());deliveries.clear();};
    entries.forEach((entry,index)=>{
        if(entry.role==="user" || entry.type==="user")flush(true);
        const {tool,presentation,result}=presentationEntry(entry);
        if(presentationSupportTools.has(tool)) {
            if(tool==="report_presentation_progress" && (result?.message || result?.data?.message) && (entry.kind==="tool_result" || entry.type==="trace"))out.push({...entry,presentationProgress:result.message || result.data.message});
            else if(entry.status==="running")out.push(entry);
            return;
        }
        if(presentationTools.has(tool) && presentation) {
            // A replacement deck with the same title supersedes the draft from this turn.
            // Distinct deliverables keep their own cards; resource IDs remain on each entry.
            const key = presentation.deck?.title?.trim() || presentation.id;
            deliveries.set(key,{...entry,presentationDelivery:true});
            return;
        }
        out.push(entry);
        if(index===entries.length-1)flush(!active);
    });
    flush(!active);
    // A later turn may revise the same resource. Keep its final delivery at the
    // latest answer, rather than letting the older card suppress the new one.
    const latest = new Map();
    out.forEach(entry=>{if(entry.presentationDelivery)latest.set(presentationEntry(entry).presentation.id,entry);});
    return out.filter(entry=>!entry.presentationDelivery || latest.get(presentationEntry(entry).presentation.id)===entry);
}
