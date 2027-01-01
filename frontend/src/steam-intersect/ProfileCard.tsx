import type { SteamProfile } from "./types";

/** Props for `ProfileCard`. */
type ProfileCardProps = {
  /** The profile to render. */
  profile: SteamProfile;
  /** True for the resolved user's own entry. */
  isSelf: boolean;
  /** True when the profile is currently selected. */
  isSelected: boolean;
  /** Called with the profile's SteamID64 to toggle selection. */
  onToggle: (steamId: string) => void;
};

/** How one Steam `personastate` value is shown. */
type PersonaStateStyle = {
  /** Status text. */
  label: string;
  /** Tailwind text color class. */
  color: string;
};

/** Shown for state 0 and any state Steam may add later. */
const OFFLINE: PersonaStateStyle = { label: "Offline", color: "text-foreground/50" };

/** How each Steam `personastate` value other than offline is shown. */
const PERSONA_STATES: Record<number, PersonaStateStyle> = {
  1: { label: "Online", color: "text-green-500" },
  2: { label: "Busy", color: "text-red-500" },
  3: { label: "Away", color: "text-yellow-500" },
  4: { label: "Snooze", color: "text-yellow-500" },
  5: { label: "Looking to trade", color: "text-blue-500" },
  6: { label: "Looking to play", color: "text-blue-500" },
};

/** Tooltip shown on the "private" badge explaining why selection is off. */
const PRIVATE_TOOLTIP =
  "Game libraries are only visible on public Steam profiles, so private profiles can't be included in the comparison.";

/**
 * Status text shown under the display name: how long ago the profile went
 * offline when known, otherwise the persona state label.
 */
function statusLabel({ personaState, offlineDuration }: SteamProfile): string {
  if (offlineDuration === null) return (PERSONA_STATES[personaState] ?? OFFLINE).label;
  return offlineDuration === "just now"
    ? "Last online just now"
    : `Last online ${offlineDuration} ago`;
}

/** One selectable profile row: avatar, name, and badges. */
export default function ProfileCard({ profile, isSelf, isSelected, onToggle }: ProfileCardProps) {
  return (
    // Tooltip lives on the <li>: disabled buttons don't fire hover events
    // in all browsers, so a title inside the button may never show.
    <li title={profile.isPrivate ? PRIVATE_TOOLTIP : undefined}>
      <button
        type="button"
        onClick={() => onToggle(profile.steamId)}
        disabled={profile.isPrivate}
        aria-pressed={isSelected}
        className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
          isSelected
            ? "border-foreground/60 bg-card"
            : "border-card-border bg-card hover:border-foreground/30"
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {/* `loading` comes before `src`, or some browsers start loading straight away. */}
        <img
          loading="lazy"
          src={profile.avatarUrl}
          alt=""
          width={40}
          height={40}
          className="rounded"
        />
        <span className="min-w-0 flex-1 truncate">
          <span className="block truncate">{profile.name}</span>
          <span
            className={`block truncate text-xs ${(PERSONA_STATES[profile.personaState] ?? OFFLINE).color}`}
          >
            {statusLabel(profile)}
          </span>
        </span>
        {isSelf && <span className="rounded bg-foreground/10 px-2 py-0.5 text-xs">you</span>}
        {profile.isPrivate && (
          <span className="cursor-help rounded bg-foreground/10 px-2 py-0.5 text-xs">
            private
          </span>
        )}
        {isSelected && (
          <span aria-hidden className="text-sm">
            ✓
          </span>
        )}
      </button>
    </li>
  );
}
