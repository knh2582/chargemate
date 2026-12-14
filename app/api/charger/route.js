import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export async function GET(request) {
  // 1. 주소 뒤에 붙은 ?area=지역명 읽기 (없으면 광화문·덕수궁 기본값)
  const area = request.nextUrl.searchParams.get("area") || "광화문·덕수궁";
  const apiKey = process.env.SEOUL_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "서버에 SEOUL_API_KEY 환경변수가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  // 2. 한글·가운뎃점(·) 깨짐 방지를 위해 encodeURIComponent 사용
  const url = `http://openapi.seoul.go.kr:8088/${apiKey}/xml/citydata/1/5/${encodeURIComponent(area)}`;

  try {
    // 3. 매 요청마다 최신 데이터 조회 + 8초 초과 시 응답 대기 중단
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

    // 4. parseTagValue: false -> "01" 같은 충전기 ID가 숫자 1로 바뀌는 현상 방지
    const parser = new XMLParser({ parseTagValue: false });
    const parsed = parser.parse(xmlText);

    const root = parsed["SeoulRtd.citydata"] || parsed;
    const result = root?.RESULT;

    // 5. HTTP 200이어도 내부 오류 코드(INFO-000 외)가 올 수 있어 별도 검사
    if (result?.["RESULT.CODE"] && result["RESULT.CODE"] !== "INFO-000") {
      return NextResponse.json(
        { error: result["RESULT.MESSAGE"] || "서울시 API 오류 응답" },
        { status: 502 }
      );
    }

    const cityData = root?.CITYDATA;
    const rawChargers = cityData?.CHARGER_STTS?.CHARGER_STTS ?? cityData?.CHARGER_STTS ?? null;

    return NextResponse.json({
      area: cityData?.AREA_NM || area,
      fetchedAt: new Date().toISOString(),
      rawChargers,
    });
  } catch (err) {
    return NextResponse.json(
      { error: `API 요청 실패: ${err.message}` },
      { status: 500 }
    );
  }
}