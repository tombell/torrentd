import { size } from "./format.ts";
import type { Room } from "./types.ts";

/** Why `need` more bytes may not fit, when `owed` are still to come for other torrents. */
export function warningOf(room: Room, need: number, owed: number): string {
  if (room.drive === "gone") return "The drive with the download folder isn't connected.";
  if (room.drive !== "there" || !need || need + owed <= room.free) return "";
  const others = need <= room.free ? ` and other torrents still need ${size(owed)}` : "";
  return `This may not fit. It needs ${size(need)}${others}, but only ${size(room.free)} is free.`;
}
