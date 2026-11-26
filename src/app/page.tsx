import dynamic from "next/dynamic";
import WorkspaceLoadingState from "@/components/WorkspaceLoadingState";

const LandingHubView = dynamic(() => import("@/components/LandingHubView"), {
  loading: () => <WorkspaceLoadingState workspace="landing" />,
});

export default function Page() {
  return <LandingHubView />;
}
