import type { Reach } from "./types.ts";

/** What each verdict on the peer port means, in a word or two and in full. */
export const REACH: Record<Reach, { short: string; long: string }> = {
  both: { short: "open", long: "Peers outside your network can connect, over IPv4 and IPv6." },
  v4: { short: "open", long: "Peers outside your network can connect, over IPv4." },
  v6: {
    short: "open on IPv6",
    long: "Peers outside your network can connect over IPv6. Nobody has over IPv4 in the last day.",
  },
  nobody: {
    short: "looks closed",
    long: "Nobody outside your network has connected. To let them, forward this port to this machine in your router, for TCP and UDP.",
  },
  unknown: { short: "waiting", long: "No peer outside your network has connected yet." },
};
