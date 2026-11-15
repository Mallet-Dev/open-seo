import { createFileRoute } from "@tanstack/react-router";
import mapsStyles from "@/client/features/local-maps/MapsWorkbench.css?url";
import { MapsPage } from "@/client/features/local-maps/MapsPage";
export const Route = createFileRoute("/_project/p/$projectId/maps")({
  component: MapsRoute,
  head: () => ({ links: [{ rel: "stylesheet", href: mapsStyles }] }),
});
function MapsRoute() {
  const { projectId } = Route.useParams();
  return <MapsPage key={projectId} projectId={projectId} />;
}
