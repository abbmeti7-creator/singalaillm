import { getApiBaseUrl } from "../../lib/api-base-url";
import type { PdfUploadStatus } from "../chat/types/file.types";

interface LibraryFile {
  fileId: string;
  fileName: string;
  status: Extract<PdfUploadStatus, "processing" | "ready" | "failed">;
  sizeBytes: number;
  createdAt: string;
}

interface LibraryPage {
  files: LibraryFile[];
  nextCursor: string | null;
}

export class LibraryApiError extends Error {
  constructor(public readonly status: number) {
    super(`Library request failed (HTTP ${status})`);
    this.name = "LibraryApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLibraryFile(value: unknown): value is LibraryFile {
  return isRecord(value)
    && typeof value.fileId === "string" && value.fileId.length > 0
    && typeof value.fileName === "string"
    && (value.status === "processing" || value.status === "ready" || value.status === "failed")
    && typeof value.sizeBytes === "number" && Number.isSafeInteger(value.sizeBytes) && value.sizeBytes >= 0
    && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt));
}

/** The list endpoint's page envelope and cursor are provisional until S2-BE-07 lands. */
export async function listLibraryFiles({
  cursor,
  signal,
}: { cursor?: string; signal?: AbortSignal } = {}): Promise<LibraryPage> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("Library API base URL is missing");

  const url = new URL(`${baseUrl}/api/v1/files`, window.location.origin);
  if (cursor) url.searchParams.set("cursor", cursor);

  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new LibraryApiError(response.status);

  const body: unknown = await response.json();
  const data = isRecord(body) && "data" in body ? body.data : body;
  if (!isRecord(data) || !Array.isArray(data.files) || !data.files.every(isLibraryFile)
    || (data.nextCursor !== null && (typeof data.nextCursor !== "string" || !data.nextCursor))) {
    throw new Error("Invalid library response");
  }
  return { files: data.files, nextCursor: data.nextCursor };
}
