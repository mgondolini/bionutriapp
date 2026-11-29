"use client";

import { Download } from "lucide-react";

import { useOpenFile } from "@/components/shared/open-file-button";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/it";

/**
 * Pulsante quadrato con la sola icona per scaricare la dieta in evidenza
 * (home, C5): stessa azione di "Scarica" (`useOpenFile` in modalità download).
 */
export function DietDownloadButton({ fileId }: { fileId: string }) {
  const download = useOpenFile(fileId, "download");
  return (
    <Button
      type="button"
      variant="mint-outline"
      size="icon"
      onClick={download.open}
      disabled={download.isPending}
      aria-label={copy.client.home.diet.downloadAria}
      className="size-12 shrink-0 rounded-xl"
    >
      <Download aria-hidden="true" />
    </Button>
  );
}
