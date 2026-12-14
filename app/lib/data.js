// 단일 객체나 빈 값을 항상 배열로 통일
function toArray(value) {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

// "DC차데모+AC3상+DC콤보" 같은 문자열을 배열로 분리
function parseChargerTypes(typeText) {
  if (!typeText) {
    return [];
  }
  return String(typeText)
    .split("+")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

// "YYYY-MM-DD HH:mm" (한국 시각) 기준 충전 경과시간(분) 계산
export function getElapsedMinutes(startTime, nowIso) {
  if (!startTime) {
    return null;
  }

  const trimmed = String(startTime).trim();
  if (!trimmed) {
    return null;
  }

  // 시간대가 없는 문자열은 UTC 서버에서 9시간 오차가 나므로 +09:00 명시
  let isoText = trimmed.replace(" ", "T");
  if (isoText.length === 16) {
    isoText = isoText + ":00+09:00";
  } else if (isoText.length === 19) {
    isoText = isoText + "+09:00";
  }

  const startMs = new Date(isoText).getTime();
  const nowMs = nowIso ? new Date(nowIso).getTime() : Date.now();
  const diffMs = nowMs - startMs;

  if (Number.isNaN(startMs) || diffMs < 0) {
    return null;
  }

  return Math.floor(diffMs / 60000);
}

// 서울시 원본 충전기 배열을 충전소별(STAT_ID)로 통합하고 중복 충전기 제거
export function normalizeStations(rawChargers, fetchedAt) {
  const rawList = toArray(rawChargers);
  const stationMap = {};

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    const stationId = String(item.STAT_ID || "").trim();

    if (!stationId) {
      continue;
    }

    // 공공데이터 표기 불일치 보정 (STAT_LIMITYN이 N이어도 설명에 '입주민 전용' 등이 있는 경우)
    const limitDetail = String(item.STAT_LIMITDETAIL || "").trim();
    const restrictionWords = ["전용", "제한", "불가", "관계자", "입주민", "거주자", "직원"];
    const hasRestrictionText =
      limitDetail.length > 0 &&
      !limitDetail.includes("없음") &&
      !limitDetail.includes("개방") &&
      restrictionWords.some((word) => limitDetail.includes(word));
    const isRestricted = item.STAT_LIMITYN === "Y" || hasRestrictionText;

    // STAT_Y = 위도(lat), STAT_X = 경도(lng) — 서울 범위 밖 이상치(0 등)는 null 처리
    const lat = Number(item.STAT_Y);
    const lng = Number(item.STAT_X);
    const hasValidCoords = lat >= 37 && lat <= 38 && lng >= 126 && lng <= 128;

    if (!stationMap[stationId]) {
      stationMap[stationId] = {
        id: stationId,
        name: String(item.STAT_NM || "이름 없음").trim(),
        address: String(item.STAT_ADDR || "").trim(),
        lat: hasValidCoords ? lat : null,
        lng: hasValidCoords ? lng : null,
        useTime: String(item.STAT_USETIME || "정보 없음").trim(),
        parkingFree: item.STAT_PARKPAY === "N",
        limitYn: isRestricted,
        limitDetail,
        kindDetail: String(item.STAT_KINDDETAIL || "").trim(),
        chargerMap: {},
      };
    } else {
      if (isRestricted) {
        stationMap[stationId].limitYn = true;
        if (limitDetail && !stationMap[stationId].limitDetail) {
          stationMap[stationId].limitDetail = limitDetail;
        }
      }
      if (stationMap[stationId].lat === null && hasValidCoords) {
        stationMap[stationId].lat = lat;
        stationMap[stationId].lng = lng;
      }
    }

    const detailRoot = item.CHARGER_DETAILS?.CHARGER_DETAILS ?? item.CHARGER_DETAILS;
    const details = toArray(detailRoot);

    for (let j = 0; j < details.length; j++) {
      const detail = details[j];
      const chargerId = String(detail.CHARGER_ID || "").trim();

      if (!chargerId) {
        continue;
      }

      if (stationMap[stationId].chargerMap[chargerId]) {
        continue;
      }

      const status = String(detail.CHARGER_STAT || "상태미확인").trim();
      const nowStart = String(detail.NOWTSDT || "").trim();

      stationMap[stationId].chargerMap[chargerId] = {
        id: chargerId,
        rawType: String(detail.CHARGER_TYPE || "").trim(),
        types: parseChargerTypes(detail.CHARGER_TYPE),
        status,
        available: status === "사용가능",
        updatedAt: String(detail.STATUPDDT || "").trim(),
        chargingStartedAt: nowStart,
        elapsedMinutes:
          status === "충전중" ? getElapsedMinutes(nowStart, fetchedAt) : null,
        output: Number(detail.OUTPUT) || 0,
        method: String(detail.METHOD || "").trim(),
      };
    }
  }

  return Object.values(stationMap).map((station) => {
    const chargers = Object.values(station.chargerMap).sort((a, b) =>
      a.id.localeCompare(b.id)
    );

    return {
      id: station.id,
      name: station.name,
      address: station.address,
      lat: station.lat,
      lng: station.lng,
      useTime: station.useTime,
      parkingFree: station.parkingFree,
      limitYn: station.limitYn,
      limitDetail: station.limitDetail,
      kindDetail: station.kindDetail,
      totalCount: chargers.length,
      availableCount: chargers.filter((c) => c.available).length,
      chargers,
    };
  });
}