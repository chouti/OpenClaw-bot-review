"use client";

import { useI18n } from "@/lib/i18n";

export interface FileItem {
  name: string;
  type: "file" | "directory";
  size: number;
  mtime: number;
}

interface WorkspaceFileListProps {
  files: FileItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
  onFileClick?: (file: FileItem) => void;
}

// 格式化文件大小
function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

// 格式化时间
function formatTime(ts: number): string {
  if (!ts) return "-";
  const date = new Date(ts);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  // 小于1小时显示相对时间
  if (diff < 3600000) {
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "刚刚";
    return `${mins} 分钟前`;
  }
  // 小于24小时显示小时
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} 小时前`;
  }
  // 否则显示日期
  return date.toLocaleDateString("zh-CN");
}

// 获取文件图标
function getFileIcon(type: "file" | "directory", name: string): string {
  if (type === "directory") return "📁";
  
  // 根据扩展名返回不同图标
  const ext = name.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "md":
      return "📝";
    case "json":
    case "jsonl":
      return "📋";
    case "ts":
    case "tsx":
    case "js":
    case "jsx":
      return "📜";
    case "css":
    case "scss":
    case "less":
      return "🎨";
    case "html":
    case "htm":
      return "🌐";
    case "png":
    case "jpg":
    case "jpeg":
    case "gif":
    case "svg":
    case "webp":
      return "🖼️";
    case "pdf":
      return "📄";
    case "zip":
    case "rar":
    case "7z":
    case "tar":
    case "gz":
      return "📦";
    default:
      return "📄";
  }
}

export function WorkspaceFileList({
  files,
  currentPath,
  onNavigate,
  onFileClick,
}: WorkspaceFileListProps) {
  const { t } = useI18n();

  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-[var(--text-muted)]">
        <span className="text-4xl mb-4">📂</span>
        <p>{t("workspace.empty")}</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* 表头 */}
      <div className="grid grid-cols-12 gap-4 px-4 py-2 text-xs font-medium text-[var(--text-muted)] border-b border-[var(--border)]">
        <div className="col-span-6">{t("workspace.file.name")}</div>
        <div className="col-span-3">{t("workspace.file.size")}</div>
        <div className="col-span-3">{t("workspace.file.modified")}</div>
      </div>

      {/* 文件列表 */}
      <div className="divide-y divide-[var(--border)]">
        {files.map((file) => (
          <div
            key={file.name}
            className={`grid grid-cols-12 gap-4 px-4 py-3 text-sm items-center transition-colors ${
              file.type === "directory"
                ? "hover:bg-[var(--accent)]/10 cursor-pointer"
                : onFileClick
                  ? "hover:bg-[var(--card-hover)] cursor-pointer"
                  : "hover:bg-[var(--card-hover)]"
            }`}
            onClick={() => {
              if (file.type === "directory") {
                const newPath = currentPath
                  ? `${currentPath}/${file.name}`
                  : file.name;
                onNavigate(newPath);
              } else if (onFileClick) {
                onFileClick(file);
              }
            }}
          >
            <div className="col-span-6 flex items-center gap-2 min-w-0">
              <span className="text-lg shrink-0">{getFileIcon(file.type, file.name)}</span>
              <span
                className={`truncate ${
                  file.type === "directory"
                    ? "text-[var(--accent)] font-medium"
                    : "text-[var(--text)]"
                }`}
                title={file.name}
              >
                {file.name}
              </span>
              {file.type === "directory" && (
                <span className="text-[var(--text-muted)] text-xs shrink-0">→</span>
              )}
              {file.type === "file" && onFileClick && (
                <span className="text-[var(--text-muted)] text-xs shrink-0">👁</span>
              )}
            </div>
            <div className="col-span-3 text-[var(--text-muted)]">
              {file.type === "directory" ? "—" : formatBytes(file.size)}
            </div>
            <div className="col-span-3 text-[var(--text-muted)] text-xs">
              {formatTime(file.mtime)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
