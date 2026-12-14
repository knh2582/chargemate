"use client";

import { useState, useEffect, useCallback } from "react";
import { recommendStations } from "./lib/recommend";
import SearchForm from "./ui/SearchForm";
import StationCard from "./ui/StationCard";

const REFRESH_MS = 5 * 60 * 1000; // 서울시 API 갱신 주기(5분)

function formatKstTime(isoString) {
  if (!isoString) {
    return "-";
  }
  return new Date(isoString).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

// 이전 조회와 현재 조회 사이의 개별 충전기 상태 변화 비교
function compareStations(prevStations, nextStations) {
  const prevMap = {};
  for (let i = 0; i < prevStations.length; i++) {
    const st = prevStations[i];
    for (let j = 0; j < st.chargers.length; j++) {
      const ch = st.chargers[j];
      prevMap[`${st.id}_${ch.id}`] = ch.status;
    }
  }

  const changes = [];
  for (let i = 0; i < nextStations.length; i++) {
    const st = nextStations[i];
    for (let j = 0; j < st.chargers.length; j++) {
      const ch = st.chargers[j];
      const key = `${st.id}_${ch.id}`;
      const before = prevMap[key];
      if (before && before !== ch.status) {
        changes.push(`${st.name} ${ch.id}번: ${before} → ${ch.status}`);
      }
    }
  }

  return changes;
}

export default function HomePage() {
  const [area, setArea] = useState("강남역");
  const [carCount, setCarCount] = useState(1);
  const [typeA, setTypeA] = useState("AC완속");
  const [typeB, setTypeB] = useState("DC콤보");
  const [sortBy, setSortBy] = useState("resilience");
  const [excludeRestricted, setExcludeRestricted] = useState(true);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusChanges, setStatusChanges] = useState([]);
  const [excludedMap, setExcludedMap] = useState({});

  const fetchChargerData = useCallback(async (targetArea, signal) => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `/api/charger?area=${encodeURIComponent(targetArea)}`,
        { signal }
      );
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "충전기 데이터를 불러오지 못했습니다.");
      }

      setData((prev) => {
        if (prev && prev.area === json.area && prev.stations) {
          const diff = compareStations(prev.stations, json.stations);
          setStatusChanges(diff);
        } else {
          setStatusChanges([]);
        }
        return json;
      });
    } catch (err) {
      if (err.name === "AbortError") {
        return;
      }
      setError(err.message || "서버 연결에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  // 지역 변경 시 즉시 조회 + 5분 간격 자동 갱신
  useEffect(() => {
    const controller = new AbortController();
    fetchChargerData(area, controller.signal);

    const timerId = setInterval(() => {
      fetchChargerData(area);
    }, REFRESH_MS);

    return () => {
      controller.abort();
      clearInterval(timerId);
    };
  }, [area, fetchChargerData]);

  function handleAreaChange(nextArea) {
    setArea(nextArea);
    setExcludedMap({});
    setStatusChanges([]);
  }

  function handleToggleExclude(stationId, chargerId) {
    setExcludedMap((prev) => {
      const current = prev[stationId] || [];
      const exists = current.includes(chargerId);
      const updated = exists
        ? current.filter((id) => id !== chargerId)
        : [...current, chargerId];

      const nextMap = { ...prev };
      if (updated.length === 0) {
        delete nextMap[stationId];
      } else {
        nextMap[stationId] = updated;
      }
      return nextMap;
    });
  }

  const activeStations = data?.stations || [];

  const recommended = recommendStations(activeStations, {
    area,
    carCount,
    typeA,
    typeB,
    excludeRestricted,
    sortBy,
    excludedMap,
  });

  const safeCount = recommended.filter((s) => s.analysis.grade === "여유").length;
  const cautionCount = recommended.filter((s) => s.analysis.grade === "주의").length;
  const unavailableCount = recommended.filter((s) => s.analysis.grade === "불가").length;
  const totalExcluded = Object.values(excludedMap).reduce(
    (sum, list) => sum + list.length,
    0
  );

  let recommendRank = 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {/* 헤더 */}
        <header className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                ChargeMate
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                실시간 전기차 충전기 상태 기반 맞춤형 충전소 추천 및 선점 대비 대체 가능성 분석
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-right text-xs text-slate-600">
              <div>
                최근 조회:{" "}
                <strong className="text-slate-900">
                  {formatKstTime(data?.fetchedAt)}
                </strong>
              </div>
              <div className="text-slate-400">5분 주기 자동 갱신 (서울시 API 기준)</div>
            </div>
          </div>
        </header>

        {/* 조건 입력 폼 */}
        <SearchForm
          area={area}
          onAreaChange={handleAreaChange}
          carCount={carCount}
          onCarCountChange={setCarCount}
          typeA={typeA}
          onTypeAChange={setTypeA}
          typeB={typeB}
          onTypeBChange={setTypeB}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          excludeRestricted={excludeRestricted}
          onExcludeRestrictedChange={setExcludeRestricted}
          loading={loading}
          onRefresh={() => fetchChargerData(area)}
        />

        {/* API 오류 배너 (이전 정상 데이터 유지) */}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
            <div className="font-bold">실시간 데이터를 불러오는 중 오류가 발생했습니다.</div>
            <p className="mt-1 text-xs">{error}</p>
            {data ? (
              <p className="mt-1 text-xs text-rose-700">
                아래에는 직전 정상 조회 결과({formatKstTime(data.fetchedAt)})를 유지하여
                표시하고 있습니다.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => fetchChargerData(area)}
                className="mt-2 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                다시 시도하기
              </button>
            )}
          </div>
        )}

        {/* 선점 실험 활성 배너 */}
        {totalExcluded > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>
              <strong>선점 상황 실험 중:</strong> 선택한 충전기 {totalExcluded}기를
              다른 차량이 사용 중이라고 가정하여 추천 순위를 재계산했습니다. (원본 데이터 유지)
            </span>
            <button
              type="button"
              onClick={() => setExcludedMap({})}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              실험 초기화
            </button>
          </div>
        )}

        {/* 직전 조회 대비 실시간 상태 변화 */}
        {statusChanges.length > 0 && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
            <div className="font-bold">
              직전 조회 대비 충전기 상태 변화 감지 ({statusChanges.length}건)
            </div>
            <ul className="mt-1 list-disc pl-4">
              {statusChanges.slice(0, 5).map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 요약 대시보드 */}
        {data && (
          <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs text-slate-500">조회 충전소 (중복 통합)</div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {recommended.length}곳
              </div>
              <div className="text-[11px] text-slate-400">
                원본 {data.rawCount}건 → {data.stationCount}곳 정제
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="text-xs text-emerald-700">여유 있음 (대체 가능)</div>
              <div className="mt-1 text-xl font-bold text-emerald-800">
                {safeCount}곳
              </div>
              <div className="text-[11px] text-emerald-600">1기 선점 시에도 유지</div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
              <div className="text-xs text-amber-700">선점 주의</div>
              <div className="mt-1 text-xl font-bold text-amber-800">
                {cautionCount}곳
              </div>
              <div className="text-[11px] text-amber-600">핵심 충전기 선점 시 불가</div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
              <div className="text-xs text-rose-700">배정 불가</div>
              <div className="mt-1 text-xl font-bold text-rose-800">
                {unavailableCount}곳
              </div>
              <div className="text-[11px] text-rose-600">호환·가용 충전기 부족</div>
            </div>
          </section>
        )}

        {/* 충전소 카드 목록 */}
        <section className="mt-5 space-y-4">
          {loading && !data ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              서울시 실시간 전기차 충전기 데이터를 불러오는 중입니다...
            </div>
          ) : recommended.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
              {activeStations.length === 0
                ? "이 지역에 등록된 실시간 충전소 데이터가 없습니다."
                : "선택한 조건에 맞는 충전소가 없습니다. 이용 제한 제외 옵션을 해제하거나 다른 지역을 선택해 보세요."}
            </div>
          ) : (
            recommended.map((station) => {
              if (station.analysis.gradeScore > 0) {
                recommendRank += 1;
              }
              return (
                <StationCard
                  key={`${area}-${station.id}`}
                  station={station}
                  area={area}
                  rank={station.analysis.gradeScore > 0 ? recommendRank : null}
                  carCount={carCount}
                  defaultExpanded={recommendRank === 1}
                  onToggleExclude={handleToggleExclude}
                />
              );
            })
          )}
        </section>

        {/* 출처 및 한계 고지 */}
        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">
          <p>
            데이터 출처: 서울 열린데이터광장 「서울시 실시간 도시데이터(CHARGER_STTS)」 (약 5분 주기 갱신)
          </p>
          <p className="mt-1">
            안내: 거리는 선택한 지역 중심 좌표 기준 직선거리이며 실제 도로 주행거리와 다를 수
            있습니다. 또한 공개된 충전기 운용 상태 기준 분석으로 현장 주차 공간·실제 충전 속도 및
            도착 시점 이용 가능 여부를 보장하지 않습니다.
          </p>
        </footer>
      </main>
    </div>
  );
}