import { check, json, route } from "@/lib/errors";
import { isValidDeviceId } from "@/lib/names";
import { db, getSession } from "@/lib/server/db";
import type { MeResponse } from "@/lib/types";

/** Who is this phone, and what has it rated? (Only ever returns the caller's own ratings.) */
export const GET = route(async (req: Request) => {
  const deviceId = req.headers.get("x-device-id");
  const empty: MeResponse = { attendee: null, ratings: [] };
  if (!isValidDeviceId(deviceId)) return json(empty);

  const session = await getSession();
  const attendee = check(
    await db().from("attendees").select("id, name").eq("session_id", session.id).eq("device_id", deviceId).maybeSingle(),
  ) as { id: string; name: string } | null;
  if (!attendee) return json(empty);

  const rows = (check(await db().from("ratings").select("aquavit_id, score, comment").eq("attendee_id", attendee.id)) ?? []) as {
    aquavit_id: string;
    score: number;
    comment: string | null;
  }[];
  const body: MeResponse = {
    attendee,
    ratings: rows.map((r) => ({ aquavitId: r.aquavit_id, score: r.score, comment: r.comment })),
  };
  return json(body);
});
