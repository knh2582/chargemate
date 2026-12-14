"use client";

function getStatusBadge(status, isSimulatedExcluded) {
  if (isSimulatedExcluded) {
    return "bg-amber-100 text-amber-800 border-amber-300";
  }
  if (status === "사용가능") {
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
  if (status === "충전중") {
    return "bg-blue-100 text-blue-800 border-blue-300";
  }
  return "bg-slate-100 text-slate-600 border-slate-300";
}

export default function ChargerList({
  chargers,
  assignedIds,
  criticalChargerIds,
  excludedIds,
  onToggleExclude,
}) {
  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>개별 충전기 상태 (선점 가정 버튼으로 대체 가능성 직접 실험)</span>
        <span>표기 출력은 설비 기준이며 실제 충전 속도와 다를 수 있음</span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {chargers.map((charger) => {
          const isExcluded = excludedIds.includes(charger.id);
          const isAssigned = assignedIds.includes(charger.id);
          const isCritical = criticalChargerIds.includes(charger.id);

          return (
            <div
              key={charger.id}
              className={`rounded-lg border p-3 text-xs ${
                isExcluded
                  ? "border-amber-300 bg-amber-50/70"
                  : isAssigned
                    ? "border-blue-300 bg-blue-50/50"
                    : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-900">
                    {charger.id}번 충전기
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-semibold ${getStatusBadge(
                      charger.status,
                      isExcluded
                    )}`}
                  >
                    {isExcluded ? "선점 가정 중" : charger.status}
                  </span>
                  {isAssigned && !isExcluded && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 font-semibold text-white">
                      배정 추천
                    </span>
                  )}
                  {isCritical && !isExcluded && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                      핵심(선점 시 불가)
                    </span>
                  )}
                </div>

                {charger.available && (
                  <button
                    type="button"
                    onClick={() => onToggleExclude(charger.id)}
                    className={`rounded-md border px-2 py-1 font-semibold transition ${
                      isExcluded
                        ? "border-amber-500 bg-white text-amber-700 hover:bg-amber-100"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {isExcluded ? "선점 해제" : "선점 가정"}
                  </button>
                )}
              </div>

              <div className="mt-2 space-y-1 text-slate-600">
                <div>
                  <span className="font-medium text-slate-700">방식·출력:</span>{" "}
                  {charger.rawType || "정보 없음"} ·{" "}
                  {charger.output > 0 ? `${charger.output}kW` : "출력 미표기"}
                  {charger.method ? ` (${charger.method})` : ""}
                </div>
                <div>
                  <span className="font-medium text-slate-700">상태 변경:</span>{" "}
                  {charger.updatedAt || "시각 미제공"}
                </div>
                {charger.status === "충전중" && (
                  <div className="text-blue-700">
                    <span className="font-medium">충전 경과:</span>{" "}
                    {charger.elapsedMinutes !== null
                      ? `시작 후 ${charger.elapsedMinutes}분 경과 (종료 예측 아님)`
                      : "시작 시각 미제공"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}