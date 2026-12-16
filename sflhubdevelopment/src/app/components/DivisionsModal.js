import { useState } from "react";
import ButtonDark from "./buttonDark";
import { createClient } from "@/lib/supabase/client";
import { FaTimes } from "react-icons/fa";

export default function DivisionsModal({
  selectedUnit,
  refreshAssigned,
  onClose,
}) {
  const [primaryDiv, setPrimaryDiv] = useState("");
  const [secondaryDiv, setSecondaryDiv] = useState("");
  const supabase = createClient();
  const divisions = [
    "Canadian Grain",
    "US Grain",
    "Cattle",
    "Chicken",
    "Tanker",
  ];

  async function handleEditDivision() {
    const { error } = await supabase
      .from("in_use_units")
      .update({ division: primaryDiv, division2: secondaryDiv })
      .eq("id", selectedUnit.id);

    if (error) {
      alert(error.message);
      return;
    }
    onClose();

    await refreshAssigned();
  }
  return (
    <div className="bg-white flex flex-col items-center justify-center absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rounded-lg p-5 w-80">
      <div className="text-center text-green-950 font-bold text-2xl mb-3">
        <h2>Edit Divisions</h2>
      </div>
      <div>
        <form>
          <div className="flex flex-1 flex-col justify-center gap-3">
            <select
              value={primaryDiv}
              onChange={(e) => setPrimaryDiv(e.target.value)}
              className="text-green-950 border-2 border-green-950 p-2 rounded-md"
            >
              <option value={selectedUnit.division} className="text-green-950">
                {selectedUnit.division}
              </option>
              {divisions.map((d, index) => (
                <option key={index} value={d} className="text-green-950">
                  {d}
                </option>
              ))}
            </select>
            <select
              value={secondaryDiv}
              onChange={(e) => setSecondaryDiv(e.target.value)}
              className="text-green-950 border-2 border-green-950 p-2 rounded-md"
            >
              <option value={selectedUnit.division2} className="text-green-950">
                {selectedUnit.division2}
              </option>
              {divisions.map((d, index) => (
                <option key={index} value={d} className="text-green-950">
                  {d}
                </option>
              ))}
            </select>
            <div className="flex flex-1 justify-center mt-2">
              <ButtonDark text="Change" onClick={handleEditDivision} />
              <ButtonDark text="Close" onClick={onClose} />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
