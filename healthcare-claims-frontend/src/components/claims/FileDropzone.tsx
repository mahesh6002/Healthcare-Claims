import * as React from "react";
import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, X, AlertCircle } from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "../../utils/cn";

export interface FileDropzoneProps {
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
}

export default function FileDropzone({
  selectedFile,
  onFileSelect,
  disabled = false,
}: FileDropzoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onFileSelect(acceptedFiles[0]);
      }
    },
    [onFileSelect]
  );

  const onDropRejected = useCallback(() => {
    toast.error("Only PDF, DOCX, and TXT files are accepted", {
      id: "dropzone-file-type-error",
      style: {
        background: "var(--danger-subtle)",
        color: "var(--danger)",
        border: "1px solid var(--danger)",
      },
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
        ".docx",
      ],
      "text/plain": [".txt"],
    },
    maxFiles: 1,
    disabled: disabled || !!selectedFile,
  });

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFileSelect(null);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="w-full">
      {!selectedFile ? (
        <div
          {...getRootProps()}
          className={cn(
            "border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-all cursor-pointer select-none min-h-[200px] outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary",
            isDragActive
              ? "border-accent-primary bg-accent-subtle/10 scale-[0.99] shadow-lg animate-pulse"
              : "border-border-strong bg-bg-secondary hover:border-accent-primary hover:bg-bg-tertiary",
            disabled && "opacity-50 cursor-not-allowed pointer-events-none"
          )}
        >
          <input {...getInputProps()} />
          <div className="p-3 bg-bg-tertiary border border-border-subtle rounded-lg text-text-secondary mb-3 group-hover:text-accent-primary transition-colors">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-sans font-medium text-text-primary">
            Drag and drop clinical document, or{" "}
            <span className="text-accent-primary hover:text-accent-hover font-semibold">
              browse
            </span>
          </p>
          <p className="text-xs text-text-secondary mt-2 font-mono uppercase tracking-wider">
            PDF · DOCX · TXT (Max 10MB)
          </p>
        </div>
      ) : (
        <div className="border border-border-strong bg-bg-tertiary rounded-xl p-4 flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-accent-subtle/30 text-accent-primary rounded-lg">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-primary truncate">
                {selectedFile.name}
              </p>
              <p className="text-xs text-text-secondary font-mono mt-0.5">
                {formatFileSize(selectedFile.size)}
              </p>
            </div>
          </div>
          
          <button
            onClick={removeFile}
            disabled={disabled}
            className="p-1.5 text-text-secondary hover:text-danger hover:bg-danger-subtle rounded-md transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-bg-tertiary"
            title="Remove document"
            aria-label="Remove uploaded document"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
