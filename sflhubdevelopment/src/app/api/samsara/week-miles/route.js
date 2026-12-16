import { NextResponse } from "next/server";
import { getFuelEnergyVehicleReports } from "@/lib/samsaraAPI";
import {
  milesByUnitFromFuelReports,
  samsaraReportDate,
} from "@/lib/samsaraWeekMiles";
import { weekEndISO } from "@/lib/weekDates";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/authUser";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  const supabase = await createClient();
  const { user, error: userError } = await getAuthUser(supabase);
  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const weekStart = request.nextUrl.searchParams.get("weekStart") ?? "";
  const weekEnd = weekEndISO(weekStart);
  if (!ISO_DATE.test(weekStart) || !weekEnd) {
    return NextResponse.json(
      { error: "weekStart (YYYY-MM-DD) is required." },
      { status: 400 },
    );
  }

  try {
    const reports = await getFuelEnergyVehicleReports(
      samsaraReportDate(weekStart),
      samsaraReportDate(weekEnd),
    );
    return NextResponse.json({
      milesByUnit: milesByUnitFromFuelReports(reports),
    });
  } catch (error) {
    console.error("Samsara week miles:", error?.message ?? error);
    return NextResponse.json(
      { error: "Could not load Samsara vehicle miles." },
      { status: 502 },
    );
  }
}
