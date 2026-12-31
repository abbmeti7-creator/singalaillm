import RequireSession from "../../features/auth/RequireSession";
import LibraryScreen from "../../features/library/LibraryScreen";

export default function LibraryPage() {
  return <RequireSession><LibraryScreen /></RequireSession>;
}
