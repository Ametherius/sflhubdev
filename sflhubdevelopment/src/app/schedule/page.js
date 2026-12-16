import ScheduleClient from "../components/scheduleClient";
import { fetchSchedulePageData } from "@/lib/fetchSchedulePageData";
import { getData } from "@/lib/samsaraAPI";
import { createClient } from "@/lib/supabase/server";

export default async function Schedule() {
  const supabase = await createClient();
  const data = await fetchSchedulePageData(supabase);
  const trailers = await getData("fleet/trailers");

  const allTrailers = trailers.data;

  const trailerNumbers = allTrailers
    .filter((t) => {
      const num = String(t.name ?? "").split(" ")[0];
      return (
        num.startsWith("CL") ||
        num.startsWith("H") ||
        num.startsWith("T") ||
        num.startsWith("GT")
      );
    })
    .map((t) => t.name.split(" ")[0]);

  const fleetTrailers = [...new Set(trailerNumbers)];

  return (
    <ScheduleClient
      weeks={data.weeks}
      assigned={data.assigned}
      loadSlots={data.loadSlots}
      weekId={data.weekId}
      loads={data.loads}
      snapshots={data.snapshots}
      exclusions={data.exclusions}
      trailers={fleetTrailers}
    />
  );
}
