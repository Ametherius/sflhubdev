import ButtonDark from "./buttonDark";
import BtnRed from "./btnRed";

export default function AssignedCard({
  name,
  user,
  pass,
  pin,
  phone,
  oldDivision,
  division,
  division2,
  trailer,
  unit,
  petro,
  petroPIN,
  ufa,
  ufaPIN,
  onDelete,
  deleteLabel = "",
  onSecondaryAction,
  secondaryLabel = "",
  /** CAD week revenue total for this unit (embedded schedule rows). */
  weekTotalDisplay = "",
  /** CAD revenue per km for the week (embedded schedule rows). */
  weekRevenuePerKmDisplay = "",
  /** Samsara distance for this unit number during the schedule week. */
  weekMilesDisplay = "",
  /** When true, sits flush inside ScheduleRow (no outer margin / full-height column). */
  embedded = false,
  /** Full-width card inside Assigned Units panel (no sticky / margins). */
  listItem = false,
}) {
  const shell = listItem
    ? "m-0 flex w-full flex-col rounded-none bg-white p-5 shadow-none"
    : embedded
      ? "m-0 flex h-auto min-h-0 w-[22rem] min-w-[22rem] max-w-[22rem] shrink-0 flex-col rounded-none border-0 border-r border-green-950/25 bg-white p-5 shadow-none lg:h-full"
      : "m-1 ml-3 w-90 rounded-lg rounded-r-none bg-white p-5";

  const [first, last] = name.split(" ");

  return (
    <div className={shell}>
      <div className="flex flex-1 border-b-2 border-green-950">
        <div className="flex text-xl w-1/3 font-bold text-green-950">
          <h1>
            {first} {last.slice(0, 1)}.
          </h1>
        </div>
        <div className="flex justify-center w-1/3 text-xl font-bold text-green-950">
          <h1>Unit: {unit}</h1>
        </div>
        <div className="flex justify-center text-xl w-1/3 font-bold text-white text-center bg-green-950">
          <h1>{trailer}</h1>
        </div>
      </div>
      <div className="flex justify-center py-2 gap-3 text-green-950">
        <p className="border-r-2 border-green-950 font-bold text-sm w-1/2 px-4 text-center">
          {division}
        </p>
        <p className="w-1/2 text-center font-bold text-sm">{division2}</p>
        <p>{oldDivision}</p>
      </div>
      {embedded ? (
        <>
          <div className="grid grid-cols-3 items-center border-b h-14 border-green-950/20 text-center text-green-950">
            <p className="text-sm font-semibold h-14 block bg-green-950 text-white p-2">
              Week total:{" "}
              <span className="tabular-nums block">
                {weekTotalDisplay || "$0.00"}
              </span>
            </p>
            <p className="text-sm block font-bold text-white h-14 bg-green-950 p-2">
              Revenue/mi:{" "}
              <span className="tabular-nums block">
                {weekRevenuePerKmDisplay || "—"}
              </span>
            </p>
            <div className="border-b h-14 border-green-950/20 text-center">
              <p className="text-sm font-semibold bg-green-950 text-white p-2">
                Weekly Mi:{" "}
                <span className="tabular-nums block">
                  {weekMilesDisplay || "—"}
                </span>
              </p>
            </div>
          </div>
        </>
      ) : null}
      <div className="grid grid-cols-2">
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>{phone}</strong>
          </p>
        </div>
        <div className="flex justify-start p-2 text-green-950">
          <p>{pin}</p>
        </div>
      </div>
      <div className="my-2 grid grid-cols-2">
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>User:</strong> {user}
          </p>
        </div>
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>Pass:</strong> {pass}
          </p>
        </div>
      </div>
      <div className="my-2 grid grid-cols-2">
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>Petro:</strong> {petro}
          </p>
        </div>
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>Petro PIN:</strong> {petroPIN}
          </p>
        </div>
      </div>
      <div className="my-2 grid grid-cols-2">
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>UFA:</strong> {ufa}
          </p>
        </div>
        <div className="flex justify-start p-2 text-green-950">
          <p>
            <strong>UFA Pin:</strong> {ufaPIN}
          </p>
        </div>
      </div>
      {typeof onDelete === "function" ||
      typeof onSecondaryAction === "function" ? (
        <div
          className={`flex flex-wrap items-center justify-center gap-2 ${embedded ? "mt-auto pt-4" : "mt-2"}`}
        >
          {typeof onDelete === "function" ? (
            <BtnRed
              onClick={() => void onDelete()}
              text={deleteLabel}
              type="button"
            />
          ) : null}
          {typeof onSecondaryAction === "function" ? (
            <ButtonDark
              onClick={() => void onSecondaryAction()}
              text={secondaryLabel}
              type="button"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
