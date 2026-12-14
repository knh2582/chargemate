"use client";

import { useState } from "react";
import { formatDistance } from "../lib/recommend";
import ChargerList from "./ChargerList";

function getGradeStyle(grade) {
  if (grade === "여유") {
    return {
      badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
      label: "여유 있음 (선점 대비 안전)",
    };
  }
  if (grade === "주의") {
    return {
      badge: "bg-amber-100 text-amber-800 border-amber-300",
      label: "선점 주의 (대체 여유 부족)",
    };
  }
  return {
    badge: "bg-rose-100 text-rose-800 border-rose-300",
    label: "배정 불가",
  };
}

export default function StationCard({
  station,
  area,
  rank,
  carCount,
  defaultExpanded,
  onToggleExclude,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const { analysis, excludedIds } = station;
  const gradeStyle = getGradeStyle(analysis.grade);
  const assignedIds = analysis.assigned.map((c) => c.id);
  const effectiveAvailable = Math.max(0, station.availableCount - excludedIds.length);
  const isNot24Hours =
    station.useTime &&
    !station.useTime.includes("24시간") &&
    station.useTime !== "정보 없음";

  return (
    <article
      className={`rounded-xl border bg-white p-4 shadow-sm sm:p-5 ${
        rank === 1 && analysis.gradeScore > 0
          ? "border-blue-400 ring-1 ring-blue-100"
          : "border-slate-200"
      }`}
    >
      {/* 상단 배지 및 제목 */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {rank && analysis.gradeScore > 0 && (
              <span className="rounded-md bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">
                {rank}순위 추천
              </span>
            )}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${gradeStyle.badge}`}
            >
              {gradeStyle.label}
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {area} 중심 {formatDistance(station.distanceMeters)} (직선)
            </span>
            {station.limitYn && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                이용 제한{station.limitDetail ? `: ${station.limitDetail}` : ""}
              </span>
            )}
            {excludedIds.length > 0 && (
              <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-white">
                선점 실험 중 ({excludedIds.length}기 제외)
              </span>
            )}
          </div>

          <h2 className="mt-2 text-lg font-bold text-slate-900">
            {station.name}
          </h2>
          <p className="text-xs text-slate-500">{station.address}</p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          {expanded
            ? "충전기 목록 닫기"
            : `충전기 상세 · 선점 실험 (${station.totalCount}기)`}
        </button>
      </div>

      {/* 핵심 추천 이유 */}
      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
        <span className="font-semibold text-slate-900">분석 결과: </span>
        {analysis.reason}
      </div>

      {/* 주요 수치 요약 */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-slate-500">전체 / 사용가능</div>
          <div className="mt-0.5 font-bold text-slate-900">
            {station.totalCount}기 중 {effectiveAvailable}기
          </div>
        </div>

        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-slate-500">
            {carCount === 2 ? "배정 충전기" : "추천 충전기 · 출력"}
          </div>
          <div className="mt-0.5 font-bold text-slate-900">
            {analysis.assigned.length > 0
              ? carCount === 2
                ? `A:${analysis.assigned[0].id}번 / B:${analysis.assigned[1].id}번`
                : `${analysis.assigned[0].id}번 (${analysis.maxOutput}kW)`
              : "배정 불가"}
          </div>
        </div>

        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-slate-500">운영시간</div>
          <div
            className={`mt-0.5 font-bold ${
              isNot24Hours ? "text-amber-700" : "text-slate-900"
            }`}
          >
            {station.useTime}
            {isNot24Hours ? " (시간 확인)" : ""}
          </div>
        </div>

        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-slate-500">주차비 · 시설</div>
          <div className="mt-0.5 font-bold text-slate-900">
            {station.parkingFree ? "주차 무료" : "주차 유료"}
            {station.kindDetail ? ` · ${station.kindDetail}` : ""}
          </div>
        </div>
      </div>

      {/* 개별 충전기 목록 및 선점 실험 영역 */}
      {expanded && (
        <ChargerList
          chargers={station.chargers}
          assignedIds={assignedIds}
          criticalChargerIds={analysis.criticalChargerIds}
          excludedIds={excludedIds}
          onToggleExclude={(chargerId) => onToggleExclude(station.id, chargerId)}
        />
      )}
    </article>
  );
}