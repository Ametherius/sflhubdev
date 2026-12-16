import { useState } from "react";
import ButtonDark from "./buttonDark";
import { createClient } from "@/lib/supabase/client";

export default function TrailersModal({
  trailers,
  selectedUnit,
  refreshAssigned,
  onClose,
}) {
  const [value, setValue] = useState("");
  const supabase = createClient();
  async function handleEditTrailer() {
    const { error } = await supabase
      .from("in_use_units")
      .update({ trailer: value })
      .eq("id", selectedUnit.id);

    onClose();
    if (error) {
      alert(error.message);
    }
    await refreshAssigned();
  }
  return (
    <div className="bg-white flex flex-1 flex-col items-center justify-center absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rounded-lg p-5 w-60">
      <div className="text-center text-green-950 font-bold text-2xl mb-3">
        <h2>Edit Trailer</h2>
      </div>
      <div>
        <form>
          <select
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="text-green-950 border-2 border-green-950 p-2 rounded-md"
          >
            <option value="#" className="text-green-950">
              {selectedUnit.trailer}
            </option>
            {trailers.map((t, index) => (
              <option key={index} value={t} className="text-green-950">
                {t}
              </option>
            ))}
          </select>
          <div className="flex flex-1 justify-center mt-2">
            <ButtonDark text="Change" onClick={handleEditTrailer} />
            <ButtonDark text="Close" onClick={onClose} />
          </div>
        </form>
      </div>
    </div>
  );
}
