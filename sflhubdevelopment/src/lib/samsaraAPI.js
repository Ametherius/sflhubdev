"use server";

const apiURL = "https://api.samsara.com/";
const apiKey = process.env.SAMSARA_API_KEY;
export const getData = async function (endpoint) {
  try {
    const response = await fetch(`${apiURL}${endpoint}`, {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) throw new Error(`HTTP Error! Status ${response.status}`);

    const result = await response.json();
    // console.log("Samsara Data:", result);
    return result;
  } catch (error) {
    console.error("Failed to retrieve data:", error.message);
    return null;
  }
};

/** All fuel-energy vehicle reports for an inclusive RFC3339 date range. */
export async function getFuelEnergyVehicleReports(startDate, endDate) {
  if (!apiKey) {
    throw new Error("SAMSARA_API_KEY is not set.");
  }

  const reports = [];
  let after = "";
  let hasNextPage = true;
  let pages = 0;

  while (hasNextPage) {
    pages += 1;
    if (pages > 40) {
      throw new Error("Samsara fuel report exceeded 40 pages.");
    }

    const url = new URL(`${apiURL}fleet/reports/vehicles/fuel-energy`);
    url.searchParams.set("startDate", startDate);
    url.searchParams.set("endDate", endDate);
    if (after) url.searchParams.set("after", after);

    const response = await fetch(url.href, {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`Samsara fuel report HTTP ${response.status}`);
    }

    const result = await response.json();
    const page = result?.data?.vehicleReports;
    if (Array.isArray(page)) reports.push(...page);

    hasNextPage = Boolean(result?.pagination?.hasNextPage);
    after = String(result?.pagination?.endCursor ?? "");
    if (hasNextPage && !after) hasNextPage = false;
  }

  return reports;
}

export async function postData(endpoint, payload) {
  try {
    const res = await fetch(`${apiURL}${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`POST ${res.status}: ${detail}`);
    }

    return await res.json();
  } catch (err) {
    console.error("Failed to send route:", err);
    throw err;
  }
}

export async function patchData(endpoint, payload) {
  try {
    const res = await fetch(`${apiURL}${endpoint}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`PATCH ${res.status}: ${detail}`);
    }

    return await res.json();
  } catch (err) {
    console.error("Failed to update route:", err);
    throw err;
  }
}
