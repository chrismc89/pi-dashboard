"use client";

import { useState, useCallback, useRef } from "react";
import { API_BASE } from "@/lib/api";

interface UploadResult {
  status: string;
  file_type: "stories_csv" | "features_xlsx";
  filename: string;
  rows_read: number;
  inserted: Record<string, number>;
  warnings: string[];
}

type UploadState = "idle" | "uploading" | "success" | "error";

function fileTypeLabel(ft: string) {
  if (ft === "stories_csv") return "Stories CSV";
  if (ft === "features_xlsx") return "Features XLSX";
  return ft;
}

export default function AdminPage() {
  const [dragOver, setDragOver] = useState(false);
  const [state, setState] = useState<UploadState>("idle");
  const [result, setResult] = useState<UploadResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [uploadKey, setUploadKey] = useState("");
  const [seedState, setSeedState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [seedMsg, setSeedMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const seedDemo = useCallback(async () => {
    if (
      !window.confirm(
        "Load demo data?\n\nThis REPLACES all existing data on the dashboard, including anything you uploaded. It cannot be undone."
      )
    ) {
      return;
    }
    setSeedState("loading");
    setSeedMsg("");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (uploadKey) headers["X-Upload-Key"] = uploadKey;
      const res = await fetch(`${API_BASE}/api/seed-demo`, { method: "POST", headers, credentials: "include" });
      if (!res.headers.get("content-type")?.includes("application/json")) {
        const text = await res.text();
        throw new Error(`Backend unreachable — got: ${text.slice(0, 120)}`);
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail ?? `HTTP ${res.status}`);
      setSeedState("done");
      setSeedMsg(json.message || "Demo data loaded!");
    } catch (err: unknown) {
      setSeedState("error");
      setSeedMsg(err instanceof Error ? err.message : String(err));
    }
  }, [uploadKey]);

  const upload = useCallback(async (file: File) => {
    setState("uploading");
    setResult(null);
    setErrorMsg("");
    const form = new FormData();
    form.append("file", file);
    try {
      const headers: Record<string, string> = {};
      if (uploadKey) headers["X-Upload-Key"] = uploadKey;
      const res = await fetch(`${API_BASE}/api/upload`, { method: "POST", body: form, headers });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail ?? `HTTP ${res.status}`);
      setResult(json as UploadResult);
      setState("success");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setState("error");
    }
  }, [uploadKey]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) upload(file);
  }, [upload]);

  const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) upload(file);
    e.target.value = "";
  }, [upload]);

  return (
    <div style={{ maxWidth: 720, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: "var(--space-8)" }}>
        <p style={{ fontSize: "var(--font-size-label)", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--color-text-secondary)", marginBottom: "var(--space-1)" }}>
          Administration
        </p>
        <h1>Data upload</h1>
        <p style={{ marginTop: "var(--space-2)" }}>
          Upload a Jira export to refresh the dashboard. Stories CSV and Features XLSX are supported.
        </p>
      </div>

      {/* Upload key */}
      <div style={{ marginBottom: "var(--space-5)" }}>
        <label style={{ fontSize: "var(--font-size-label)", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--color-text-secondary)", display: "block", marginBottom: 6 }}>
          Upload API key
        </label>
        <input
          type="password"
          placeholder="Enter upload key…"
          value={uploadKey}
          onChange={(e) => setUploadKey(e.target.value)}
          style={{
            width: "100%",
            minHeight: 44,
            padding: "var(--space-2) var(--space-3)",
            fontFamily: "var(--font-mono)",
            fontSize: "var(--font-size-caption)",
            border: "0.5px solid var(--color-border-default)",
            borderRadius: "var(--radius-md)",
            background: "var(--color-surface-card)",
            color: "var(--color-text-primary)",
          }}
        />
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${dragOver ? "var(--color-interactive-primary)" : "var(--color-border-strong)"}`,
          borderRadius: "var(--radius-lg)",
          padding: "48px var(--space-8)",
          textAlign: "center",
          cursor: "pointer",
          background: dragOver ? "var(--color-fill-info)" : "var(--color-surface-card)",
          transition: "border-color 0.15s, background 0.15s",
          marginBottom: "var(--space-5)",
        }}
      >
        <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" style={{ display: "none" }} onChange={onFileChange} />
        {state === "uploading" ? (
          <p style={{ color: "var(--color-text-secondary)", fontSize: "var(--font-size-body)" }}>Uploading…</p>
        ) : (
          <>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" style={{ margin: "0 auto var(--space-3)", display: "block", color: "var(--color-interactive-secondary)" }}>
              <path d="M12 16V8M12 8L9 11M12 8L15 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M3 15v2a4 4 0 004 4h10a4 4 0 004-4v-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <p style={{ fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 4 }}>Drop CSV or XLSX</p>
            <p style={{ fontSize: "var(--font-size-caption)", color: "var(--color-text-secondary)" }}>.csv · .xlsx · .xls</p>
          </>
        )}
      </div>

      {/* Result */}
      {state === "success" && result && (
        <div style={{ background: "var(--color-surface-card)", border: "0.5px solid var(--color-status-success)", borderRadius: "var(--radius-md)", padding: "var(--space-4) var(--space-5)", marginBottom: "var(--space-5)" }}>
          <p style={{ fontSize: "var(--font-size-caption)", fontWeight: 500, color: "var(--color-status-success)", marginBottom: 4 }}>
            ✓ {fileTypeLabel(result.file_type)} ingested — {result.rows_read} rows
          </p>
          {Object.entries(result.inserted).filter(([, v]) => v > 0).map(([k, v]) => (
            <span key={k} style={{ fontFamily: "var(--font-mono)", fontSize: "var(--font-size-label)", color: "var(--color-text-secondary)", marginRight: 12 }}>
              {k.replace(/_/g, " ")}: +{v}
            </span>
          ))}
        </div>
      )}

      {state === "error" && (
        <div style={{ background: "var(--color-fill-danger)", border: "0.5px solid var(--color-status-danger)", borderRadius: "var(--radius-md)", padding: "var(--space-3) var(--space-4)", marginBottom: "var(--space-5)", fontSize: "var(--font-size-body)", color: "var(--color-status-danger)" }}>
          Upload failed: {errorMsg}
        </div>
      )}

      {/* Demo data */}
      <div style={{ background: "var(--color-surface-card)", border: "0.5px solid var(--color-border-default)", borderRadius: "var(--radius-md)", padding: "var(--space-5)", marginTop: "var(--space-8)" }}>
        <p style={{ fontSize: "var(--font-size-label)", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--color-text-secondary)", marginBottom: "var(--space-3)" }}>Demo data</p>
        <p style={{ fontSize: "var(--font-size-body)", color: "var(--color-text-secondary)", marginBottom: "var(--space-4)" }}>
          Load anonymized demo data (PI 26.2 &amp; 26.3) with 3 teams, 6 features, ~100 stories, and risk findings. Replaces all existing data.
        </p>
        <button
          onClick={seedDemo}
          disabled={seedState === "loading"}
          style={{
            minHeight: 44,
            padding: "var(--space-2) var(--space-4)",
            fontSize: "var(--font-size-body)",
            fontWeight: 500,
            border: "none",
            borderRadius: "var(--radius-md)",
            background: "var(--color-interactive-primary)",
            color: "var(--color-text-inverse)",
            cursor: seedState === "loading" ? "wait" : "pointer",
            opacity: seedState === "loading" ? 0.6 : 1,
          }}
        >
          {seedState === "loading" ? "Seeding…" : "Load demo data"}
        </button>
        {seedState === "done" && <span style={{ marginLeft: 12, fontSize: "var(--font-size-caption)", color: "var(--color-status-success)" }}>✓ {seedMsg}</span>}
        {seedState === "error" && <span style={{ marginLeft: 12, fontSize: "var(--font-size-caption)", color: "var(--color-status-danger)" }}>✗ {seedMsg}</span>}
      </div>
    </div>
  );
}
