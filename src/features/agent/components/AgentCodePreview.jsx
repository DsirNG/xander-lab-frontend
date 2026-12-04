import React from "react";
import { HtmlSandboxPreview } from "@features/htmlPreview";
import AbcSheetMusicPreview from "./AbcSheetMusicPreview";

export default function AgentCodePreview(props) {
    const lang = String(props?.language || "").toLowerCase();
    if (lang === "abc") {
        return (
            <AbcSheetMusicPreview
                code={props.code}
                title={props.title}
                fullHeight={props.fullHeight}
            />
        );
    }
    return <HtmlSandboxPreview {...props} />;
}
