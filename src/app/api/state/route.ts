import { json, route } from "@/lib/errors";
import { isAdmin } from "@/lib/server/admin";
import { loadPartyState } from "@/lib/server/state";

/** Full public party state. Every screen polls/refetches this on realtime signals. */
export const GET = route(async () => json(await loadPartyState(await isAdmin())));
