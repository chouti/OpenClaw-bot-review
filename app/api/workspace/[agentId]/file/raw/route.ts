import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { OPENCLAW_HOME, OPENCLAW_CONFIG_PATH } from "@/lib/openclaw-paths";

function getAgentWorkspace(agentId: string): string | null {
  try {
    const raw = fs.readFileSync(OPENCLAW_CONFIG_PATH, "utf-8");
    const config = JSON.parse(raw);
    const agentList = config.agents?.list || [];
    const agent = agentList.find((a: any) => a.id === agentId);
    if (agent?.workspace) return path.resolve(agent.workspace);
    const defaultWorkspace = config.agents?.defaults?.workspace;
    if (defaultWorkspace) return path.resolve(defaultWorkspace);
    return agentId === "main"
      ? path.join(OPENCLAW_HOME, "workspace")
      : path.join(OPENCLAW_HOME, "agents", agentId, "agent");
  } catch {
    return agentId === "main"
      ? path.join(OPENCLAW_HOME, "workspace")
      : path.join(OPENCLAW_HOME, "agents", agentId, "agent");
  }
}

function isPathSafe(targetPath: string, workspacePath: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedWorkspace = path.resolve(workspacePath);
  return resolvedTarget === resolvedWorkspace || resolvedTarget.startsWith(`${resolvedWorkspace}${path.sep}`);
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".ogg": "video/ogg",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
    ".avi": "video/x-msvideo",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
  };
  return map[ext] || "application/octet-stream";
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { searchParams } = new URL(req.url);
    const relativePath = searchParams.get("path") || "";
    if (!relativePath) return new NextResponse("Missing path", { status: 400 });

    const workspacePath = getAgentWorkspace(agentId);
    if (!workspacePath) return new NextResponse("Workspace not found", { status: 404 });

    const targetPath = path.join(workspacePath, relativePath);
    if (!isPathSafe(targetPath, workspacePath)) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const stat = fs.statSync(targetPath);
    if (!stat.isFile()) return new NextResponse("Not a file", { status: 400 });

    const buffer = fs.readFileSync(targetPath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": getMimeType(targetPath),
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    return new NextResponse(err.message || "Internal error", { status: 500 });
  }
}
