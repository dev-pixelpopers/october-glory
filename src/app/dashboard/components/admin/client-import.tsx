"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { useImportClients, type ClientImportResult } from "@/lib/api/hooks/admin";
import { buttonGhost, buttonGold } from "../dashboard-shell";
import { Modal } from "./service-manager";

/**
 * Import a customer export (.xlsx/.csv with the previous system's headers) as
 * guest clients. Always previews first (a dry run on the server), then imports.
 */
export default function ClientImportModal({ onClose }: { onClose: () => void }) {
  const importer = useImportClients();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ClientImportResult | null>(null);

  const run = (dryRun: boolean) => {
    if (!file) return;
    importer.mutate({ file, dryRun }, { onSuccess: setResult });
  };

  const pick = (f: File | null) => {
    setFile(f);
    setResult(null);
    importer.reset();
  };

  const done = result !== null && !result.dry_run;
  const willWrite = result ? result.imported + result.updated : 0;

  return (
    <Modal title="Import Customers" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <p className="gotham text-[var(--dash-text-soft)] text-[14px] leading-relaxed">
          Upload the customer export (.xlsx or .csv). Customers are added as guest accounts with no password and
          <strong className="text-[var(--dash-text)]"> no emails are sent</strong>. Existing guests only get empty
          fields filled in; registered accounts are never changed. Rows without an email are skipped and can be
          downloaded below.
        </p>

        {!done && (
          <label className="flex items-center gap-3 border border-dashed border-[var(--dash-border-strong)] hover:border-[#cba660] rounded-[14px] px-4 py-4 cursor-pointer transition-colors">
            <FileSpreadsheet className="w-5 h-5 text-[#cda873] shrink-0" />
            <span className="gotham text-[14px] text-[var(--dash-text-soft)] truncate">
              {file ? file.name : "Choose a .xlsx or .csv file"}
            </span>
            <input
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              className="sr-only"
              data-testid="client-import-file"
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
            />
          </label>
        )}

        {importer.error && <p className="gotham text-red-400 text-[14px]">{importer.error.message}</p>}

        {result && <ImportSummary result={result} fileName={file?.name ?? "customers"} />}

        <div className="flex justify-end gap-3 mt-1">
          {done ? (
            <button type="button" onClick={onClose} className={buttonGold}>Done</button>
          ) : (
            <>
              <button type="button" onClick={onClose} className={buttonGhost}>Cancel</button>
              {result?.dry_run ? (
                <button
                  type="button"
                  disabled={importer.isPending || willWrite === 0}
                  onClick={() => run(false)}
                  className={buttonGold}
                >
                  {importer.isPending
                    ? "Importing…"
                    : willWrite === 0
                      ? "Nothing to import"
                      : `Import ${willWrite} customer${willWrite === 1 ? "" : "s"}`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!file || importer.isPending}
                  onClick={() => run(true)}
                  className={buttonGold}
                >
                  {importer.isPending ? "Reading file…" : "Preview"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function ImportSummary({ result, fileName }: { result: ClientImportResult; fileName: string }) {
  const pending = result.dry_run;
  const stats: { label: string; value: number; tone?: "warn" | "error" }[] = [
    { label: pending ? "New guests to add" : "New guests added", value: result.imported },
    { label: pending ? "Guests to update" : "Guests updated", value: result.updated },
    { label: "Already up to date", value: result.unchanged },
    { label: "Skipped — no email", value: result.skipped_no_email, tone: "warn" },
    { label: "Skipped — registered account", value: result.skipped_existing_account, tone: "warn" },
    { label: "Errors", value: result.errors.length, tone: "error" },
  ];

  return (
    <div className="flex flex-col gap-4" data-testid="client-import-summary">
      <p className="gotham text-[12px] uppercase tracking-widest text-[var(--dash-text-faint)]">
        {pending ? "Preview — nothing saved yet" : "Import complete"} · {result.total_rows} customer row
        {result.total_rows === 1 ? "" : "s"}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="border border-[var(--dash-border)] rounded-[14px] px-4 py-3">
            <p
              className={`gotham font-bold text-[22px] ${
                s.value > 0 && s.tone === "error"
                  ? "text-red-400"
                  : s.value > 0 && s.tone === "warn"
                    ? "text-amber-400"
                    : "text-[var(--dash-text)]"
              }`}
            >
              {s.value}
            </p>
            <p className="gotham text-[12px] text-[var(--dash-text-muted)] leading-snug">{s.label}</p>
          </div>
        ))}
      </div>

      {result.no_email_rows.length > 0 && (
        <button
          type="button"
          onClick={() => downloadNoEmailRows(result, fileName)}
          className="self-start inline-flex items-center gap-2 gotham text-[13px] text-[#cda873] hover:text-[#e4cc9e] px-4 py-2 rounded-full border border-[#cba660]/40 hover:border-[#cba660] transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download {result.no_email_rows.length} row{result.no_email_rows.length === 1 ? "" : "s"} without email (.csv)
        </button>
      )}

      {result.errors.length > 0 && (
        <div className="max-h-[160px] overflow-y-auto border border-red-400/30 rounded-[14px] px-4 py-3">
          {result.errors.map((e) => (
            <p key={`${e.row}-${e.email}`} className="gotham text-[13px] text-[var(--dash-text-soft)] py-0.5">
              <span className="text-red-400">Row {e.row}</span>
              {e.email ? ` · ${e.email}` : ""} — {e.message}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** CSV with the file's original header row; BOM so Excel opens it as UTF-8. */
function downloadNoEmailRows(result: ClientImportResult, fileName: string) {
  const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [result.headers, ...result.no_email_rows.map((r) => r.values)].map((cols) =>
    cols.map((v) => cell(v ?? "")).join(","),
  );
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName.replace(/\.[^.]+$/, "")} - no email.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
