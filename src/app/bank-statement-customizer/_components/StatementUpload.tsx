"use client";

import { useRef, useState } from "react";

/** Props for `StatementUpload`. */
type StatementUploadProps = {
  /** Called with the chosen or dropped files. */
  onFiles: (files: File[]) => void;
};

/** Upload area: an "Upload CSV" button that also accepts a dropped file. */
export function StatementUpload({ onFiles }: StatementUploadProps) {
  /** Hidden file input opened by the button. */
  const inputRef = useRef<HTMLInputElement>(null);
  /** True while something is dragged over the area. */
  const [isDragging, setIsDragging] = useState(false);

  /** Passes on the chosen file, then resets the input so the same file can be chosen again. */
  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    onFiles([...(event.target.files ?? [])]);
    event.target.value = "";
  }

  /** Marks the area as a drop target. */
  function handleDragOver(event: React.DragEvent) {
    event.preventDefault();
    setIsDragging(true);
  }

  /** Ends the highlight, unless the pointer only moved onto a child element. */
  function handleDragLeave(event: React.DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
  }

  /** Passes on the dropped files. */
  function handleDrop(event: React.DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    onFiles([...event.dataTransfer.files]);
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center transition-colors ${
        isDragging ? "border-foreground/40 bg-card" : "border-card-border"
      }`}
    >
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors hover:border-foreground/30"
      >
        Upload CSV
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,text/comma-separated-values"
        onChange={handleChange}
        aria-label="Capitec CSV statement"
        className="hidden"
      />
      <p className="text-sm text-foreground/70">
        Or drop the file here. It stays in your browser and is gone when you leave this page.
      </p>
    </div>
  );
}
