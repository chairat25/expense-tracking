import dynamic from "next/dynamic";
import WorkspaceLoadingState from "@/components/WorkspaceLoadingState";

const SalaryWorkspaceView = dynamic(
  () => import("@/components/SalaryWorkspaceView"),
  {
    loading: () => <WorkspaceLoadingState workspace="salary" />,
  }
);

export default function SalaryPage() {
  return <SalaryWorkspaceView />;
}
