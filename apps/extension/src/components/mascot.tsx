import agentMode from "../assets/mascot/agent-mode.png";
import capturing from "../assets/mascot/capturing.png";
import coding from "../assets/mascot/coding.png";
import error from "../assets/mascot/error.png";
import help from "../assets/mascot/help.png";
import hovering from "../assets/mascot/hovering.png";
import idle from "../assets/mascot/idle.png";
import inspecting from "../assets/mascot/inspecting.png";
import loading from "../assets/mascot/loading.png";
import resolved from "../assets/mascot/resolved.png";
import sleeping from "../assets/mascot/sleeping.png";
import success from "../assets/mascot/success.png";

/**
 * Mascot states and where each one belongs:
 * idle (popup), hovering (inspector turning on), inspecting (selection), success (action done),
 * coding (Tailwind editing), loading (processing), error (failed action), help (tips, onboarding),
 * capturing (screenshots), resolved (agent finished), agent-mode (MCP traffic), sleeping (inactive).
 */
export const MASCOT_STATES = {
  idle,
  hovering,
  inspecting,
  success,
  coding,
  loading,
  error,
  help,
  capturing,
  resolved,
  "agent-mode": agentMode,
  sleeping,
} as const;

export type MascotState = keyof typeof MASCOT_STATES;

interface MascotProps {
  className?: string;
  size?: number;
  state: MascotState;
}

/** Decorative: the words beside the mascot carry the meaning. */
export function Mascot({ state, size = 96, className }: MascotProps) {
  return (
    <img
      alt=""
      className={className}
      draggable={false}
      height={size}
      src={MASCOT_STATES[state]}
      width={size}
    />
  );
}
