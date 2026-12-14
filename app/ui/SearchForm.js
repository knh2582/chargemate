"use client";

export const SEOUL_AREAS = [
  "광화문·덕수궁",
  "강남역",
  "강남 MICE 관광특구",
  "잠실 관광특구",
  "홍대 관광특구",
  "명동 관광특구",
  "동대문 관광특구",
  "건대입구역",
  "고속터미널역",
  "교대역",
];

const CHARGER_TYPE_OPTIONS = [
  { value: "DC콤보", label: "DC콤보 (급속 · 국내 대부분 전기차)" },
  { value: "AC완속", label: "AC완속 (완속 · 일반 주차장)" },
  { value: "DC차데모", label: "DC차데모 (급속 · 일부 구형/수입차)" },
  { value: "AC3상", label: "AC3상 (급속 · 일부 르노 등)" },
];

export default function SearchForm({
  area,
  onAreaChange,
  carCount,
  onCarCountChange,
  typeA,
  onTypeAChange,
  typeB,
  onTypeBChange,
  sortBy,
  onSortByChange,
  excludeRestricted,
  onExcludeRestrictedChange,
  loading,
  onRefresh,
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* 지역 선택 */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            조회 지역 (서울 실시간 도시데이터)
          </label>
          <select
            value={area}
            onChange={(e) => onAreaChange(e.target.value)}
            disabled={loading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
          >
            {SEOUL_AREAS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {/* 차량 대수 선택 */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            충전 차량 대수
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onCarCountChange(1)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                carCount === 1
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              차량 1대
            </button>
            <button
              type="button"
              onClick={() => onCarCountChange(2)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                carCount === 2
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              차량 2대 동시
            </button>
          </div>
        </div>

        {/* 차량 A 충전 방식 */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {carCount === 2 ? "차량 A 충전 방식" : "내 차량 충전 방식"}
          </label>
          <select
            value={typeA}
            onChange={(e) => onTypeAChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          >
            {CHARGER_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* 차량 B 충전 방식 (2대) 또는 추천 우선순위 (1대) */}
        {carCount === 2 ? (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              차량 B 충전 방식
            </label>
            <select
              value={typeB}
              onChange={(e) => onTypeBChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {CHARGER_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              추천 우선순위
            </label>
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="resilience">대체 가능성 우선 (선점 대비)</option>
              <option value="distance">가까운 거리 우선 (지역 중심 기준)</option>
              <option value="output">최고 표기 출력 우선 (빠른 충전)</option>
            </select>
          </div>
        )}
      </div>

      {/* 하단 옵션 및 새로고침 버튼 */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={excludeRestricted}
              onChange={(e) => onExcludeRestrictedChange(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>이용자 제한 시설 제외 (입주민·거주자 전용 등)</span>
          </label>

          {carCount === 2 && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold">정렬:</span>
              <select
                value={sortBy}
                onChange={(e) => onSortByChange(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="resilience">대체 가능성 우선</option>
                <option value="distance">가까운 거리 우선</option>
                <option value="output">최고 출력 우선</option>
              </select>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
        >
          {loading ? "불러오는 중..." : "실시간 새로고침"}
        </button>
      </div>
    </section>
  );
}