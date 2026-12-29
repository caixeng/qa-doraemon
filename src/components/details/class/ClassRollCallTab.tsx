import React, { useState } from "react";
import { StudentRollCallWorkspace } from "../../attendance/StudentRollCallWorkspace";
import type { StudentRow } from "../../../types";

interface ClassRollCallTabProps {
  classId: string;
  students: StudentRow[];
  currentUserId: string | null;
  getInitials?: (name: string) => string;
}

export const ClassRollCallTab: React.FC<ClassRollCallTabProps> = ({
  classId,
  students,
  currentUserId,
}) => {
  const [rollCallDate, setRollCallDate] = useState<Date>(new Date());
  const [rollCallViewMode, setRollCallViewMode] = useState<"grid" | "table">(
    "grid"
  );

  return (
    <div className="bg-surface p-4 md:p-5 rounded-2xl border border-outline-variant/40 shadow-xs">
      <StudentRollCallWorkspace
        classId={classId}
        students={students}
        selectedDate={rollCallDate}
        onDateChange={setRollCallDate}
        showDatePicker
        showViewToggle
        viewMode={rollCallViewMode}
        onViewModeChange={setRollCallViewMode}
        currentUserId={currentUserId}
      />
    </div>
  );
};
