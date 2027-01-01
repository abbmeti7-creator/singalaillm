import { getApiBaseUrl } from "../../../lib/api-base-url";

const supportedTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);

export class PlotAssetError extends Error {
  constructor(public readonly status: number) {
    super("دریافت تصویر نمودار ناموفق بود.");
    this.name = "PlotAssetError";
  }
}

/** Fetches a private plot as a blob for the view to display with an object URL. */
export async function fetchPlotAsset(assetId: string, signal?: AbortSignal): Promise<Blob> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("نشانی سرویس نمودار تنظیم نشده است.");
  if (!assetId.trim() || assetId === "." || assetId === "..") {
    throw new Error("شناسهٔ تصویر نمودار معتبر نیست.");
  }

  const timeout = AbortSignal.timeout(15_000);
  const response = await fetch(`${baseUrl}/api/v1/assets/${encodeURIComponent(assetId)}`, {
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new PlotAssetError(response.status);

  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!type || !supportedTypes.has(type)) throw new Error("قالب تصویر نمودار پشتیبانی نمی‌شود.");

  const image = await response.blob();
  if (!image.size) throw new Error("تصویر نمودار خالی است.");
  return image;
}
