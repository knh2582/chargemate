import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import { normalizeStations } from "../../lib/data";

export async function GET(request) {
  const area = request.nextUrl.searchParams.get("area") || "광화문·덕수궁";
  const apiKey = process.env.SEOUL_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "서버에 SEOUL_API_KEY 환경변수가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  const url = `http://openapi.seoul.go.kr:8088/${apiKey}/xml/citydata/1/5/${encodeURIComponent(area)}`;

  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `서울시 API HTTP 오류 (${response.status})` },
        { status: 502 }
      );
    }

    const xmlText = await response.text();
    const parser = new XMLParser({ parseTagValue: false });
    const parsed = parser.parse(xmlText);

    const root = parsed["SeoulRtd.citydata"] || parsed;
    const result = root?.RESULT;

    if (result?.["RESULT.CODE"] && result["RESULT.CODE"] !== "INFO-000") {
      return NextResponse.json(
        { error: result["RESULT.MESSAGE"] || "서울시 API 오류 응답" },
        { status: 502 }
      );
    }

    const cityData = root?.CITYDATA;
    const rawChargers =
      cityData?.CHARGER_STTS?.CHARGER_STTS ?? cityData?.CHARGER_STTS ?? null;
    const fetchedAt = new Date().toISOString();

    const rawCount = Array.isArray(rawChargers)
      ? rawChargers.length
      : rawChargers
        ? 1
        : 0;
    const stations = normalizeStations(rawChargers, fetchedAt);

    return NextResponse.json({
      area: cityData?.AREA_NM || area,
      fetchedAt,
      rawCount,
      stationCount: stations.length,
      stations,
    });
  } catch (err) {
    return NextResponse.json(
      { error: `API 요청 실패: ${err.message}` },
      { status: 500 }
    );
  }
}