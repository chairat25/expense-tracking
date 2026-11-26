import dynamic from "next/dynamic";
import WorkspaceLoadingState from "@/components/WorkspaceLoadingState";

const DebtsWorkspaceView = dynamic(
  () => import("@/components/DebtsWorkspaceView"),
  {
    loading: () => <WorkspaceLoadingState workspace="debts" />,
  }
);

export default function DebtsPage() {
  return <DebtsWorkspaceView />;
}
