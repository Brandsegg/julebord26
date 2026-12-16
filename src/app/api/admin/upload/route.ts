import { randomUUID } from "node:crypto";
import { HttpError, json, route } from "@/lib/errors";
import { MAX_IMAGE_BYTES } from "@/lib/limits";
import { requireAdmin } from "@/lib/server/admin";
import { db, getSession } from "@/lib/server/db";

const BUCKET = "aquavit-images";
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Upload an aquavit photo to Supabase Storage; returns its public URL. */
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Opplastingen feilet. Filen kom ikke frem.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Fikk ingen fil.");
  const ext = TYPES[file.type];
  if (!ext) throw new HttpError(400, "Bruk et bilde i JPEG, PNG, WebP eller GIF.");
  if (file.size > MAX_IMAGE_BYTES) throw new HttpError(413, "Bildet er for stort (maks 5 MB).");

  const session = await getSession();
  const path = `${session.id}/${randomUUID()}.${ext}`;
  const storage = db().storage.from(BUCKET);
  const { error } = await storage.upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
  if (error) {
    console.error("[upload]", error);
    throw new HttpError(500, "Klarte ikke å lagre bildet. Finnes lagringsbøtta «aquavit-images»? Kjør migreringene.");
  }
  return json({ url: storage.getPublicUrl(path).data.publicUrl });
});
