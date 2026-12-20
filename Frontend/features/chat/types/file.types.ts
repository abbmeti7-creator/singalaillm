export type PdfUploadStatus =
  | "empty"
  | "uploading"
  | "processing"
  | "ready"
  | "failed";

export type FileUploadMode = "mock" | "api";

export interface ActivePdfFile {
  id: string | null;
  name: string;
  size: number;
  mimeType: string;
  status: Exclude<PdfUploadStatus, "empty">;
  mode: FileUploadMode;
  errorMessage?: string;
  updatedAt: number;
}

export interface UploadPdfResult {
  fileId: string;
  fileName: string;
  status: "processing" | "ready";
  mode: FileUploadMode;
}

export interface PdfStatusResult {
  fileId: string;
  fileName: string;
  status: "processing" | "ready" | "failed";
  errorMessage?: string;
}
