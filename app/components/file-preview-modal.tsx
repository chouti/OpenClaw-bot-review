"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useI18n } from "@/lib/i18n";
import { FileItem } from "./workspace-file-list";

interface FilePreviewModalProps {
  file: FileItem;
  agentId: string;
  currentPath: string;
  onClose: () => void;
}

interface FileContent {
  name: string;
  type: "text" | "image" | "video" | "binary";
  mimeType: string;
  content: string | null;
  size: number;
  mtime: number;
  path?: string;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function formatTime(ts: number): string {
  if (!ts) return "-";
  return new Date(ts).toLocaleString("zh-CN");
}

function getFileExtension(name: string): string {
  return name.split(".").pop()?.toLowerCase() || "";
}

function highlightCode(content: string, ext: string): string {
  let html = content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");

  if (["ts", "tsx", "js", "jsx"].includes(ext)) {
    const keywords = [
      "const", "let", "var", "function", "return", "if", "else", "for",
      "while", "switch", "case", "break", "continue", "class", "extends",
      "import", "export", "from", "default", "async", "await", "try",
      "catch", "finally", "throw", "new", "this", "typeof", "instanceof",
    ];
    html = html.replace(
      new RegExp(`\\b(${keywords.join("|")})\\b`, "g"),
      '<span style="color: #c586c0">$1</span>'
    );
    html = html.replace(
      /(['"`])((?:\\.|[^\\])*?)\1/g,
      '<span style="color: #ce9178">$1$2$1</span>'
    );
    html = html.replace(
      /(\/\/.*$|\/\*[\s\S]*?\*\/)/gm,
      '<span style="color: #6a9955">$1</span>'
    );
  } else if (["json", "jsonl"].includes(ext)) {
    html = html.replace(
      /"([^"]+)":/g,
      '<span style="color: #9cdcfe">"$1"</span>:'
    );
    html = html.replace(
      /: ("[^"]*"|true|false|null|\d+)/g,
      ': <span style="color: #ce9178">$1</span>'
    );
  } else if (["md"].includes(ext)) {
    html = html.replace(
      /^(#{1,6})\s(.+)$/gm,
      '<span style="color: #569cd6">$1</span> <span style="color: #dcdcaa">$2</span>'
    );
    html = html.replace(/\*\*(.+?)\*\*/g, '<span style="font-weight: bold">$1</span>');
    html = html.replace(
      /`(.+?)`/g,
      '<span style="background: #3c3c3c; padding: 2px 4px; border-radius: 3px">$1</span>'
    );
  }

  return html;
}

export function FilePreviewModal({
  file,
  agentId,
  currentPath,
  onClose,
}: FilePreviewModalProps) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<FileContent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const filePath = currentPath ? `${currentPath}/${file.name}` : file.name;

  useEffect(() => {
    const loadFile = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/workspace/${agentId}/file?path=${encodeURIComponent(filePath)}`
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || t("preview.error"));
        }
        setFileContent(data);
        setEditContent(data.content || "");
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    void loadFile();
  }, [agentId, filePath, t]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === modalRef.current) onClose();
    },
    [onClose]
  );

  const handleSave = async () => {
    if (!fileContent || fileContent.type !== "text") return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      const response = await fetch(
        `/api/workspace/${agentId}/file?path=${encodeURIComponent(filePath)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: editContent }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t("preview.saveError"));
      setFileContent({ ...fileContent, content: editContent });
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err: any) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditContent(fileContent?.content || "");
    setSaveError(null);
  };

  const handleStartEdit = () => {
    setIsEditing(true);
    setEditContent(fileContent?.content || "");
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const ext = getFileExtension(file.name);

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xl">
              {fileContent?.type === "image" ? "🖼️" : fileContent?.type === "video" ? "🎬" : "📄"}
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold text-[var(--text)] truncate" title={file.name}>
                {file.name}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {formatBytes(file.size)} · {formatTime(file.mtime)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {fileContent?.type === "text" && !isEditing && (
              <button
                onClick={handleStartEdit}
                className="px-3 py-1.5 text-sm rounded-lg bg-[var(--accent)]/20 text-[var(--accent)] hover:bg-[var(--accent)]/30 transition"
              >
                ✏️ {t("preview.edit")}
              </button>
            )}
            {isEditing && (
              <>
                <button
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="px-3 py-1.5 text-sm rounded-lg bg-[var(--accent)] text-[var(--bg)] disabled:opacity-50"
                >
                  {saving ? t("preview.saving") : t("preview.save")}
                </button>
                <button
                  onClick={handleCancelEdit}
                  disabled={saving}
                  className="px-3 py-1.5 text-sm rounded-lg border border-[var(--border)] hover:border-[var(--accent)] transition"
                >
                  {t("preview.cancel")}
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-sm rounded-lg border border-[var(--border)] hover:border-[var(--accent)] transition"
            >
              ✕ {t("preview.close")}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto min-h-[320px] bg-[var(--bg)]">
          {loading && (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)]">
              {t("preview.loading")}
            </div>
          )}

          {!loading && error && (
            <div className="flex items-center justify-center h-full text-red-400 p-6 text-center">
              {t("preview.error")}: {error}
            </div>
          )}

          {!loading && !error && fileContent?.type === "binary" && (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)] p-6 text-center">
              {t("preview.unsupported")}
            </div>
          )}

          {!loading && !error && fileContent?.type === "image" && fileContent.content && (
            <div className="p-4 flex items-center justify-center min-h-full">
              <img
                src={`data:${fileContent.mimeType};base64,${fileContent.content}`}
                alt={file.name}
                className="max-w-full max-h-[70vh] object-contain rounded"
              />
            </div>
          )}

          {!loading && !error && fileContent?.type === "video" && (
            <div className="p-4 flex items-center justify-center min-h-full">
              <video
                controls
                className="max-w-full max-h-[70vh] rounded bg-black"
                src={`/api/workspace/${agentId}/file/raw?path=${encodeURIComponent(filePath)}`}
              >
                {t("preview.unsupported")}
              </video>
            </div>
          )}

          {!loading && !error && fileContent?.type === "text" && !isEditing && (
            <div className="p-4">
              <pre
                className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--text)] font-mono overflow-auto"
                dangerouslySetInnerHTML={{ __html: highlightCode(fileContent.content || "", ext) }}
              />
            </div>
          )}

          {!loading && !error && fileContent?.type === "text" && isEditing && (
            <div className="p-4 h-full flex flex-col gap-3">
              <textarea
                ref={textareaRef}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full min-h-[55vh] resize-y rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 text-sm font-mono text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                spellCheck={false}
              />
              {saveError && <p className="text-sm text-red-400">{t("preview.saveError")}: {saveError}</p>}
              {saveSuccess && <p className="text-sm text-green-400">{t("preview.saveSuccess")}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
