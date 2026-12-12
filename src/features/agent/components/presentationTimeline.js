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
    const out=[], deliveries=new Map(), seenProgressIds=new Set();
    let lastProgressText="";
    const flush=show=>{if(show)out.push(...deliveries.values());deliveries.clear();};
    entries.forEach((entry,index)=>{
        if(entry.role==="user" || entry.type==="user"){flush(true);seenProgressIds.clear();lastProgressText="";}
        const {tool,presentation,result}=presentationEntry(entry);
        if(presentationSupportTools.has(tool)) {
            const progressText = tool==="report_presentation_progress" ? String(result?.message || result?.data?.message || "").trim() : "";
            if(progressText && (entry.kind==="tool_result" || entry.type==="trace")) {
                const invocationId = entry.invocationId || objectPayload(entry.content).invocationId || objectPayload(entry.result).invocationId;
                if((invocationId && seenProgressIds.has(invocationId)) || progressText === lastProgressText) return;
                if(invocationId) seenProgressIds.add(invocationId);
                lastProgressText = progressText;
                out.push({...entry,presentationProgress:progressText});
            }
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
    // Deliveries are content of this turn's last assistant reply, not timeline rows.
    const messages = [];
    let answerIndex = -1;
    for (const entry of out) {
        if (entry.role === "user" || entry.type === "user") answerIndex = -1;
        if (entry.presentationDelivery) {
            if (answerIndex < 0) {
                answerIndex = messages.length;
                messages.push({ id: `presentation-reply-${entry.id}`, role: "assistant", kind: "answer", type: "answer", content: "", createdAt: entry.createdAt });
            }
            const answer = messages[answerIndex];
            messages[answerIndex] = { ...answer, presentationDeliveries: [...(answer.presentationDeliveries || []), entry] };
        } else {
            messages.push(entry);
            if (entry.kind === "answer" || entry.kind === "message" || entry.type === "answer" || entry.type === "answer_delta" || (entry.role === "assistant" && !entry.kind && !entry.type)) answerIndex = messages.length - 1;
        }
    }
    return messages;
}
