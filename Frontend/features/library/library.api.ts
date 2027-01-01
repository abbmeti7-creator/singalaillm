import { getApiBaseUrl } from "../../lib/api-base-url";
import type { PdfUploadStatus } from "../chat/types/file.types";

interface LibraryFile {
  fileId: string;
  fileName: string;
  status: Extract<PdfUploadStatus, "processing" | "ready" | "failed">;
  sizeBytes: number;
  createdAt: string;
}

export interface LibraryPage {
  files: LibraryFile[];
  total: number;
  offset: number;
  limit: number;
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

function validInteger(value: unknown, minimum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}

function isLibraryFile(value: unknown): value is LibraryFile {
  return isRecord(value)
    && typeof value.fileId === "string" && value.fileId.length > 0
    && typeof value.fileName === "string"
    && (value.status === "processing" || value.status === "ready" || value.status === "failed")
    && typeof value.sizeBytes === "number" && Number.isSafeInteger(value.sizeBytes) && value.sizeBytes >= 0
    && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt));
}

export async function listLibraryFiles({
  offset = 0,
  limit,
  signal,
}: { offset?: number; limit?: number; signal?: AbortSignal } = {}): Promise<LibraryPage> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("Library API base URL is missing");

  const url = new URL(`${baseUrl}/api/v1/files`, window.location.origin);
  url.searchParams.set("offset", String(offset));
  if (limit !== undefined) url.searchParams.set("limit", String(limit));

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
  if (!isRecord(data) || !Array.isArray(data.items) || !data.items.every(isLibraryFile)
    || !validInteger(data.total, 0) || !validInteger(data.limit, 1) || !validInteger(data.offset, 0)) {
    throw new Error("Invalid library response");
  }
  return { files: data.items, total: data.total, limit: data.limit, offset: data.offset };
}
