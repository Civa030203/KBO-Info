const express = require("express");
const axios = require("axios");
const router = express.Router();

const KBO_HEADERS = {
    "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
    "X-Requested-With": "XMLHttpRequest",
    Referer: "https://koreabaseball.com/Player/Trade.aspx",
    "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

const DEFAULT_TEAMS = [
    { value: "SS", text: "삼성" },
    { value: "OB", text: "두산" },
    { value: "HT", text: "KIA" },
    { value: "LG", text: "LG" },
    { value: "LT", text: "롯데" },
    { value: "HH", text: "한화" },
    { value: "SK", text: "SSG" },
    { value: "WO", text: "키움" },
    { value: "NC", text: "NC" },
    { value: "KT", text: "KT" },
];

// 선수 거래 현황(트랜잭션) 목록 조회
router.get("/", async (req, res) => {
    try {
        const currentYear = String(new Date().getFullYear());
        const {
            seasonId = currentYear,
            monthId = "0",
            bdSc = "0",
            teamName = "",
            searchIf = "",
            pageNo = "1",
            listCount = "20",
        } = req.query;

        const params = new URLSearchParams({
            seasonId: String(seasonId),
            monthId: String(monthId || "0"),
            bdSc: String(bdSc || "0"),
            teamName: String(teamName || ""),
            searchIf: String(searchIf || ""),
            pageNo: String(pageNo || "1"),
            listCount: String(listCount || "20"),
        });

        const response = await axios.post(
            "https://koreabaseball.com/ws/Player.asmx/GetTradeList",
            params.toString(),
            { headers: KBO_HEADERS, timeout: 10000 }
        );

        const raw = response.data;
        if (!raw || typeof raw !== "object" || raw.code !== "100") {
            return res.status(502).json({
                error: "KBO 거래 현황 데이터를 불러오지 못했습니다.",
            });
        }

        const items = (raw.rows || []).map((entry) => {
            const cols = entry.row || [];
            return {
                date: cols[0]?.Text || "",
                category: cols[1]?.Text || "",
                team: cols[2]?.Text || "",
                player: cols[3]?.Text || "",
                note: cols[4]?.Text || "",
            };
        });

        return res.json({
            totalCnt: Number(raw.totalCnt || 0),
            pageNo: Number(pageNo || 1),
            listCount: Number(listCount || 20),
            items,
        });
    } catch (error) {
        console.error("선수 거래 현황 조회 실패:", error.message);
        return res.status(500).json({ error: "Failed to fetch trade list" });
    }
});

// 연도별 팀 목록 조회 (문자중계 약칭 코드 반환)
router.get("/teams", async (req, res) => {
    try {
        const currentYear = String(new Date().getFullYear());
        const { seasonId = currentYear } = req.query;

        const params = new URLSearchParams({
            leId: "1",
            seasonId: String(seasonId),
        });

        const response = await axios.post(
            "https://koreabaseball.com/ws/Controls.asmx/GetTeamList",
            params.toString(),
            { headers: KBO_HEADERS, timeout: 10000 }
        );

        if (Array.isArray(response.data) && response.data.length > 0) {
            return res.json(response.data);
        }

        return res.json(DEFAULT_TEAMS);
    } catch (error) {
        console.error("팀 목록 조회 실패:", error.message);
        return res.json(DEFAULT_TEAMS);
    }
});

module.exports = router;
