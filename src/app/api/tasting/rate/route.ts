import { HttpError, check, json, readJson, route } from "@/lib/errors";
import { isValidDeviceId } from "@/lib/names";
import { MAX_COMMENT, isUuid } from "@/lib/validate";
import { db, getSession } from "@/lib/server/db";
import type { MyRating } from "@/lib/types";


/** Submit or update a rating. Only succeeds while the aquavit's round is open. */
export const POST = route(async (req: Request) => {
  const body = await readJson<{ deviceId?: unknown; aquavitId?: unknown; score?: unknown; comment?: unknown }>(req);
  if (!isValidDeviceId(body.deviceId)) throw new HttpError(400, "Fant ikke enhets-ID. Last inn siden på nytt og prøv igjen.");
  if (!isUuid(body.aquavitId)) throw new HttpError(400, "Ukjent akevitt.");
  const score = Number(body.score);
  if (!Number.isInteger(score) || score < 1 || score > 10) throw new HttpError(400, "Velg en karakter fra 1 til 10.");
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (comment.length > MAX_COMMENT) throw new HttpError(400, `Kommentaren kan ha maks ${MAX_COMMENT} tegn.`);

  const session = await getSession();
  const row = check(
    await db()
      .rpc("submit_rating", {
        p_session_id: session.id,
        p_device_id: body.deviceId,
        p_aquavit_id: body.aquavitId,
        p_score: score,
        p_comment: comment || null,
      })
      .single(),
  ) as { aquavit_id: string; score: number; comment: string | null };
  const rating: MyRating = { aquavitId: row.aquavit_id, score: row.score, comment: row.comment };
  return json({ rating });
});
