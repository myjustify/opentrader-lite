/*
 * App version and build date (Settings > About, and the coding agent's
 * version): the page's backend answers `app_build_info` itself.
 */
import { commands, type BuildInfo } from "../bindings";

/** App version and build date; null when the backend does not answer. */
export function buildInfo(): Promise<BuildInfo | null> {
  return commands.appBuildInfo().catch(() => null);
}
