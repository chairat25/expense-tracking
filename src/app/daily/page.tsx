import dynamic from "next/dynamic";
import WorkspaceLoadingState from "@/components/WorkspaceLoadingState";

const HomeView = dynamic(() => import("@/components/HomeView"), {
  loading: () => <WorkspaceLoadingState workspace="daily" />,
});

export default function DailyPage() {
  return <HomeView />;
}
