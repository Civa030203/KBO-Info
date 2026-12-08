const express = require("express");
const { naverAxios } = require("./naverClient");

const router = express.Router();

const ASC_DEFAULT_STATS = ["pitcherEra", "pitcherWhip"];
const RATIO_STATS = ["hitterHra", "hitterOps", "pitcherEra", "pitcherWhip"];

// 이닝 문자열("180 2/3", "1/3", "50" 등)을 숫자로 변환
function parseInningValue(val) {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") return Number.isNaN(val) ? null : val;

  const str = String(val).trim();
  if (!str) return null;

  const parts = str.split(" ");
  let total = 0;
  for (const part of parts) {
    if (part.includes("/")) {
      const [num, den] = part.split("/").map(Number);
      if (!Number.isNaN(num) && !Number.isNaN(den) && den !== 0) {
        total += num / den;
      }
    } else {
      const n = Number(part);
      if (!Number.isNaN(n)) total += n;
    }
  }
  return total;
}

function getNumericStatValue(player, statKey) {
  const raw = player?.[statKey];
  if (raw === null || raw === undefined || raw === "") return null;
  if (statKey === "pitcherInning") {
    return parseInningValue(raw);
  }
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
}

function compareByStat(a, b, statKey, direction) {
  const valA = getNumericStatValue(a, statKey);
  const valB = getNumericStatValue(b, statKey);

  if (valA === null && valB === null) return 0;
  if (valA === null) return 1;
  if (valB === null) return -1;

  return direction === "asc" ? valA - valB : valB - valA;
}

router.get("/", async (req, res) => {
  try {
    const season = req.query.season || new Date().getFullYear();
    const limit = Number(req.query.limit) || 30;
    const playerType = req.query.playerType ? req.query.playerType.toUpperCase() : "HITTER"; // HITTER | PITCHER
    const defaultStat = playerType === "PITCHER" ? "pitcherEra" : "hitterHra";
    const sortBy = req.query.stat || defaultStat;
    const defaultDirection = ASC_DEFAULT_STATS.includes(sortBy) ? "asc" : "desc";
    const sortDirection = req.query.direction === "asc" || req.query.direction === "desc"
      ? req.query.direction
      : defaultDirection;
    const team = req.query.team && req.query.team !== "ALL" ? String(req.query.team) : "";

    // 항상 기본(우수 기록) 정렬로 시즌 전체 선수 목록을 조회하여 리그 전체 순위와 팀 목록을 확보 (네이버 API 최대 pageSize=500)
    const url = `https://api-gw.sports.naver.com/statistics/categories/kbo/seasons/${season}/players?sortField=${sortBy}&sortDirection=${defaultDirection}&playerType=${playerType}&gameType=REGULAR_SEASON&pageSize=500`;
    const response = await naverAxios.get(url);
    const rawPlayers = response.data?.result?.seasonPlayerStats || [];

    const isRatioStat = RATIO_STATS.includes(sortBy);

    // 해당 시즌에 존재하는 팀 목록 추출 (가나다/알파벳 순 정렬로 순서 고정)
    const teams = Array.from(
      new Set(
        rawPlayers
          .map((p) => p.teamShortName || p.teamName)
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, "ko"));

    // 리그 전체 순위 부여 (팀 필터링 후에도 리그 전체 순위 유지)
    const rankedPlayers = rawPlayers.map((player, index) => ({
      ...player,
      ranking: isRatioStat ? player.ranking : (player.ranking ?? index + 1),
    }));

    // 요청한 정렬 방향이 기본 방향과 다를 경우 정렬 처리
    let sortedPlayers = rankedPlayers;
    if (sortDirection !== defaultDirection) {
      if (isRatioStat) {
        // 비율 스탯은 규정 충족/미달 그룹 경계를 유지하면서 각 그룹 내부를 요청 방향으로 정렬
        const qualified = rankedPlayers
          .filter((p) => p.ranking !== null && p.ranking !== undefined)
          .sort((a, b) => compareByStat(a, b, sortBy, sortDirection));
        const unqualified = rankedPlayers
          .filter((p) => p.ranking === null || p.ranking === undefined)
          .sort((a, b) => compareByStat(a, b, sortBy, sortDirection));
        sortedPlayers = [...qualified, ...unqualified];
      } else {
        sortedPlayers = [...rankedPlayers].sort((a, b) =>
          compareByStat(a, b, sortBy, sortDirection)
        );
      }
    }

    // 팀 필터링: 특정 팀 선택 시 해당 팀 전체 선수 반환, 전체 선택 시 limit 적용
    const players = team
      ? sortedPlayers.filter((p) => (p.teamShortName || p.teamName) === team)
      : sortedPlayers.slice(0, limit);

    return res.json({
      code: 200,
      success: true,
      result: {
        players,
        topPlayers: players, // 이전 호환성 유지
        teams,
        [playerType === "HITTER" ? "hitters" : "pitchers"]: players,
      },
    });
  } catch (error) {
    console.error("Player Rankings fetch error:", error.message);
    return res.status(500).json({
      code: 500,
      success: false,
      error: "Failed to fetch player rankings",
    });
  }
});

module.exports = router;
