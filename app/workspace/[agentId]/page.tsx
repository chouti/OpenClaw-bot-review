"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { WorkspaceFileList, FileItem } from "@/app/components/workspace-file-list";
import { FilePreviewModal } from "@/app/components/file-preview-modal";
import { useI18n } from "@/lib/i18n";

interface AgentInfo {
  id: string;
  name: string;
  emoji: string;
}

interface WorkspaceData {
  agentId: string;
  workspacePath: string;
  currentPath: string;
  files: FileItem[];
}

function Breadcrumb({
  currentPath,
  onNavigate,
  agentName,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  agentName: string;
}) {
  const { t } = useI18n();
  const parts = currentPath ? currentPath.split("/").filter(Boolean) : [];

  return (
    <nav className="flex items-center gap-1 text-sm text-[var(--text-muted)] mb-4 flex-wrap">
      <button
        onClick={() => onNavigate("")}
        className="hover:text-[var(--accent)] transition-colors"
      >
        {agentName || t("workspace.breadcrumb.root")}
      </button>
      {parts.map((part, index) => {
        const pathUpToHere = parts.slice(0, index + 1).join("/");
        const isLast = index === parts.length - 1;
        return (
          <span key={index} className="flex items-center gap-1">
            <span className="text-[var(--border)]">/</span>
            {isLast ? (
              <span className="text-[var(--text)] font-medium">{part}</span>
            ) : (
              <button
                onClick={() => onNavigate(pathUpToHere)}
                className="hover:text-[var(--accent)] transition-colors"
              >
                {part}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

function WorkspacePageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useI18n();
  const agentId = params.agentId as string;
  const currentPath = searchParams.get("path") || "";

  const [data, setData] = useState<WorkspaceData | null>(null);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);

  // 获取 Agent 信息
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((config) => {
        const found = config.agents?.find((a: any) => a.id === agentId);
        if (found) {
          setAgent(found);
        } else {
          setAgent({ id: agentId, name: agentId, emoji: "🤖" });
        }
      })
      .catch(() => {
        setAgent({ id: agentId, name: agentId, emoji: "🤖" });
      });
  }, [agentId]);

  // 获取文件列表
  useEffect(() => {
    setLoading(true);
    setError(null);

    const url = `/api/workspace/${agentId}${currentPath ? `?path=${encodeURIComponent(currentPath)}` : ""}`;
    
    fetch(url)
      .then((r) => r.json())
      .then((result) => {
        if (result.error) {
          setError(result.error);
        } else {
          setData(result);
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [agentId, currentPath]);

  const handleNavigate = (path: string) => {
    const url = `/workspace/${agentId}${path ? `?path=${encodeURIComponent(path)}` : ""}`;
    router.push(url);
  };

  const handleGoBack = () => {
    if (!currentPath) return;
    const parts = currentPath.split("/").filter(Boolean);
    parts.pop();
    const parentPath = parts.join("/");
    handleNavigate(parentPath);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[var(--text-muted)]">{t("common.loading")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <p className="text-red-400 mb-4">{t("common.loadError")}: {error}</p>
        <Link
          href="/"
          className="text-[var(--accent)] hover:underline"
        >
          {t("common.backHome")}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* 标题栏 */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
            >
              ←
            </Link>
            <h1 className="text-2xl font-bold text-[var(--text)]">
              {agent?.emoji} {agent?.name}
            </h1>
            <span className="text-[var(--text-muted)]">/</span>
            <span className="text-lg text-[var(--text)]">
              {t("workspace.titleSuffix")}
            </span>
          </div>
        </div>

        {/* 面包屑导航 */}
        <Breadcrumb
          currentPath={currentPath}
          onNavigate={handleNavigate}
          agentName={agent?.name || agentId}
        />

        {/* 返回上级按钮 */}
        {currentPath && (
          <button
            onClick={handleGoBack}
            className="mb-4 flex items-center gap-1 text-sm text-[var(--accent)] hover:underline"
          >
            ← {t("workspace.back")}
          </button>
        )}

        {/* 文件列表 */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg overflow-hidden">
          <WorkspaceFileList
            files={data?.files || []}
            currentPath={currentPath}
            onNavigate={handleNavigate}
            onFileClick={(file) => setPreviewFile(file)}
          />
        </div>

        {previewFile && (
          <FilePreviewModal
            file={previewFile}
            agentId={agentId}
            currentPath={currentPath}
            onClose={() => setPreviewFile(null)}
          />
        )}

        {/* 底部信息 */}
        {data?.workspacePath && (
          <div className="mt-4 text-xs text-[var(--text-muted)]">
            <span className="font-medium">{t("workspace.pathLabel")}:</span>{" "}
            <code className="bg-[var(--card)] px-2 py-1 rounded">
              {data.workspacePath}
              {currentPath ? `/${currentPath}` : ""}
            </code>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <p className="text-[var(--text-muted)]">Loading...</p>
        </div>
      }
    >
      <WorkspacePageContent />
    </Suspense>
  );
}
