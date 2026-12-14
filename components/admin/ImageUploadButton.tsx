"use client";

import { useRef, useState } from "react";
import { UploadCloudIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { ACCEPT_ATTR, useImageUpload } from "@/hooks/useImageUpload";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import type { UploadKind } from "@/redux/api/adminApi";

/**
 * Uploads one or more images to Cloudinary (signed, direct from the browser)
 * and reports each resulting URL. Also accepts files dropped onto the button.
 */
export function ImageUploadButton({
  kind,
  multiple = true,
  disabled,
  onUploaded,
  label = "Upload images",
  size = "lg",
}: {
  kind: UploadKind;
  multiple?: boolean;
  disabled?: boolean;
  onUploaded: (url: string, file: File) => void;
  label?: string;
  size?: "sm" | "lg";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, isUploading } = useImageUpload(kind);
  const dispatch = useAppDispatch();
  const [dragging, setDragging] = useState(false);

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files);
    // Sequential keeps the order the admin picked (first file = main image).
    for (const file of list) {
      try {
        onUploaded(await upload(file), file);
      } catch (err) {
        dispatch(
          toastAdded({
            kind: "error",
            title: `Couldn't upload ${file.name}`,
            description: err instanceof Error ? err.message : undefined,
          }),
        );
      }
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files);
          e.target.value = ""; // allow re-selecting the same file
        }}
      />
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={disabled || isUploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) void handleFiles(multiple ? e.dataTransfer.files : [e.dataTransfer.files[0]!]);
        }}
        className={dragging ? "border-primary bg-primary/10" : undefined}
      >
        {isUploading ? <Spinner label="Uploading" /> : <UploadCloudIcon aria-hidden />}
        {isUploading ? "Uploading…" : label}
      </Button>
    </>
  );
}
