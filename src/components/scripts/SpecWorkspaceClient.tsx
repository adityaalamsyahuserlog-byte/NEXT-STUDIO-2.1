"use client";

import { useState } from "react";
import type { VideoCaptionRow } from "@/caption-hashtag/schemas";
import type { VideoScriptRow } from "@/script-generation/schemas";
import type { DailyLimitStatus } from "@/storage-approval/daily-limit";
import type { RenderJobPublic } from "@/storage-approval/fair-queue";
import type { VideoEditSpecRow } from "@/video-code-render/edit-spec-schema";
import type {
  BuiltInVideoStyle,
  CustomVideoStyleRow,
} from "@/video-style-templates/schemas";
import { CaptionAndQueuePanel } from "./CaptionAndQueuePanel";
import { EditSpecStudio } from "./EditSpecStudio";

interface Props {
  script: VideoScriptRow;
  presets: BuiltInVideoStyle[];
  customStyles: CustomVideoStyleRow[];
  initialSpecs: VideoEditSpecRow[];
  initialCaptions: VideoCaptionRow[];
  initialJobs: RenderJobPublic[];
  initialDailyLimit: DailyLimitStatus;
}

/**
 * Penghubung state klien antara EditSpecStudio dan CaptionAndQueuePanel,
 * supaya tombol "Kirim ke Antrian Render" langsung aktif begitu user
 * selesai generate JSON edit-spec tanpa perlu refresh halaman.
 */
export function SpecWorkspaceClient({
  script,
  presets,
  customStyles,
  initialSpecs,
  initialCaptions,
  initialJobs,
  initialDailyLimit,
}: Props) {
  const [activeEditSpecId, setActiveEditSpecId] = useState<string | null>(
    initialSpecs[0]?.id ?? null,
  );

  return (
    <div className="space-y-6">
      <EditSpecStudio
        script={script}
        presets={presets}
        customStyles={customStyles}
        initialSpecs={initialSpecs}
        onActiveSpecChange={(spec) => setActiveEditSpecId(spec?.id ?? null)}
      />
      <CaptionAndQueuePanel
        scriptId={script.id}
        activeEditSpecId={activeEditSpecId}
        initialCaptions={initialCaptions}
        initialJobs={initialJobs}
        initialDailyLimit={initialDailyLimit}
      />
    </div>
  );
}
