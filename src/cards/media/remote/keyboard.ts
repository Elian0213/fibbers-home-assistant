/* The keys of the card while it has focus (the WCAG 2.1.4 conformance route, and what
 * stops the card stealing keys from the dashboard). */
import { GONE_STATES, MF_PLAY, MF_PAUSE } from "./const";
import { mpSupports, volumeLevel } from "./device";
import type { RemoteHost } from "./host";

/** What the keys need beside the view contract: the announcing device switch. */
export interface KeyHost extends RemoteHost {
  slideSelect(i: number): void;
}

// Mirrors components/transport.ts — prefer the media_player when it advertises
// PLAY or PAUSE, else the remote command.
function playPause(host: KeyHost): void {
  const mp = host.mp();
  if (mp && (mpSupports(mp, MF_PLAY) || mpSupports(mp, MF_PAUSE)))
    host.mpDo("media_play_pause");
  else host.send("play");
}

// Mirrors components/volume.ts — a real level steps by 5, else the scrub route
// (which already respects the delegation).
function volStep(host: KeyHost, dir: number): void {
  const mp = host.volMp();
  if (mp && mp.attributes.volume_level != null) {
    const gone = GONE_STATES.includes(mp.state);
    const now = gone ? volumeLevel(mp) : Math.round(host.vol.value);
    const next = Math.min(100, Math.max(0, now + dir * 5));
    host.volDo("volume_set", { volume_level: next / 100 });
  } else host.scrub.stepThrottled(dir);
}

// Mirrors renderVolRow's muteClick, including the delegation gate.
function muteToggle(host: KeyHost): void {
  if (!host.volDelegated() && host.cmd("volume_mute")) {
    host.send("volume_mute");
    return;
  }
  const mp = host.volMp();
  host.volDo("volume_mute", {
    is_volume_muted: !(mp && mp.attributes.is_volume_muted),
  });
}

/**
 * Handle a keydown on the card. `defaultPrevented` first: dpadKey and switcherKey both
 * preventDefault, so their arrow handling wins and this never double-fires.
 * preventDefault only on keys actually handled, or Tab / find-in-page / HA's own
 * shortcuts break.
 */
export function remoteKey(host: KeyHost, e: KeyboardEvent): void {
  if (e.defaultPrevented) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.composedPath()[0] as HTMLElement | undefined;
  if (
    t?.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName ?? "")
  )
    return;

  switch (e.key) {
    case "ArrowUp":
    case "ArrowDown":
    case "ArrowLeft":
    case "ArrowRight":
      host.send(e.key.slice(5).toLowerCase());
      break;
    case "Enter":
      host.send("ok");
      break;
    case "Escape":
    case "Backspace":
      host.send("back");
      break;
    case " ":
      playPause(host);
      break;
    case "+":
    case "=":
      volStep(host, 1);
      break;
    case "-":
    case "_":
      volStep(host, -1);
      break;
    case "m":
    case "M":
      muteToggle(host);
      break;
    case "[":
      host.slideSelect(Math.max(0, host.sel - 1));
      break;
    case "]":
      host.slideSelect(Math.min(host.devices.length - 1, host.sel + 1));
      break;
    default:
      return; // unhandled: let it bubble to HA's own shortcuts
  }
  e.preventDefault();
  e.stopPropagation();
}
