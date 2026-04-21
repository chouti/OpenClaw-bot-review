import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { OPENCLAW_HOME, OPENCLAW_CONFIG_PATH } from "@/lib/openclaw-paths";

export interface FileItem {
  name: string;
  type: "file" | "directory";
  size: number;
  mtime: number;
}

// 读取 openclaw.json 获取 Agent workspace 路径
function getAgentWorkspace(agentId: string): string | null {
  try {
    const raw = fs.readFileSync(OPENCLAW_CONFIG_PATH, "utf-8");
    const config = JSON.parse(raw);

    // 从 agents.list 中查找特定 agent 的 workspace
    const agentList = config.agents?.list || [];
    const agent = agentList.find((a: any) => a.id === agentId);
    if (agent?.workspace) {
      return path.resolve(agent.workspace);
    }

    // 从 agents.defaults.workspace 获取默认 workspace
    const defaultWorkspace = config.agents?.defaults?.workspace;
    if (defaultWorkspace) {
      return path.resolve(defaultWorkspace);
    }

    // 回退到默认路径
    if (agentId === "main") {
      return path.join(OPENCLAW_HOME, "workspace");
    }
    return path.join(OPENCLAW_HOME, "agents", agentId, "agent");
  } catch {
    // 配置读取失败时的回退
    if (agentId === "main") {
      return path.join(OPENCLAW_HOME, "workspace");
    }
    return path.join(OPENCLAW_HOME, "agents", agentId, "agent");
  }
}

// 安全检查：确保目标路径在 workspace 范围内
function isPathSafe(targetPath: string, workspacePath: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedWorkspace = path.resolve(workspacePath);
  // 确保目标路径以 workspace 路径开头（防止目录遍历）
  return resolvedTarget.startsWith(resolvedWorkspace) || resolvedTarget === resolvedWorkspace;
}

// 格式化文件大小
function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { searchParams } = new URL(req.url);
    const relativePath = searchParams.get("path") || "";

    // 获取 Agent workspace 路径
    const workspacePath = getAgentWorkspace(agentId);
    if (!workspacePath) {
      return NextResponse.json(
        { error: "Agent workspace not found" },
        { status: 404 }
      );
    }

    // 检查 workspace 是否存在
    try {
      fs.accessSync(workspacePath, fs.constants.F_OK);
    } catch {
      return NextResponse.json(
        { error: "Agent workspace does not exist" },
        { status: 404 }
      );
    }

    // 构建目标路径
    const targetPath = path.join(workspacePath, relativePath);

    // 安全检查：防止目录遍历
    if (!isPathSafe(targetPath, workspacePath)) {
      return NextResponse.json(
        { error: "Access denied: path traversal detected" },
        { status: 403 }
      );
    }

    // 检查目标路径是否存在
    let stats: fs.Stats;
    try {
      stats = fs.statSync(targetPath);
    } catch {
      return NextResponse.json(
        { error: "Path not found" },
        { status: 404 }
      );
    }

    // 如果目标是文件而非目录，返回错误
    if (!stats.isDirectory()) {
      return NextResponse.json(
        { error: "Not a directory" },
        { status: 400 }
      );
    }

    // 读取目录内容
    const entries = fs.readdirSync(targetPath, { withFileTypes: true });
    const files: FileItem[] = entries.map((entry) => {
      const entryPath = path.join(targetPath, entry.name);
      const entryStats = fs.statSync(entryPath);
      return {
        name: entry.name,
        type: entry.isDirectory() ? "directory" : "file",
        size: entryStats.size,
        mtime: entryStats.mtime.getTime(),
      };
    });

    // 排序：文件夹在前，文件在后，按名称排序
    files.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "directory" ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json({
      agentId,
      workspacePath,
      currentPath: relativePath,
      files,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}
