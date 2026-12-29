export type Device = "phone" | "computer";

function detect(): Device {
  if (typeof location === "undefined" || typeof navigator === "undefined")
    return "computer";
  const asked = new URLSearchParams(location.search).get("device");
  if (asked === "phone" || asked === "computer") return asked;
  const ua = navigator as Navigator & { userAgentData?: { mobile: boolean } };
  if (ua.userAgentData?.mobile) return "phone";
  if (/Android|iPhone|iPad|iPod|Mobi/i.test(ua.userAgent)) return "phone";
  // an iPad says it is a Mac; no Mac has a touch screen
  if (/Macintosh/.test(ua.userAgent) && ua.maxTouchPoints > 1) return "phone";
  return "computer";
}

/** What opened the game; tablets count as phones. `?device=phone` or `?device=computer` overrides it. */
export const DEVICE = detect();
