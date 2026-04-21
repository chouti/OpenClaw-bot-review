import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { OPENCLAW_HOME, OPENCLAW_CONFIG_PATH } from "@/lib/openclaw-paths";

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
  return resolvedTarget.startsWith(resolvedWorkspace);
}

// 检测是否为文本文件
function isTextFile(filePath: string): boolean {
  const textExtensions = [
    ".txt", ".md", ".json", ".jsonl", ".ts", ".tsx", ".js", ".jsx",
    ".css", ".scss", ".less", ".html", ".htm", ".yaml", ".yml",
    ".sh", ".bash", ".zsh", ".py", ".rb", ".go", ".rs", ".java",
    ".cpp", ".c", ".h", ".swift", ".kt", ".php", ".pl", ".lua",
    ".vim", ".conf", ".config", ".ini", ".toml", ".env", ".gitignore",
    ".dockerignore", ".editorconfig", ".prettierrc", ".eslintrc",
    ".babelrc", ".npmrc", ".nvmrc", ".node-version", ".python-version",
    "Dockerfile", "Makefile", "makefile", "README", "LICENSE", "CHANGELOG",
    ".log", ".csv", ".tsv", ".sql", ".graphql", ".prisma", ".proto",
  ];
  const ext = path.extname(filePath).toLowerCase();
  const basename = path.basename(filePath);
  return textExtensions.includes(ext) || textExtensions.includes(basename);
}

// 检测是否为图片文件
function isImageFile(filePath: string): boolean {
  const imageExtensions = [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bmp", ".ico"];
  return imageExtensions.includes(path.extname(filePath).toLowerCase());
}

// 检测是否为视频文件
function isVideoFile(filePath: string): boolean {
  const videoExtensions = [".mp4", ".webm", ".ogg", ".mov", ".mkv", ".avi"];
  return videoExtensions.includes(path.extname(filePath).toLowerCase());
}

// GET: 读取文件内容
export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { searchParams } = new URL(req.url);
    const relativePath = searchParams.get("path") || "";

    if (!relativePath) {
      return NextResponse.json(
        { error: "Path parameter is required" },
        { status: 400 }
      );
    }

    // 获取 Agent workspace 路径
    const workspacePath = getAgentWorkspace(agentId);
    if (!workspacePath) {
      return NextResponse.json(
        { error: "Agent workspace not found" },
        { status: 404 }
      );
    }

    // 构建目标路径
    const targetPath = path.join(workspacePath, relativePath);

    // 安全检查
    if (!isPathSafe(targetPath, workspacePath)) {
      return NextResponse.json(
        { error: "Access denied: path traversal detected" },
        { status: 403 }
      );
    }

    // 检查文件是否存在
    let stats: fs.Stats;
    try {
      stats = fs.statSync(targetPath);
    } catch {
      return NextResponse.json(
        { error: "File not found" },
        { status: 404 }
      );
    }

    // 必须是文件
    if (!stats.isFile()) {
      return NextResponse.json(
        { error: "Not a file" },
        { status: 400 }
      );
    }

    const fileName = path.basename(targetPath);

    // 图片文件：返回 base64
    if (isImageFile(targetPath)) {
      const content = fs.readFileSync(targetPath);
      const base64 = content.toString("base64");
      const mimeType = path.extname(targetPath).toLowerCase() === ".svg"
        ? "image/svg+xml"
        : `image/${path.extname(targetPath).slice(1).toLowerCase()}`;
      return NextResponse.json({
        name: fileName,
        type: "image",
        mimeType,
        content: base64,
        size: stats.size,
        mtime: stats.mtime.getTime(),
      });
    }

    // 视频文件：返回文件信息，前端使用流式播放
    if (isVideoFile(targetPath)) {
      return NextResponse.json({
        name: fileName,
        type: "video",
        mimeType: `video/${path.extname(targetPath).slice(1).toLowerCase()}`,
        path: relativePath,
        size: stats.size,
        mtime: stats.mtime.getTime(),
      });
    }

    // 文本文件：返回内容
    if (isTextFile(targetPath)) {
      const content = fs.readFileSync(targetPath, "utf-8");
      return NextResponse.json({
        name: fileName,
        type: "text",
        mimeType: "text/plain",
        content,
        size: stats.size,
        mtime: stats.mtime.getTime(),
      });
    }

    // 其他文件：返回不支持预览
    return NextResponse.json({
      name: fileName,
      type: "binary",
      mimeType: "application/octet-stream",
      content: null,
      size: stats.size,
      mtime: stats.mtime.getTime(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}

// POST: 保存文件内容
export async function POST(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { searchParams } = new URL(req.url);
    const relativePath = searchParams.get("path") || "";

    if (!relativePath) {
      return NextResponse.json(
        { error: "Path parameter is required" },
        { status: 400 }
      );
    }

    // 获取 Agent workspace 路径
    const workspacePath = getAgentWorkspace(agentId);
    if (!workspacePath) {
      return NextResponse.json(
        { error: "Agent workspace not found" },
        { status: 404 }
      );
    }

    // 构建目标路径
    const targetPath = path.join(workspacePath, relativePath);

    // 安全检查
    if (!isPathSafe(targetPath, workspacePath)) {
      return NextResponse.json(
        { error: "Access denied: path traversal detected" },
        { status: 403 }
      );
    }

    // 检查是否为文本文件
    if (!isTextFile(targetPath)) {
      return NextResponse.json(
        { error: "Can only edit text files" },
        { status: 400 }
      );
    }

    // 读取请求体
    const body = await req.json();
    const { content } = body;

    if (typeof content !== "string") {
      return NextResponse.json(
        { error: "Content must be a string" },
        { status: 400 }
      );
    }

    // 保存文件
    fs.writeFileSync(targetPath, content, "utf-8");

    return NextResponse.json({
      success: true,
      message: "File saved successfully",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}
