import { HttpError, check, json, readJson, route } from "@/lib/errors";
import { isValidDeviceId } from "@/lib/names";
import { isUuid } from "@/lib/validate";
import { db, getSession } from "@/lib/server/db";

/** Link this phone to an attendee the admin added manually. */
export const POST = route(async (req: Request) => {
  const body = await readJson<{ deviceId?: unknown; attendeeId?: unknown }>(req);
  if (!isValidDeviceId(body.deviceId)) throw new HttpError(400, "Fant ikke enhets-ID. Last inn siden på nytt og prøv igjen.");
  if (!isUuid(body.attendeeId)) throw new HttpError(400, "Velg et navn fra listen.");

  const session = await getSession();
  const row = check(
    await db().rpc("claim_attendee", { p_session_id: session.id, p_device_id: body.deviceId, p_attendee_id: body.attendeeId }).single(),
  ) as { id: string; name: string };
  return json({ attendee: { id: row.id, name: row.name } });
});
