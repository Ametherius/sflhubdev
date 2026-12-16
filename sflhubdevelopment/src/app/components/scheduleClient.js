"use client";

import { useEffect, useMemo, useState } from "react";
import { useUnits } from "@/hooks/useUnits";
import BtnWhite from "./btnWhite";
import {
  FaCalendar,
  FaList,
  FaPlus,
  FaTimes,
  FaTruck,
  FaUndo,
  FaUser,
} from "react-icons/fa";
import { useDrivers } from "@/hooks/useDrivers";
import DriverCard from "./driverCard";
import UnitCard from "./unitCard";
import Modal from "./modal";
import SearchableSelect from "./searchableSelect";
import ButtonDark from "./buttonDark";
import EditDriverModal from "./editDriverModal";
import EditUnitModal from "./editUnitModal";
import NewDriverModal from "./newDriverModal";
import NewUnitModal from "./newUnitModal";
import { useAssigned } from "@/hooks/useAssigned";
import { useScheduleWeeks } from "@/hooks/useScheduleWeeks";
import { useUser } from "@/hooks/useUser";
import { createClient } from "@/lib/supabase/client";
import NewWeekModal from "./newWeekModal";
import NewLoadsheetModal from "./newLoadsheetModal";
import EditLoadsheetModal from "./editLoadsheetModal";
import { insertLoadsheetCopy } from "@/lib/loadsheetCopy";
import { useWeekLoads } from "@/hooks/useWeekLoads";
import { useWeekAssignments } from "@/hooks/useWeekAssignments";
import { loadBelongsToAssignment } from "@/lib/scheduleAssignmentDisplay";
import { useLoadSlots } from "@/hooks/useLoadSlots";
import { useLoadSheets } from "@/hooks/useLoadSheets";
import ScheduleRow from "./scheduleRow";
import { isScheduleWeekFkError } from "@/lib/scheduleLoadsPersist";
import AssignedUnitsPanel from "./assignedUnitsPanel";
import LoadsheetMenu from "./loadsheetMenu";
import {
  parseISODateLocal,
  resolveDefaultScheduleWeekId,
  weekAcceptsNewAssignments,
  weekDayLabels,
  weekIsComplete,
} from "@/lib/weekDates";
import { assignDriverUnitToWeeks } from "@/lib/scheduleWeekAssign";
import { useConfirm } from "@/context/confirmContext";
import {
  deleteDriverConfirmOptions,
  deleteLoadsheetConfirmOptions,
  changeUnitConfirmOptions,
} from "@/lib/confirmEdit";
import { usePermissions } from "@/context/permissionsContext";
import { useSamsaraWeekMiles } from "@/hooks/useSamsaraWeekMiles";
import { compareAssignedRows } from "@/lib/divisionSort";
import DriversPanel from "./driversPanel";
import UnitsPanel from "./unitsPanel";
import RestoreDeletedModal from "./restoreDeletedModal";

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function loadHasScheduleData(load) {
  return [
    load?.load_number,
    load?.origin,
    load?.end_user,
    load?.mt,
    load?.rate,
    load?.fsc,
    load?.load_total,
    load?.load_note,
    load?.kms,
  ].some((value) => String(value ?? "").trim() !== "");
}

function exportSlotLabel(slot, index) {
  const name = String(slot?.name ?? slot?.label ?? "").trim();
  if (name) return name;
  return String(index + 1);
}

function exportLoadCell(load) {
  if (!load || !loadHasScheduleData(load)) return "";
  const number = String(load.load_number ?? "").trim();
  const route = [load.origin, load.end_user]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" → ");
  return [number, route].filter(Boolean).join("\n");
}

function weekExportSlots(loadSlots) {
  const sorted = [...(loadSlots ?? [])].sort((a, b) => {
    const order = (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
    if (order !== 0) return order;
    return String(a.id).localeCompare(String(b.id));
  });
  const slots = [];
  for (let i = 0; i < 3; i++) {
    slots.push(sorted[i] ?? { id: null, sort_order: i + 1, name: null });
  }
  return slots;
}

export default function ScheduleClient({
  weeks: initialWeeks = [],
  assigned: initialAssigned = [],
  loadSlots: initialLoadSlots = [],
  weekId: initialWeekId = null,
  loads: initialLoads = [],
  snapshots: initialSnapshots = [],
  exclusions: initialExclusions = [],
  trailers: initialTrailers = [],
}) {
  const confirm = useConfirm();
  const { canEdit, loading: permissionsLoading } = usePermissions();
  const readOnly = !canEdit;
  const showViewOnly = !permissionsLoading && readOnly;
  const [drivers, refreshDrivers] = useDrivers();
  const [units, refreshUnits] = useUnits();
  const [activeUser] = useUser();
  const [assigned, refreshAssigned] = useAssigned(
    initialWeekId ? initialAssigned : undefined,
  );
  const [weeks, refreshWeeks, createWeek] = useScheduleWeeks(
    initialWeekId ? initialWeeks : undefined,
  );
  const [selectedWeekId, setSelectedWeekId] = useState(null);
  const [newWeekModalKey, setNewWeekModalKey] = useState(0);
  const resolvedWeekId = useMemo(
    () => resolveDefaultScheduleWeekId(weeks, selectedWeekId),
    [weeks, selectedWeekId],
  );
  const [newWeekModalOpen, setNewWeekModalOpen] = useState(false);
  const [newLoadsheetModalOpen, setNewLoadsheetModalOpen] = useState(false);
  const [searchDrivers, setSearchDrivers] = useState("");
  const [openPanel, setOpenPanel] = useState(null);
  const [searchUnits, setSearchUnits] = useState("");
  const [searchSchedule, setSearchSchedule] = useState("");
  const [assignModal, setAssignModal] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [assignWeekIds, setAssignWeekIds] = useState([]);
  const [addToLiveBoard, setAddToLiveBoard] = useState(true);
  const [assignSaving, setAssignSaving] = useState(false);
  const [changeUnitRow, setChangeUnitRow] = useState(null);
  const [changeUnitValue, setChangeUnitValue] = useState("");
  const [changeUnitSaving, setChangeUnitSaving] = useState(false);
  const [deleteUnitRow, setDeleteUnitRow] = useState(null);
  const [deleteUnitWeeks, setDeleteUnitWeeks] = useState([]);
  const [deleteWeekIds, setDeleteWeekIds] = useState([]);
  const [deleteFromLiveBoard, setDeleteFromLiveBoard] = useState(false);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [driverValue, setDriverValue] = useState("");
  const [unitValue, setUnitValue] = useState("");
  const [editDriver, setEditDriver] = useState(null);
  const [editUnit, setEditUnit] = useState(null);
  const [newDriverModalOpen, setNewDriverModalOpen] = useState(false);
  const [newUnitModalOpen, setNewUnitModalOpen] = useState(false);
  const supabase = useMemo(() => createClient(), []);
  const [loads, refreshLoads, , mergeScheduleLoad] = useWeekLoads(
    resolvedWeekId,
    { weekId: initialWeekId, loads: initialLoads },
  );
  const [loadSlots] = useLoadSlots(
    initialWeekId ? initialLoadSlots : undefined,
  );
  const [loadSheets, refreshLoadSheets] = useLoadSheets();
  const [editLoadsheetId, setEditLoadsheetId] = useState(null);
  const [copyingLoadsheetId, setCopyingLoadsheetId] = useState(null);
  const [sortScheduleBy, setSortScheduleBy] = useState("");
  const [printingWeek, setPrintingWeek] = useState(false);

  async function handleDeleteLoadsheet(sheet) {
    if (!sheet?.id) return;
    const label = String(sheet.load_number ?? "").trim() || "this loadsheet";
    if (!(await confirm(deleteLoadsheetConfirmOptions(label)))) return;
    const { error } = await supabase
      .from("loadsheets")
      .delete()
      .eq("id", sheet.id);
    if (error) {
      alert(error.message);
      return;
    }
    if (editLoadsheetId === sheet.id) setEditLoadsheetId(null);
    await refreshLoadSheets();
  }

  function handleEditLoadsheet(sheet) {
    if (!sheet?.id) return;
    setEditLoadsheetId(sheet.id);
  }

  async function handleCopyLoadsheet(sheet, weekStart) {
    if (!sheet?.id || copyingLoadsheetId) return false;
    setCopyingLoadsheetId(sheet.id);
    const { error } = await insertLoadsheetCopy(supabase, sheet, loadSheets, {
      weekStart,
    });
    setCopyingLoadsheetId(null);
    if (error) {
      if (/does not exist|schema cache|PGRST205/i.test(error.message ?? "")) {
        alert(
          "The loadsheets table is not available. Apply migrations, then try again.",
        );
      } else {
        alert(error.message);
      }
      return false;
    }
    await refreshLoadSheets();
    return true;
  }

  const selectedWeek = useMemo(
    () => weeks.find((w) => w.id === resolvedWeekId) ?? null,
    [weeks, resolvedWeekId],
  );

  const isLiveWeek = useMemo(
    () => weekAcceptsNewAssignments(selectedWeek?.week_start_date ?? null),
    [selectedWeek?.week_start_date],
  );

  const [weekDisplayRows, refreshSnapshots] = useWeekAssignments(
    resolvedWeekId,
    assigned,
    selectedWeek?.week_start_date ?? null,
    {
      weekId: initialWeekId,
      snapshots: initialSnapshots,
      exclusions: initialExclusions,
    },
  );
  const weekMilesByUnit = useSamsaraWeekMiles(
    selectedWeek?.week_start_date ?? null,
  );

  useEffect(() => {
    if (!printingWeek) return;
    const done = () => setPrintingWeek(false);
    window.addEventListener("afterprint", done);
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => window.print());
    });
    return () => {
      window.removeEventListener("afterprint", done);
      cancelAnimationFrame(frame);
    };
  }, [printingWeek]);

  function exportWeekCsv() {
    const weekStart = String(selectedWeek?.week_start_date ?? "").slice(0, 10);
    const days = weekStart ? weekDayLabels(weekStart) : [];
    const slots = weekExportSlots(loadSlots);
    const header = [
      "Driver",
      "Unit",
      "Slot",
      ...days.map((day) => day.columnTitle),
    ];
    const lines = [header.map(csvCell).join(",")];

    for (const row of weekDisplayRows ?? []) {
      const byDaySlot = new Map();
      for (const load of loads ?? []) {
        if (!loadBelongsToAssignment(load, row)) continue;
        const slotId = load.load_slot_id ?? load.load_slots?.id;
        const day = String(load.load_date ?? "").slice(0, 10);
        if (!slotId || !day) continue;
        byDaySlot.set(`${day}-${String(slotId)}`, load);
      }

      slots.forEach((slot, index) => {
        lines.push(
          [
            row?.driver?.name,
            row?.unit?.unit,
            exportSlotLabel(slot, index),
            ...days.map((day) =>
              slot?.id == null
                ? ""
                : exportLoadCell(
                    byDaySlot.get(`${day.iso}-${String(slot.id)}`),
                  ),
            ),
          ]
            .map(csvCell)
            .join(","),
        );
      });
    }

    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `schedule-${weekStart || "week"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const scheduleRowsForDisplay = useMemo(() => {
    let rows = weekDisplayRows ?? [];
    const q = searchSchedule.trim().toLowerCase();
    if (q) {
      return rows.filter((r) => {
        const name = (r.driver?.name ?? "").toLowerCase();
        const division = (r.division ?? "").toLowerCase();
        const unit = String(r.unit?.unit ?? "").toLowerCase();
        return name.includes(q) || division.includes(q) || unit.includes(q);
      });
    }
    const sorted = [...rows];
    if (sortScheduleBy === "name") {
      sorted.sort((a, b) =>
        (a.driver?.name ?? "").localeCompare(b.driver?.name ?? "", undefined, {
          sensitivity: "base",
        }),
      );
    } else if (sortScheduleBy === "division") {
      sorted.sort(compareAssignedRows);
    } else if (sortScheduleBy === "unit") {
      sorted.sort((a, b) =>
        String(a.unit?.unit ?? "").localeCompare(
          b.unit?.unit ?? "",
          undefined,
          {
            numeric: true,
            sensitivity: "base",
          },
        ),
      );
    }
    return sorted;
  }, [weekDisplayRows, searchSchedule, sortScheduleBy]);

  const assignableUnits = useMemo(
    () =>
      (weekDisplayRows ?? [])
        .filter((r) => !r.isArchived && (r.inUseUnitId != null || r.isWeekOnly))
        .map((r) => ({
          rowKey: r.inUseUnitId
            ? String(r.inUseUnitId)
            : `sa:${r.scheduleAssignmentId}`,
          inUseUnitId: r.inUseUnitId ?? null,
          scheduleAssignmentId: r.scheduleAssignmentId ?? null,
          label: `${r.driver?.name ?? "Driver"} · ${r.unit?.unit ?? "Unit"}`,
          division: r.division ?? "",
          division2: r.division2 ?? "",
        })),
    [weekDisplayRows],
  );

  const sortedScheduleWeeks = useMemo(
    () =>
      [...(weeks ?? [])].sort((a, b) =>
        String(b.week_start_date).localeCompare(String(a.week_start_date)),
      ),
    [weeks],
  );

  const assignWeekSelectionPastOnly = useMemo(() => {
    if (!assignWeekIds.length) return false;
    const weekById = new Map(weeks.map((w) => [String(w.id), w]));
    return assignWeekIds.every((id) => {
      const w = weekById.get(String(id));
      return weekIsComplete(w?.week_start_date ?? null);
    });
  }, [assignWeekIds, weeks]);

  useEffect(() => {
    if (!assignModal || !resolvedWeekId) return;
    queueMicrotask(() => {
      setAssignWeekIds([resolvedWeekId]);
      setAddToLiveBoard(!weekIsComplete(selectedWeek?.week_start_date ?? null));
      setDriverValue("");
      setUnitValue("");
    });
  }, [assignModal, resolvedWeekId, selectedWeek?.week_start_date]);

  const assignmentIdsKey = useMemo(
    () =>
      assigned
        .filter((row) => row.driver && row.unit)
        .map((row) => String(row.id))
        .sort()
        .join(","),
    [assigned],
  );

  useEffect(() => {
    if (!resolvedWeekId || !assignmentIdsKey) return;
    if (!weekAcceptsNewAssignments(selectedWeek?.week_start_date ?? null)) {
      return;
    }
    void (async () => {
      const { error } = await supabase.rpc("ensure_schedule_loads_for_week", {
        p_week_id: resolvedWeekId,
      });
      if (error) {
        if (
          /load_slot_id|in_use_unit_id|column .* does not exist|function .* does not exist/i.test(
            error.message,
          )
        ) {
          return;
        }
        if (isScheduleWeekFkError(error.message)) {
          setSelectedWeekId(null);
          await refreshWeeks();
          console.error(error.message);
          return;
        }
        console.error(error.message);
      }
      await refreshSnapshots();
      await refreshLoads();
    })();
  }, [
    resolvedWeekId,
    assignmentIdsKey,
    selectedWeek?.week_start_date,
    supabase,
    refreshLoads,
    refreshSnapshots,
  ]);

  useEffect(() => {
    if (!resolvedWeekId) return;
    if (weekAcceptsNewAssignments(selectedWeek?.week_start_date ?? null)) {
      return;
    }
    void (async () => {
      const { error } = await supabase.rpc(
        "link_schedule_assignments_for_week",
        {
          p_week_id: resolvedWeekId,
        },
      );
      if (error) {
        if (/function .* does not exist/i.test(error.message ?? "")) {
          return;
        }
        console.error(error.message);
        return;
      }
      await refreshSnapshots();
      await refreshLoads();
    })();
  }, [
    resolvedWeekId,
    selectedWeek?.week_start_date,
    supabase,
    refreshLoads,
    refreshSnapshots,
  ]);

  async function handleChangeUnitSave() {
    const newUnitId = changeUnitValue.trim();
    if (!newUnitId) {
      alert("Select a unit.");
      return;
    }
    if (String(newUnitId) === String(changeUnitRow?.unit?.id ?? "")) {
      setChangeUnitRow(null);
      return;
    }

    const newUnit = units.find((u) => String(u.id) === newUnitId);
    if (!newUnit) {
      alert("Unit not found.");
      return;
    }

    const driverName = changeUnitRow?.driver?.name ?? "this driver";
    const unitLabel = String(newUnit.unit ?? newUnitId);
    const pastWeek = !isLiveWeek;
    if (
      !(await confirm(
        changeUnitConfirmOptions(driverName, unitLabel, { pastWeek }),
      ))
    ) {
      return;
    }

    const unitSnapshot = {
      unitid: newUnitId,
      unit_label: String(newUnit.unit ?? "").trim() || null,
      unit_petro: newUnit.petro != null ? String(newUnit.petro) : null,
      unit_petro_pin:
        newUnit.petroPIN != null
          ? String(newUnit.petroPIN)
          : newUnit.petro_pin != null
            ? String(newUnit.petro_pin)
            : null,
      unit_ufa: newUnit.ufa != null ? String(newUnit.ufa) : null,
      unit_ufa_pin:
        newUnit.ufaPIN != null
          ? String(newUnit.ufaPIN)
          : newUnit.ufa_pin != null
            ? String(newUnit.ufa_pin)
            : null,
    };

    setChangeUnitSaving(true);
    try {
      if (pastWeek) {
        // Past week only: update this week's assignment snapshot — never live board.
        const assignmentId = changeUnitRow?.scheduleAssignmentId;
        if (!assignmentId || !resolvedWeekId) {
          alert("No week assignment found to update.");
          return;
        }
        const { error } = await supabase
          .from("schedule_assignments")
          .update(unitSnapshot)
          .eq("id", assignmentId)
          .eq("week_id", resolvedWeekId);
        if (error) {
          alert(error.message);
          return;
        }
      } else {
        // Live/current week: update live board (and this week's snapshot if present).
        if (!changeUnitRow?.inUseUnitId) {
          // Week-only row on an open week — change that week assignment only.
          const assignmentId = changeUnitRow?.scheduleAssignmentId;
          if (!assignmentId || !resolvedWeekId) {
            alert("No week assignment found to update.");
            return;
          }
          const { error } = await supabase
            .from("schedule_assignments")
            .update(unitSnapshot)
            .eq("id", assignmentId)
            .eq("week_id", resolvedWeekId);
          if (error) {
            alert(error.message);
            return;
          }
        } else {
          const { error } = await supabase
            .from("in_use_units")
            .update({ unitid: newUnitId })
            .eq("id", changeUnitRow.inUseUnitId);
          if (error) {
            alert(error.message);
            return;
          }

          if (changeUnitRow.scheduleAssignmentId && resolvedWeekId) {
            const { error: snapErr } = await supabase
              .from("schedule_assignments")
              .update(unitSnapshot)
              .eq("id", changeUnitRow.scheduleAssignmentId)
              .eq("week_id", resolvedWeekId);
            if (snapErr) {
              console.error(snapErr.message);
            }
          }
        }
      }

      await refreshAssigned();
      await refreshSnapshots();
      await refreshLoads();
      setChangeUnitRow(null);
      setChangeUnitValue("");
    } finally {
      setChangeUnitSaving(false);
    }
  }

  const togglePanel = function (name) {
    setOpenPanel((current) => (current === name ? null : name));
  };

  async function removeAssignmentFromWeek({
    scheduleAssignmentId,
    weekId,
    inUseUnitId = null,
  }) {
    const targetWeekId = weekId ?? resolvedWeekId;
    if (!targetWeekId) {
      return { error: { message: "No week selected." } };
    }

    if (scheduleAssignmentId != null) {
      const { error: loadsByAssignErr } = await supabase
        .from("schedule_loads")
        .delete()
        .eq("week_id", targetWeekId)
        .eq("schedule_assignment_id", scheduleAssignmentId);
      if (loadsByAssignErr) return { error: loadsByAssignErr };
    }

    if (inUseUnitId != null) {
      const { error: loadsByUnitErr } = await supabase
        .from("schedule_loads")
        .delete()
        .eq("week_id", targetWeekId)
        .eq("in_use_unit_id", inUseUnitId);
      if (loadsByUnitErr) return { error: loadsByUnitErr };
    }

    if (scheduleAssignmentId != null) {
      const { error: assignErr } = await supabase
        .from("schedule_assignments")
        .delete()
        .eq("id", scheduleAssignmentId)
        .eq("week_id", targetWeekId);
      if (assignErr) return { error: assignErr };
    } else if (inUseUnitId != null) {
      const { error: assignErr } = await supabase
        .from("schedule_assignments")
        .delete()
        .eq("week_id", targetWeekId)
        .eq("in_use_unit_id", inUseUnitId);
      if (assignErr) return { error: assignErr };
    }

    if (inUseUnitId != null) {
      const { error: exErr } = await supabase
        .from("schedule_week_unit_exclusions")
        .upsert(
          { week_id: targetWeekId, in_use_unit_id: inUseUnitId },
          { onConflict: "week_id,in_use_unit_id" },
        );
      if (
        exErr &&
        !/schedule_week_unit_exclusions|does not exist/i.test(
          exErr.message ?? "",
        )
      ) {
        return { error: exErr };
      }
    }

    return { error: null };
  }

  function closeDeleteUnitModal() {
    setDeleteUnitRow(null);
    setDeleteUnitWeeks([]);
    setDeleteWeekIds([]);
    setDeleteFromLiveBoard(false);
  }

  function toggleDeleteWeek(weekId) {
    const key = String(weekId);
    setDeleteWeekIds((prev) =>
      prev.some((id) => String(id) === key)
        ? prev.filter((id) => String(id) !== key)
        : [...prev, weekId],
    );
  }

  async function handleConfirmDeleteWeeks() {
    if (!deleteUnitRow) return;
    if (!deleteWeekIds.length && !deleteFromLiveBoard) {
      alert("Select at least one week, or remove from the live board.");
      return;
    }

    setDeleteSaving(true);
    try {
      for (const weekId of deleteWeekIds) {
        const info =
          deleteUnitWeeks.find((w) => String(w.weekId) === String(weekId)) ??
          null;
        const { error } = await removeAssignmentFromWeek({
          scheduleAssignmentId: info?.assignmentId ?? null,
          weekId,
          inUseUnitId: info?.inUseUnitId ?? deleteUnitRow.inUseUnitId ?? null,
        });
        if (error) {
          alert(error.message);
          return;
        }
      }

      if (deleteFromLiveBoard && deleteUnitRow.inUseUnitId != null) {
        const { error } = await supabase
          .from("in_use_units")
          .delete()
          .eq("id", deleteUnitRow.inUseUnitId);
        if (error) {
          alert(error.message);
          return;
        }
        await refreshAssigned();
      }

      closeDeleteUnitModal();
      await refreshSnapshots();
      await refreshLoads();
    } finally {
      setDeleteSaving(false);
    }
  }

  async function handleRemoveWeekRow(row) {
    if (!row || row.isArchived) return;
    if (!resolvedWeekId) {
      alert("No week selected.");
      return;
    }

    let q = supabase
      .from("schedule_assignments")
      .select("id, week_id, in_use_unit_id");
    if (row.driver?.id && row.unit?.id) {
      q = q.eq("driverid", row.driver.id).eq("unitid", row.unit.id);
    } else if (row.inUseUnitId != null) {
      q = q.eq("in_use_unit_id", row.inUseUnitId);
    } else if (row.scheduleAssignmentId) {
      q = q.eq("id", row.scheduleAssignmentId);
    } else {
      alert("No schedule assignment found for this unit.");
      return;
    }

    const { data, error } = await q;
    if (error) {
      alert(error.message);
      return;
    }

    const weekById = new Map((weeks ?? []).map((w) => [String(w.id), w]));
    const listed = [];
    const seen = new Set();
    for (const a of data ?? []) {
      const weekId = a.week_id;
      if (weekId == null || seen.has(String(weekId))) continue;
      seen.add(String(weekId));
      listed.push({
        weekId,
        assignmentId: a.id ?? null,
        inUseUnitId: a.in_use_unit_id ?? row.inUseUnitId ?? null,
        weekStart: weekById.get(String(weekId))?.week_start_date ?? null,
      });
    }

    if (!seen.has(String(resolvedWeekId))) {
      listed.push({
        weekId: resolvedWeekId,
        assignmentId: row.scheduleAssignmentId ?? null,
        inUseUnitId: row.inUseUnitId ?? null,
        weekStart: selectedWeek?.week_start_date ?? null,
      });
    }

    listed.sort((a, b) =>
      String(b.weekStart ?? "").localeCompare(String(a.weekStart ?? "")),
    );

    setDeleteUnitRow(row);
    setDeleteUnitWeeks(listed);
    setDeleteWeekIds([resolvedWeekId]);
    setDeleteFromLiveBoard(false);
  }

  function rowActionHandler(row) {
    if (row.isArchived) return undefined;
    return () => void handleRemoveWeekRow(row);
  }

  function rowActionLabel(row) {
    if (row.isArchived) return "";
    return "Delete unit";
  }

  function rowSecondaryHandler(row) {
    // Live week: change live board (or week-only assignment). Past week: that week only.
    if (isLiveWeek) {
      if (row.isArchived) return undefined;
      if (row.inUseUnitId || row.scheduleAssignmentId) {
        return () => {
          setChangeUnitRow(row);
          setChangeUnitValue(String(row.unit?.id ?? ""));
        };
      }
      return undefined;
    }
    // Past weeks: allow changing the unit on that week's assignment snapshot only.
    if (row.scheduleAssignmentId) {
      return () => {
        setChangeUnitRow(row);
        setChangeUnitValue(String(row.unit?.id ?? ""));
      };
    }
    return undefined;
  }

  function rowSecondaryLabel(row) {
    if (isLiveWeek) {
      if (row.isArchived) return "";
      if (row.inUseUnitId || row.scheduleAssignmentId) return "Change Unit";
      return "";
    }
    if (row.scheduleAssignmentId) return "Change Unit";
    return "";
  }

  async function handleDeleteDriver(id) {
    if (!(await confirm(deleteDriverConfirmOptions()))) return;
    const { error } = await supabase.from("drivers").delete().eq("id", id);
    if (error) {
      alert(error.message);
      return;
    }
    await refreshDrivers();
    await refreshAssigned();
    await refreshLoads();
  }

  const searchedDrivers = drivers.filter((d) => {
    return d.name.toLowerCase().includes(searchDrivers.toLowerCase());
  });

  const searchedUnits = units.filter((u) => {
    return String(u.unit).toLowerCase().includes(searchUnits.toLowerCase());
  });

  const sortedDrivers = [...drivers].sort((a, b) => {
    const driverA = (a.name ?? "").trim();
    const driverB = (b.name ?? "").trim();
    return driverA.localeCompare(driverB, undefined, { sensitivity: "base" });
  });

  const sortedUnits = [...units].sort((a, b) => {
    const unitA = a.unit;
    const unitB = b.unit;
    const numA = Number(unitA);
    const numB = Number(unitB);

    if (Number.isFinite(numA) && Number.isFinite(numB)) {
      return numA - numB;
    }
    return String(unitA ?? "").localeCompare(String(unitB ?? ""), undefined, {
      sensitivity: "base",
      numeric: true,
    });
  });

  async function handleCreateWeek(weekStartISO) {
    const { error, weekId } = await createWeek(weekStartISO);
    if (weekId) setSelectedWeekId(weekId);
    return { error };
  }

  function toggleAssignWeek(weekId) {
    const key = String(weekId);
    setAssignWeekIds((prev) =>
      prev.some((id) => String(id) === key)
        ? prev.filter((id) => String(id) !== key)
        : [...prev, weekId],
    );
  }

  async function createAssigned() {
    if (!activeUser) return;
    if (!driverValue.trim() || !unitValue.trim()) {
      alert("Please select both a driver and a unit.");
      return;
    }
    if (!assignWeekIds.length) {
      alert("Select at least one week.");
      return;
    }

    const selectedDriver = drivers.find(
      (d) => String(d.id) === String(driverValue),
    );
    if (!selectedDriver) {
      alert("Driver Not Found");
      return;
    }
    const selectedDriverID = selectedDriver.id;

    const selectedUnit = units.find((u) => String(u.id) === String(unitValue));
    if (!selectedUnit) {
      alert("Unit Not Found");
      return;
    }
    const selectedUnitID = selectedUnit.id;

    setAssignSaving(true);
    const { error } = await assignDriverUnitToWeeks(supabase, {
      driverId: selectedDriverID,
      unitId: selectedUnitID,
      weekIds: assignWeekIds,
      weeks,
      addToLiveBoard: assignWeekSelectionPastOnly ? false : addToLiveBoard,
    });
    setAssignSaving(false);

    if (error) {
      const msg = error.message ?? "";
      if (
        /week_only|create_schedule_week_assignment|function .* does not exist/i.test(
          msg,
        )
      ) {
        alert(
          "Apply the latest Supabase migration (week-only schedule assignments), then try again.",
        );
      } else {
        alert(msg || "Could not assign unit.");
      }
      console.error(msg);
      return;
    }

    if (!assignWeekSelectionPastOnly && addToLiveBoard) {
      await refreshAssigned();
    }
    await refreshSnapshots();
    await refreshLoads();
    setDriverValue("");
    setUnitValue("");
    setAssignModal(false);
  }

  async function handleArchiveRestored(weekId) {
    await refreshWeeks();
    if (weekId && String(weekId) !== String(resolvedWeekId)) {
      setSelectedWeekId(weekId);
      return;
    }
    await refreshSnapshots();
    await refreshLoads();
  }

  const rowsForSchedule = printingWeek
    ? (weekDisplayRows ?? [])
    : scheduleRowsForDisplay;

  return (
    <div className="schedule-page flex h-full min-h-0 w-full max-w-full flex-col overflow-hidden print:h-auto print:overflow-visible">
      <div className="shrink-0 py-6 text-center text-3xl font-bold text-white print:hidden">
        <h2>Weekly Schedule</h2>
        {showViewOnly ? (
          <p className="mt-2 text-sm font-normal text-amber-200/90">
            View only — contact an admin for edit access.
          </p>
        ) : null}
      </div>

      <NewWeekModal
        key={newWeekModalKey}
        open={newWeekModalOpen}
        onClose={() => setNewWeekModalOpen(false)}
        onCreate={handleCreateWeek}
      />

      <div className="mb-4 flex w-full min-w-0 shrink-0 flex-wrap items-center gap-3 px-4 text-white print:hidden">
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="text-white/80">Active week</span>
          <select
            className="rounded-lg border border-white/20 bg-neutral-800 px-3 py-2 text-white"
            value={resolvedWeekId ?? ""}
            onChange={(e) => setSelectedWeekId(e.target.value || null)}
          >
            {weeks.length === 0 ? (
              <option value="">No weeks yet</option>
            ) : (
              weeks.map((w) => (
                <option key={w.id} value={w.id}>
                  Week of{" "}
                  {parseISODateLocal(w.week_start_date).toLocaleDateString(
                    undefined,
                    {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    },
                  )}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      <Modal
        className={`fixed p-6 z-50 rounded-lg bottom-0 right-0 max-w-lg ${assignModal ? "" : "hidden"}`}
      >
        <button
          type="button"
          className="text-green-950 text-2xl absolute top-0 right-0 m-3 cursor-pointer"
          onClick={() => setAssignModal(false)}
        >
          <FaTimes />
        </button>
        <div className="flex flex-col gap-3 pr-8">
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchableSelect
              open={assignModal}
              label="Select Driver"
              placeholder="Search drivers…"
              emptyMessage="No drivers match."
              options={sortedDrivers}
              value={driverValue}
              onChange={setDriverValue}
              getOptionLabel={(d) => d.name ?? ""}
            />
            <SearchableSelect
              open={assignModal}
              label="Select Unit"
              placeholder="Search units…"
              emptyMessage="No units match."
              options={sortedUnits}
              value={unitValue}
              onChange={setUnitValue}
              getOptionLabel={(u) => String(u.unit ?? "")}
            />
          </div>

          <div className="rounded-lg border border-green-950/20 bg-green-950/5 p-3">
            <p className="mb-2 text-sm font-semibold text-green-950">
              Schedule weeks
            </p>
            {sortedScheduleWeeks.length === 0 ? (
              <p className="text-sm text-green-900/80">Create a week first.</p>
            ) : (
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {sortedScheduleWeeks.map((w) => {
                  const past = weekIsComplete(w.week_start_date);
                  const checked = assignWeekIds.some(
                    (id) => String(id) === String(w.id),
                  );
                  return (
                    <label
                      key={w.id}
                      className="flex cursor-pointer items-center gap-2 text-sm text-green-950"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-green-950"
                        checked={checked}
                        onChange={() => toggleAssignWeek(w.id)}
                      />
                      <span>
                        Week of{" "}
                        {new Date(
                          `${w.week_start_date}T12:00:00`,
                        ).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {past ? " (past)" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            {assignWeekSelectionPastOnly ? (
              <p className="mt-2 text-xs text-green-900/75">
                Past weeks are assigned only to the selected week — not the live
                board.
              </p>
            ) : null}
          </div>

          {!assignWeekSelectionPastOnly ? (
            <label className="flex cursor-pointer items-start gap-2 text-sm text-green-950">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-green-950"
                checked={addToLiveBoard}
                onChange={(e) => setAddToLiveBoard(e.target.checked)}
              />
              <span>
                <span className="font-semibold">
                  Add to live assigned board
                </span>
                <span className="block text-xs text-green-900/75">
                  {addToLiveBoard
                    ? "Unit appears on the assigned board and the selected open week(s)."
                    : "Unit appears only on the selected week(s), not the live board."}
                </span>
              </span>
            </label>
          ) : null}

          <ButtonDark
            text={assignSaving ? "Assigning…" : "Assign Unit"}
            type="button"
            onClick={createAssigned}
          />
        </div>
      </Modal>

      {restoreOpen ? (
        <RestoreDeletedModal
          onClose={() => setRestoreOpen(false)}
          onRestored={handleArchiveRestored}
        />
      ) : null}

      <Modal
        className={`fixed p-6 z-50 rounded-lg bottom-0 right-0 max-w-lg ${changeUnitRow ? "" : "hidden"}`}
      >
        <button
          type="button"
          className="text-green-950 text-2xl absolute top-0 right-0 m-3 cursor-pointer"
          onClick={() => {
            setChangeUnitRow(null);
            setChangeUnitValue("");
          }}
        >
          <FaTimes />
        </button>
        <div className="flex flex-col gap-3 pr-8">
          <h3 className="text-lg font-bold text-green-950">Change unit</h3>
          <p className="text-sm text-green-900/85">
            Driver:{" "}
            <span className="font-semibold text-green-950">
              {changeUnitRow?.driver?.name ?? "—"}
            </span>
          </p>
          <p className="text-xs text-green-900/70">
            {isLiveWeek
              ? changeUnitRow?.inUseUnitId
                ? "Updates the live board and this week."
                : "Updates this week only (not on the live board)."
              : "Updates this past week only. Live board and other weeks are unchanged."}
          </p>
          <SearchableSelect
            open={changeUnitRow != null}
            label="New unit"
            placeholder="Search units…"
            emptyMessage="No units match."
            options={sortedUnits}
            value={changeUnitValue}
            onChange={setChangeUnitValue}
            getOptionLabel={(u) => String(u.unit ?? "")}
          />
          <ButtonDark
            text={changeUnitSaving ? "Saving…" : "Change unit"}
            type="button"
            onClick={() => void handleChangeUnitSave()}
          />
        </div>
      </Modal>

      <Modal
        className={`fixed p-6 z-50 rounded-lg bottom-0 right-0 max-w-lg ${deleteUnitRow ? "" : "hidden"}`}
      >
        <button
          type="button"
          className="text-green-950 text-2xl absolute top-0 right-0 m-3 cursor-pointer"
          onClick={closeDeleteUnitModal}
        >
          <FaTimes />
        </button>
        <div className="flex flex-col gap-3 pr-8">
          <h3 className="text-lg font-bold text-green-950">Delete unit</h3>
          <p className="text-sm text-green-900/85">
            {deleteUnitRow?.driver?.name ?? "Driver"} · Unit{" "}
            {deleteUnitRow?.unit?.unit ?? "—"}
          </p>
          <p className="text-xs text-green-900/70">
            Choose which weeks to remove this driver and unit from. Load data
            for selected weeks will be deleted.
          </p>
          <div className="rounded-lg border border-green-950/20 bg-green-950/5 p-3">
            <p className="mb-2 text-sm font-semibold text-green-950">
              Schedule weeks
            </p>
            {deleteUnitWeeks.length === 0 ? (
              <p className="text-sm text-green-900/80">No weeks found.</p>
            ) : (
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {deleteUnitWeeks.map((w) => {
                  const past = weekIsComplete(w.weekStart);
                  const checked = deleteWeekIds.some(
                    (id) => String(id) === String(w.weekId),
                  );
                  return (
                    <label
                      key={w.weekId}
                      className="flex cursor-pointer items-center gap-2 text-sm text-green-950"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-green-950"
                        checked={checked}
                        onChange={() => toggleDeleteWeek(w.weekId)}
                      />
                      <span>
                        Week of{" "}
                        {w.weekStart
                          ? new Date(
                              `${w.weekStart}T12:00:00`,
                            ).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "Unknown"}
                        {past ? " (past)" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          {deleteUnitRow?.inUseUnitId != null ? (
            <label className="flex cursor-pointer items-start gap-2 text-sm text-green-950">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-green-950"
                checked={deleteFromLiveBoard}
                onChange={(e) => setDeleteFromLiveBoard(e.target.checked)}
              />
              <span>
                <span className="font-semibold">
                  Also remove from live assigned board
                </span>
                <span className="block text-xs text-green-900/75">
                  Other weeks you do not select stay on the schedule unless they
                  are still open and tied to the live board.
                </span>
              </span>
            </label>
          ) : null}
          <ButtonDark
            text={deleteSaving ? "Deleting…" : "Delete unit"}
            type="button"
            onClick={() => void handleConfirmDeleteWeeks()}
          />
        </div>
      </Modal>

      {openPanel === "units" && (
        <UnitsPanel
          open
          onClose={() => setOpenPanel(null)}
          units={units}
          onEdit={canEdit ? (unitRow) => setEditUnit(unitRow) : undefined}
          onDelete={
            canEdit ? (unitRow) => setDeleteUnitRow(unitRow) : undefined
          }
          canEdit={canEdit}
          onCreate={canEdit ? () => setNewUnitModalOpen(true) : undefined}
        />
      )}
      {openPanel === "assigned" && (
        <AssignedUnitsPanel
          open
          onClose={() => setOpenPanel(null)}
          assigned={assigned}
          trailers={initialTrailers}
          refresh={refreshAssigned}
        />
      )}
      {openPanel === "loadsheets" && (
        <LoadsheetMenu
          open
          onClose={() => setOpenPanel(null)}
          weeks={weeks}
          loadsheets={loadSheets}
          readOnly={readOnly}
          onEdit={canEdit ? handleEditLoadsheet : undefined}
          onDelete={canEdit ? handleDeleteLoadsheet : undefined}
          onCopy={canEdit ? handleCopyLoadsheet : undefined}
          weekStart={selectedWeek?.week_start_date}
        />
      )}
      {openPanel === "drivers" && (
        <DriversPanel
          drivers={drivers}
          onClose={() => setOpenPanel(null)}
          onEdit={setEditDriver}
          onDelete={handleDeleteDriver}
          canEdit={canEdit}
          onCreate={canEdit ? () => setNewDriverModalOpen(true) : undefined}
        />
      )}

      <div className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-full -translate-x-1/2 flex-wrap justify-center bg-none print:hidden">
        <BtnWhite
          text="Loadsheets"
          Icon={FaList}
          onClick={() => togglePanel("loadsheets")}
        />
        <BtnWhite
          text="Units"
          Icon={FaTruck}
          onClick={() => togglePanel("units")}
        />
        <BtnWhite
          text="Drivers"
          Icon={FaUser}
          onClick={() => togglePanel("drivers")}
        />
        {canEdit ? (
          <>
            <BtnWhite
              Icon={FaPlus}
              text="Assign Unit"
              onClick={() => setAssignModal(!assignModal)}
            />
            <BtnWhite
              Icon={FaUndo}
              text="Undo delete"
              onClick={() => setRestoreOpen(true)}
            />
            <BtnWhite
              Icon={FaCalendar}
              text="New week"
              onClick={() => {
                setNewWeekModalKey((k) => k + 1);
                setNewWeekModalOpen(true);
              }}
            />
            <BtnWhite
              Icon={FaPlus}
              text="New load sheet"
              onClick={() => setNewLoadsheetModalOpen(true)}
            />
          </>
        ) : null}
        <BtnWhite
          Icon={FaTruck}
          text="Assigned Units"
          onClick={() => togglePanel("assigned")}
        />
      </div>
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden print:h-auto print:overflow-visible">
        <div className="flex h-full min-h-0 flex-1 flex-col px-4 pb-24 print:h-auto print:overflow-visible print:pb-0">
          <div className="flex shrink-0 flex-row flex-wrap gap-2 pt-2 print:hidden">
            <input
              type="search"
              value={searchSchedule}
              placeholder="Search"
              onChange={(e) => setSearchSchedule(e.target.value)}
              className="w-full max-w-md rounded-xl bg-white p-2 py-2 text-green-950 placeholder:text-green-950"
            />
            <select
              value={sortScheduleBy}
              onChange={(e) => setSortScheduleBy(e.target.value)}
              className="bg-white rounded-xl text-green-950 p-2"
            >
              <option value="">Sort By</option>
              <option value="name">Name</option>
              <option value="division">Division</option>
              <option value="unit">Unit</option>
            </select>
            <button
              type="button"
              onClick={exportWeekCsv}
              className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-green-950"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setPrintingWeek(true)}
              className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-green-950"
            >
              Export PDF
            </button>
          </div>
          <div className="schedule-scroll mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-4 print:h-auto print:overflow-visible">
            {rowsForSchedule.map((row) => (
              <ScheduleRow
                key={row.scheduleAssignmentId ?? row.id}
                assignment={row}
                weekStartISO={selectedWeek?.week_start_date ?? null}
                weekId={resolvedWeekId}
                loads={loads.filter((l) => loadBelongsToAssignment(l, row))}
                allWeekLoads={loads}
                assignableUnits={assignableUnits}
                loadSlots={loadSlots}
                loadSheets={loadSheets}
                readOnly={readOnly || printingWeek}
                onDelete={
                  canEdit && !printingWeek ? rowActionHandler(row) : undefined
                }
                deleteLabel={rowActionLabel(row)}
                onSecondaryAction={
                  canEdit && !printingWeek
                    ? rowSecondaryHandler(row)
                    : undefined
                }
                secondaryLabel={rowSecondaryLabel(row)}
                onLoadsUpdated={refreshLoads}
                onLoadPatched={mergeScheduleLoad}
                onLoadSheetsUpdated={refreshLoadSheets}
                weekMilesByUnit={weekMilesByUnit}
              />
            ))}
          </div>
        </div>
      </main>

      <NewLoadsheetModal
        open={newLoadsheetModalOpen}
        onClose={() => setNewLoadsheetModalOpen(false)}
        onCreated={refreshLoadSheets}
        weeks={weeks}
        weekStart={selectedWeek?.week_start_date}
      />
      <EditLoadsheetModal
        open={editLoadsheetId != null}
        initialLoadsheetId={editLoadsheetId}
        loadSheets={loadSheets}
        readOnly={readOnly}
        onClose={() => setEditLoadsheetId(null)}
        onSaved={refreshLoadSheets}
        weeks={weeks}
      />
      <EditDriverModal
        open={editDriver != null}
        driver={editDriver}
        onClose={() => setEditDriver(null)}
        onSaved={async () => {
          await refreshDrivers();
          await refreshAssigned();
        }}
      />
      <EditUnitModal
        open={editUnit != null}
        unit={editUnit}
        onClose={() => setEditUnit(null)}
        onSaved={async () => {
          await refreshUnits();
          await refreshAssigned();
        }}
      />
      <NewDriverModal
        open={newDriverModalOpen}
        onClose={() => setNewDriverModalOpen(false)}
        onCreated={refreshDrivers}
      />
      <NewUnitModal
        open={newUnitModalOpen}
        onClose={() => setNewUnitModalOpen(false)}
        onCreated={refreshUnits}
      />
    </div>
  );
}
