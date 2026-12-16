import { HttpError, check, json, readJson, route } from "@/lib/errors";
import { isValidDeviceId, normalizeName, validateName } from "@/lib/names";
import { db, getSession } from "@/lib/server/db";

/** Register this phone, or rename the attendee linked to it (while registration is open). */
export const POST = route(async (req: Request) => {
  const body = await readJson<{ deviceId?: unknown; name?: unknown }>(req);
  if (!isValidDeviceId(body.deviceId)) throw new HttpError(400, "Fant ikke enhets-ID. Last inn siden på nytt og prøv igjen.");
  const name = normalizeName(String(body.name ?? ""));
  const invalid = validateName(name);
  if (invalid) throw new HttpError(400, invalid);

  const session = await getSession();
  const row = check(
    await db().rpc("register_attendee", { p_session_id: session.id, p_device_id: body.deviceId, p_name: name }).single(),
  ) as { id: string; name: string };
  return json({ attendee: { id: row.id, name: row.name } });
});
