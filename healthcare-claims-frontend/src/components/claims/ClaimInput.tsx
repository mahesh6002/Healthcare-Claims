import * as React from "react";
import { useState, useEffect } from "react";
import { Copy, Check, RefreshCw, FileText, Upload } from "lucide-react";
import { motion } from "framer-motion";
import Button from "../ui/Button";
import FileDropzone from "./FileDropzone";
import { cn } from "../../utils/cn";
import { useClaimStore } from "../../store/claimStore";

export interface ClaimInputProps {
  onSubmit: (claimId: string, claimText: string) => void;
  onFileSubmit: (claimId: string, file: File) => void;
  isLoading: boolean;
  isOffline?: boolean;
}

export default function ClaimInput({
  onSubmit,
  onFileSubmit,
  isLoading,
  isOffline = false,
}: ClaimInputProps) {
  const autoGenerateClaimId = useClaimStore((state) => state.autoGenerateClaimId);
  const [activeTab, setActiveTab] = useState<"text" | "file">("text");
  const [claimId, setClaimId] = useState<string>("");
  const [claimText, setClaimText] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Generate UUIDv4 helper
  const generateUUID = () => {
    if (crypto.randomUUID) {
      return crypto.randomUUID();
    }
    // Fallback v4 generator
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

  // Generate Claim ID on mount or setting change
  useEffect(() => {
    if (autoGenerateClaimId) {
      setClaimId(generateUUID());
    } else {
      setClaimId("");
    }
  }, [autoGenerateClaimId]);

  const handleCopyClaimId = async () => {
    if (!claimId) return;
    try {
      await navigator.clipboard.writeText(claimId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy Claim ID", err);
    }
  };

  const handleRegenerateId = () => {
    setClaimId(generateUUID());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === "text") {
      if (claimText.trim().length >= 5) {
        onSubmit(claimId, claimText);
      }
    } else {
      if (selectedFile) {
        onFileSubmit(claimId, selectedFile);
      }
    }
  };

  const isSubmitDisabled =
    isLoading ||
    isOffline ||
    (activeTab === "text" && claimText.trim().length < 5) ||
    (activeTab === "file" && !selectedFile);

  const sampleClaim = () => {
    setClaimText(
      "Patient is a 64-year-old female presenting with chest pain radiating to the left arm, dyspnea, and diaphoresis starting 2 hours ago. ECG shows ST-segment elevation in leads V1-V4. Troponin levels are elevated at 1.45 ng/mL. History is significant for hypertension and hyperlipidemia. Assessment: Acute anteroseptal myocardial infarction (STEMI)."
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-bg-secondary border border-border-default rounded-xl p-6 shadow-xl space-y-6 flex flex-col h-full"
    >
      {/* Header Info */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
            Claim Identifier (UUID)
          </label>
          <div className="flex gap-2">
            <div className="flex-1 bg-bg-primary border border-border-subtle focus-within:border-accent-primary rounded-lg px-3 py-2 flex items-center justify-between font-mono text-xs text-accent-primary focus-within:ring-2 focus-within:ring-accent-primary focus-within:ring-offset-2 focus-within:ring-offset-bg-primary transition-all duration-150">
              <input
                type="text"
                value={claimId}
                onChange={(e) => setClaimId(e.target.value)}
                placeholder="Enter or generate Claim ID"
                disabled={isLoading || isOffline}
                className="bg-transparent border-none outline-none w-full text-accent-primary font-mono text-xs placeholder:text-text-tertiary select-all"
              />
              <div className="flex items-center gap-1.5 ml-2">
                <button
                  type="button"
                  onClick={handleCopyClaimId}
                  className="p-1 text-text-secondary hover:text-text-primary rounded transition-colors focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-1 focus-visible:ring-offset-bg-primary outline-none"
                  title="Copy Claim ID"
                  aria-label="Copy Claim ID"
                  disabled={isOffline}
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-success" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleRegenerateId}
                  className="p-1 text-text-secondary hover:text-text-primary rounded transition-colors focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-1 focus-visible:ring-offset-bg-primary outline-none"
                  title="Regenerate Claim ID"
                  aria-label="Regenerate Claim ID"
                  disabled={isLoading || isOffline}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sliding Tabs */}
      <div className="relative flex p-1 bg-bg-primary rounded-lg border border-border-subtle shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("text")}
          disabled={isLoading || isOffline}
          className={cn(
            "relative z-10 flex-1 flex items-center justify-center gap-2 py-2 text-xs font-sans font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary outline-none rounded-md disabled:opacity-50 disabled:cursor-not-allowed",
            activeTab === "text" ? "text-bg-primary" : "text-text-secondary hover:text-text-primary"
          )}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Clinical Narrative</span>
          {activeTab === "text" && (
            <motion.div
              layoutId="activeInputTab"
              className="absolute inset-0 bg-accent-primary rounded-md -z-10"
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
            />
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("file")}
          disabled={isLoading || isOffline}
          className={cn(
            "relative z-10 flex-1 flex items-center justify-center gap-2 py-2 text-xs font-sans font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary outline-none rounded-md disabled:opacity-50 disabled:cursor-not-allowed",
            activeTab === "file" ? "text-bg-primary" : "text-text-secondary hover:text-text-primary"
          )}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Document Ingestion</span>
          {activeTab === "file" && (
            <motion.div
              layoutId="activeInputTab"
              className="absolute inset-0 bg-accent-primary rounded-md -z-10"
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
            />
          )}
        </button>
      </div>

      {/* Interactive Form Fields */}
      <div className="flex-1 flex flex-col min-h-0">
        {activeTab === "text" ? (
          <div className="flex-1 flex flex-col space-y-2 min-h-0">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
                Clinical Narrative
              </label>
              <button
                type="button"
                onClick={sampleClaim}
                className="text-[10px] font-mono text-accent-primary hover:text-accent-hover font-semibold transition-colors uppercase tracking-wider focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-1 focus-visible:ring-offset-bg-primary outline-none rounded disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isLoading || isOffline}
              >
                Insert Sample Notes
              </button>
            </div>
            <div className="relative flex-1 flex flex-col min-h-0">
              <textarea
                value={claimText}
                onChange={(e) => setClaimText(e.target.value.slice(0, 5000))}
                placeholder="Type or paste medical record narrative here... e.g. Patient presents with dyspnea, fever, cough. Diagnosis CAP..."
                disabled={isLoading || isOffline}
                className="flex-1 w-full min-h-[280px] bg-bg-primary border border-border-subtle rounded-lg p-4 font-sans text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary outline-none resize-y transition-all"
              />
              <span className="absolute bottom-3 right-3 text-[10px] font-mono text-text-tertiary">
                {claimText.length} / 5000
              </span>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col space-y-2">
            <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
              Upload Claim Document
            </label>
            <FileDropzone
              selectedFile={selectedFile}
              onFileSelect={setSelectedFile}
              disabled={isLoading}
            />
          </div>
        )}
      </div>

      {/* Submission Actions */}
      <div className="pt-2 shrink-0">
        <Button
          type="submit"
          variant="primary"
          className="w-full py-3 text-sm font-semibold tracking-wide"
          disabled={isSubmitDisabled}
          isLoading={isLoading}
        >
          {isLoading ? "Analyzing notes..." : "Process Claim →"}
        </Button>
      </div>
    </form>
  );
}
