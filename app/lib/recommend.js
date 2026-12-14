// 서울 열린데이터광장 기준 10개 주요 거점 대표 좌표 (위도 lat, 경도 lng)
export const AREA_CENTERS = {
  "광화문·덕수궁": { lat: 37.570545, lng: 126.976568 },
  "강남역": { lat: 37.498595, lng: 127.028026 },
  "강남 MICE 관광특구": { lat: 37.508827, lng: 127.063203 },
  "잠실 관광특구": { lat: 37.514649, lng: 127.104267 },
  "홍대 관광특구": { lat: 37.55699, lng: 126.9275 },
  "명동 관광특구": { lat: 37.561055, lng: 126.988271 },
  "동대문 관광특구": { lat: 37.565083, lng: 127.007645 },
  "건대입구역": { lat: 37.540882, lng: 127.071103 },
  "고속터미널역": { lat: 37.504953, lng: 127.004916 },
  "교대역": { lat: 37.49306, lng: 127.013796 },
};

// 서울 위도(37.5°) 보정 직선거리 계산 (미터 단위)
export function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  if (lat1 === null || lng1 === null || lat2 === null || lng2 === null) {
    return null;
  }

  const METERS_PER_LAT = 111000;
  const METERS_PER_LNG = 111000 * Math.cos((37.5 * Math.PI) / 180);

  const dLat = (lat2 - lat1) * METERS_PER_LAT;
  const dLng = (lng2 - lng1) * METERS_PER_LNG;

  return Math.round(Math.sqrt(dLat * dLat + dLng * dLng));
}

export function formatDistance(meters) {
  if (meters === null || meters === undefined) {
    return "위치 정보 없음";
  }
  if (meters < 1000) {
    return `약 ${meters}m`;
  }
  return `약 ${(meters / 1000).toFixed(2)}km`;
}

// 충전기가 특정 차량의 충전 방식을 지원하는지 확인
export function isCompatible(charger, targetType) {
  return charger.types.includes(targetType);
}

// 두 차량이 서로 다른 사용 가능 충전기를 배정받을 수 있는지 이중 반복문으로 탐색
export function findPair(chargers, typeA, typeB) {
  const sorted = [...chargers].sort((a, b) => b.output - a.output);

  for (let i = 0; i < sorted.length; i++) {
    for (let j = 0; j < sorted.length; j++) {
      if (i === j) {
        continue;
      }

      if (
        sorted[i].available &&
        sorted[j].available &&
        isCompatible(sorted[i], typeA) &&
        isCompatible(sorted[j], typeB)
      ) {
        return [sorted[i], sorted[j]];
      }
    }
  }

  return null;
}

// 차량 1대 기준 분석
export function analyzeSingleCar(station, typeA, excludedIds = []) {
  const activeChargers = station.chargers.filter(
    (c) => !excludedIds.includes(c.id)
  );

  const compatible = activeChargers
    .filter((c) => c.available && isCompatible(c, typeA))
    .sort((a, b) => b.output - a.output);

  if (compatible.length === 0) {
    return {
      grade: "불가",
      gradeScore: 0,
      assigned: [],
      compatibleCount: 0,
      maxOutput: 0,
      backupMaxOutput: 0,
      criticalChargerIds: [],
      reason: `${typeA} 호환 사용 가능 충전기가 없습니다.`,
    };
  }

  if (compatible.length === 1) {
    const only = compatible[0];
    return {
      grade: "주의",
      gradeScore: 1,
      assigned: [only],
      compatibleCount: 1,
      maxOutput: only.output,
      backupMaxOutput: 0,
      criticalChargerIds: [only.id],
      reason: `${only.id}번(${only.output}kW) 1기만 사용 가능합니다. 다른 차량이 먼저 선점하면 대체 충전기가 없습니다.`,
    };
  }

  const first = compatible[0];
  const second = compatible[1];
  return {
    grade: "여유",
    gradeScore: 2,
    assigned: [first],
    compatibleCount: compatible.length,
    maxOutput: first.output,
    backupMaxOutput: second.output,
    criticalChargerIds: [],
    reason: `호환 충전기 ${compatible.length}기 사용 가능. ${first.id}번(${first.output}kW)이 선점돼도 ${second.id}번(${second.output}kW)으로 대체 가능합니다.`,
  };
}

// 차량 2대 기준 분석
export function analyzeTwoCars(station, typeA, typeB, excludedIds = []) {
  const activeChargers = station.chargers.filter(
    (c) => !excludedIds.includes(c.id)
  );

  const compatibleAny = activeChargers.filter(
    (c) =>
      c.available &&
      (isCompatible(c, typeA) || isCompatible(c, typeB))
  );

  const pair = findPair(activeChargers, typeA, typeB);

  if (!pair) {
    return {
      grade: "불가",
      gradeScore: 0,
      assigned: [],
      compatibleCount: compatibleAny.length,
      maxOutput: 0,
      backupMaxOutput: 0,
      criticalChargerIds: [],
      reason: `현재 사용 가능한 충전기로 차량 A(${typeA})와 차량 B(${typeB})를 서로 다른 충전기에 동시 배정할 수 없습니다.`,
    };
  }

  const criticalChargerIds = [];
  for (let i = 0; i < compatibleAny.length; i++) {
    const target = compatibleAny[i];
    const remaining = activeChargers.filter((c) => c.id !== target.id);
    const nextPair = findPair(remaining, typeA, typeB);

    if (!nextPair) {
      criticalChargerIds.push(target.id);
    }
  }

  const maxOutput = Math.max(pair[0].output, pair[1].output);

  if (criticalChargerIds.length > 0) {
    return {
      grade: "주의",
      gradeScore: 1,
      assigned: pair,
      compatibleCount: compatibleAny.length,
      maxOutput,
      backupMaxOutput: 0,
      criticalChargerIds,
      reason: `차량 A(${pair[0].id}번), 차량 B(${pair[1].id}번) 동시 배정 가능. 단, ${criticalChargerIds.join(", ")}번 충전기가 선점되면 동시 배정이 불가능합니다.`,
    };
  }

  return {
    grade: "여유",
    gradeScore: 2,
    assigned: pair,
    compatibleCount: compatibleAny.length,
    maxOutput,
    backupMaxOutput: maxOutput,
    criticalChargerIds: [],
    reason: `차량 A(${pair[0].id}번), 차량 B(${pair[1].id}번) 동시 배정 가능. 사용 가능 충전기 중 어느 1기가 선점돼도 대체 배정이 가능합니다.`,
  };
}

// 전체 충전소 목록 분석 및 사용자 기준별 정렬
export function recommendStations(stations, options) {
  const {
    area = "강남역",
    carCount = 1,
    typeA = "AC완속",
    typeB = "DC콤보",
    excludeRestricted = true,
    sortBy = "resilience", // "resilience" | "distance" | "output"
    excludedMap = {},
  } = options;

  const center = AREA_CENTERS[area] || null;

  const filtered = excludeRestricted
    ? stations.filter((station) => !station.limitYn)
    : stations;

  const analyzed = filtered.map((station) => {
    const excludedIds = excludedMap[station.id] || [];
    const analysis =
      carCount === 2
        ? analyzeTwoCars(station, typeA, typeB, excludedIds)
        : analyzeSingleCar(station, typeA, excludedIds);

    const distanceMeters = center
      ? calculateDistanceMeters(center.lat, center.lng, station.lat, station.lng)
      : null;

    return {
      ...station,
      distanceMeters,
      excludedIds,
      analysis,
    };
  });

  analyzed.sort((a, b) => {
    const isAvailableA = a.analysis.gradeScore > 0 ? 1 : 0;
    const isAvailableB = b.analysis.gradeScore > 0 ? 1 : 0;

    // 배정 가능한 충전소를 항상 위쪽에 배치
    if (isAvailableB !== isAvailableA) {
      return isAvailableB - isAvailableA;
    }

    // 거리 정보 없는 충전소는 거리 비교 시 맨 뒤로 배치
    const distA = a.distanceMeters !== null ? a.distanceMeters : 9999999;
    const distB = b.distanceMeters !== null ? b.distanceMeters : 9999999;

    if (sortBy === "distance") {
      if (distA !== distB) {
        return distA - distB;
      }
      if (b.analysis.gradeScore !== a.analysis.gradeScore) {
        return b.analysis.gradeScore - a.analysis.gradeScore;
      }
      return b.analysis.maxOutput - a.analysis.maxOutput;
    }

    if (sortBy === "output") {
      if (b.analysis.maxOutput !== a.analysis.maxOutput) {
        return b.analysis.maxOutput - a.analysis.maxOutput;
      }
      if (b.analysis.gradeScore !== a.analysis.gradeScore) {
        return b.analysis.gradeScore - a.analysis.gradeScore;
      }
      return distA - distB;
    }

    // 기본값(resilience): 대체 가능성 등급 → 호환 가용 수 → 가까운 거리 → 최고 출력
    if (b.analysis.gradeScore !== a.analysis.gradeScore) {
      return b.analysis.gradeScore - a.analysis.gradeScore;
    }
    if (b.analysis.compatibleCount !== a.analysis.compatibleCount) {
      return b.analysis.compatibleCount - a.analysis.compatibleCount;
    }
    if (distA !== distB) {
      return distA - distB;
    }
    return b.analysis.maxOutput - a.analysis.maxOutput;
  });

  return analyzed;
}