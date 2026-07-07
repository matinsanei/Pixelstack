import { createClient } from "jsr:@supabase/supabase-js@2";

type JsonValue = string | number | boolean | null | Record<string, unknown> | JsonValue[];

function jsonError(status: number, message: string, details?: JsonValue) {
  const payload: Record<string, unknown> = { error: message };
  if (details !== undefined) payload.details = details;
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function jsonOk(data: Record<string, unknown>) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function generateToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function getSupabase() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonError(405, "Method Not Allowed. Use POST.");
  }

  let body: Record<string, string>;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const supabase = getSupabase();

  if (body.downloadToken) {
    return handleDownloadToken(supabase, body.downloadToken, req);
  }

  return handleLicenseValidation(supabase, body.license, body.imageTag, req);
});

async function handleLicenseValidation(
  supabase: ReturnType<typeof getSupabase>,
  license: string,
  imageTag: string,
  req: Request,
) {
  if (typeof license !== "string" || !license.trim()) {
    return jsonError(400, 'Missing or invalid "license".');
  }
  if (typeof imageTag !== "string" || !imageTag.trim()) {
    return jsonError(400, 'Missing or invalid "imageTag".');
  }

  const { data: licenseRows, error: licenseError } = await supabase
    .from("licenses")
    .select("id, license_key, status, expires_at, max_downloads_per_day, download_count")
    .eq("license_key", license.trim())
    .limit(1);

  if (licenseError) {
    return jsonError(500, "License validation failed.", licenseError.message);
  }

  if (!licenseRows || licenseRows.length === 0) {
    return jsonError(401, "Invalid license key.");
  }

  const lic = licenseRows[0];

  if (lic.status !== "active") {
    return jsonError(401, `License is ${lic.status}.`);
  }

  if (lic.expires_at) {
    if (new Date() > new Date(lic.expires_at)) {
      return jsonError(401, "License has expired.");
    }
  }

  const maxPerDay = lic.max_downloads_per_day ?? 100;
  if (lic.download_count >= maxPerDay) {
    return jsonError(429, "Daily download limit reached. Try again tomorrow.");
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const { error: insertError } = await supabase.from("download_tokens").insert({
    token,
    license_id: lic.id,
    image_tag: imageTag.trim(),
    ip_address: ip,
    expires_at: expiresAt,
  });

  if (insertError) {
    return jsonError(500, "Failed to create download token.", insertError.message);
  }

  const { error: updateError } = await supabase
    .from("licenses")
    .update({ download_count: lic.download_count + 1, last_used_at: new Date().toISOString() })
    .eq("id", lic.id);

  if (updateError) {
    console.error("Failed to increment download_count:", updateError.message);
  }

  return jsonOk({
    success: true,
    message: "License validated. Use the token below to download.",
    downloadToken: token,
    expiresAt,
    imageTag: imageTag.trim(),
    remainingDownloads: maxPerDay - lic.download_count - 1,
  });
}

async function handleDownloadToken(
  supabase: ReturnType<typeof getSupabase>,
  downloadToken: string,
  req: Request,
) {
  if (typeof downloadToken !== "string" || !downloadToken.trim()) {
    return jsonError(400, 'Missing or invalid "downloadToken".');
  }

  const { data: tokenRows, error: tokenError } = await supabase
    .from("download_tokens")
    .select("id, license_id, image_tag, used, expires_at")
    .eq("token", downloadToken.trim())
    .limit(1);

  if (tokenError) {
    return jsonError(500, "Token lookup failed.", tokenError.message);
  }

  if (!tokenRows || tokenRows.length === 0) {
    return jsonError(401, "Invalid download token.");
  }

  const dt = tokenRows[0];

  if (dt.used) {
    return jsonError(410, "Download token already used.");
  }

  if (new Date() > new Date(dt.expires_at)) {
    return jsonError(410, "Download token has expired.");
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

  const { error: markUsedError } = await supabase
    .from("download_tokens")
    .update({ used: true })
    .eq("id", dt.id);

  if (markUsedError) {
    return jsonError(500, "Failed to mark token as used.", markUsedError.message);
  }

  const githubToken = Deno.env.get("GITHUB_READ_PACKAGES_TOKEN");
  const githubOwner = Deno.env.get("GITHUB_OWNER");
  const imageName = Deno.env.get("IMAGE_NAME") || "pixelstack-lite";

  if (!githubToken) {
    return jsonError(500, "Server misconfiguration: missing GITHUB_READ_PACKAGES_TOKEN.");
  }
  if (!githubOwner) {
    return jsonError(500, "Server misconfiguration: missing GITHUB_OWNER.");
  }

  const { error: logError } = await supabase.from("license_downloads").insert({
    license_id: dt.license_id,
    ip_address: ip,
    user_agent: req.headers.get("user-agent") ?? null,
    pkg_scope: "",
    pkg_name: imageName,
    pkg_version: dt.image_tag,
    success: true,
  });

  if (logError) {
    console.error("Failed to log download:", logError.message);
  }

  return jsonOk({
    success: true,
    message: "Token validated. You can now pull the image.",
    token: githubToken,
    image: `ghcr.io/${githubOwner}/${imageName}:${dt.image_tag}`,
    owner: githubOwner,
    imageName,
    tag: dt.image_tag,
    registry: "ghcr.io",
  });
}
