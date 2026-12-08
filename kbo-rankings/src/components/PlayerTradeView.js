import axios from "axios";
import { useState, useEffect, useCallback } from "react";
import { teamData } from "../pages/src/teamData";
import { API_BASE_URL } from "../config/api";

const currentYear = new Date().getFullYear();
// KBO 공식 선수 거래 현황 API 지원 연도 (2017 ~ 현재)
const TRADE_YEARS = Array.from({ length: currentYear - 2017 + 1 }, (_, i) => currentYear - i);
const MONTHS = [
    { value: "0", label: "전체 월" },
    ...Array.from({ length: 12 }, (_, i) => ({
        value: String(i + 1),
        label: `${i + 1}월`,
    })),
];

// KBO 공식 Trade.aspx의 실제 bdSc 코드값 매핑 (4, 20은 KBO 측 미사용 코드)
// 💡 가이드라인:
// - 각 항목의 `description`에 원하는 부가 설명을 입력하면 검색창 아래 안내 박스에 표시됩니다.
// - 여러 줄로 작성하려면 문자열 안에 `\n`을 넣거나 템플릿 리터럴(백틱 ` `)을 사용하세요.
// - 특정 항목에서 안내 박스를 숨기고 싶다면 `description`을 빈 문자열("")로 두면 됩니다.
const TRADE_CATEGORIES = [
    {
        value: "0",
        label: "전체 항목",
        description: "선택한 연도 및 월에 발생한 모든 KBO 선수 이동 내역을 최신순으로 보여줍니다.",
    },
    {
        value: "1",
        label: "개명",
        description: "등록 선수가 법적 개명 절차를 거쳐 KBO 등록 이름을 변경한 내역입니다.",
    },
    {
        value: "2",
        label: "군보류 (군입대)",
        description: "병역 의무 이행을 위해 군보류 선수로 공시된 내역입니다.",
    },
    {
        value: "3",
        label: "군보류 자유계약선수 (군 전역)",
        description: "군 복무에서 전역해 KBO 리그에 신고된 선수입니다.",
    },
    {
        value: "5",
        label: "소속선수 추가 등록",
        description: "육성선수의 정식 선수 전환, 교체 외국인 선수 영입, 군보류 전역 선수 등록 등 소속선수에 새로 등록된 내역입니다.",
    },
    {
        value: "6",
        label: "등번호 변경",
        description: "시즌 중 또는 비시즌에 선수의 등록 등번호가 변경된 내역입니다.",
    },
    {
        value: "7",
        label: "웨이버 공시 (방출)",
        description: "시즌 중 구단이 선수와의 계약을 해지하며 방출되어 웨이버 공시된 내역입니다.",
    },
    {
        value: "8",
        label: "임의해지 (은퇴/해외 진출)",
        description: "선수의 자발적 은퇴, 해외 진출 등 구단과 합의 하에 계약을 일시 해지한 내역입니다.",
    },
    {
        value: "9",
        label: "임의해지 복귀",
        description: "임의해지 상태였던 선수가 원소속 구단으로 복귀하여 다시 등록된 내역입니다.",
    },
    {
        value: "10",
        label: "자유계약선수 (보류선수 제외)",
        description: "보류선수 명단에서 제외되어 소속팀이 없는 자유계약 선수가 된 선수 내역입니다.\n단, 매년 1월 31일에 등록되는 선수의 경우 방출자가 아닌, 육성선수로 전환된 선수들의 목록을 뜻합니다.",
    },
    {
        value: "11",
        label: "트레이드",
        description: "구단 간 합의에 의해 선수(또는 지명권/현금 포함)의 소속이 이동한 내역입니다.",
    },
    {
        value: "12",
        label: "웨이버 클레임",
        description: "타 구단이 웨이버 공시한 선수를 클레임(양수 신청)하여 영입한 내역입니다.",
    },
    {
        value: "13",
        label: "FA 계약",
        description: "FA(자유계약선수) 자격을 행사한 선수가 원소속 또는 타 구단과 신규 계약을 체결한 내역입니다.",
    },
    {
        value: "14",
        label: "FA 자격 취득",
        description: "규정 등록 일수를 채워 해당 시즌 종료 후 FA 자격을 획득한 선수 명단입니다.",
    },
    {
        value: "15",
        label: "2차 드래프트",
        description: "보호선수 명단 외 선수를 대상으로 진행되는 KBO 2차 드래프트를 통해 이적한 내역입니다.",
    },
    {
        value: "16",
        label: "FA 보상선수",
        description: "FA 이적에 따른 보상 규정으로 타 구단이 지명하여 이적한 보상선수 내역입니다.",
    },
    {
        value: "17",
        label: "해외 복귀 선수 FA 계약",
        description: "FA를 통해 해외 리그에 진출한 선수가 KBO로 복귀하면서 FA 계약을 체결한 내역입니다.",
    },
    {
        value: "18",
        label: "부상자 명단",
        description: "경기 중 또는 훈련 중 부상으로 인해 일정 기간 부상자 명단(IL)에 등재된 내역입니다.",
    },
    {
        value: "19",
        label: "경조휴가",
        description: "경조사 사유로 엔트리에서 일시 말소되어 경조휴가를 사용한 내역입니다.",
    },
    {
        value: "21",
        label: "치료, 재활명단",
        description: "장기 부상 및 수술 등으로 인해 치료·재활명단에 등재된 내역입니다.",
    },
    {
        value: "22",
        label: "참가활동 정지 (제한 명단)",
        description: "품위손상행위 또는 규정 위반 등으로 인해 KBO 참가활동이 정지된 내역입니다.",
    },
    {
        value: "23",
        label: "재활 외국인 선수",
        description: "부상 중인 외국인 선수가 재활선수 명단에 등재되어 대체 외국인 선수 영입 대상이 된 내역입니다.",
    },
    {
        value: "24",
        label: "자유계약선수 중 참가활동 정지",
        description: "자유계약선수 신분 상태에서 품위손상행위 또는 규정 위반 등으로 인해 참가활동 정지 조치를 받은 내역입니다.",
    },
];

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

const LIST_COUNT = 20;

// 구분 텍스트에 따른 배지 스타일
function getCategoryBadgeStyle(category = "") {
    if (category.includes("FA")) {
        return "bg-indigo-500/15 text-indigo-300 border-indigo-500/30";
    }
    if (category.includes("트레이드")) {
        return "bg-sky-500/15 text-sky-300 border-sky-500/30";
    }
    if (
        category.includes("웨이버") ||
        (category.includes("임의해지") && !category.includes("복귀")) ||
        category.includes("참가활동") ||
        (category.includes("자유계약") && !category.includes("군보류"))
    ) {
        return "bg-rose-500/15 text-rose-300 border-rose-500/30";
    }
    if (
        category.includes("부상") ||
        category.includes("재활") ||
        category.includes("치료") ||
        category.includes("경조")
    ) {
        return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    }
    if (
        category.includes("등록") ||
        category.includes("복귀") ||
        category.includes("드래프트") ||
        category.includes("군보류 자유계약")
    ) {
        return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    }
    return "bg-gray-700/50 text-gray-300 border-gray-600/50";
}

// teamData의 mainColor("[#074ca1]")에서 실제 HEX 추출
function extractHexColor(colorStr) {
    if (!colorStr) return null;
    const match = colorStr.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})/);
    return match ? `#${match[1]}` : null;
}

export default function PlayerTradeView() {
    const [seasonId, setSeasonId] = useState(String(currentYear));
    const [monthId, setMonthId] = useState("0");
    const [bdSc, setBdSc] = useState("0");
    const [teamName, setTeamName] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [searchIf, setSearchIf] = useState("");
    const [pageNo, setPageNo] = useState(1);

    const [teams, setTeams] = useState(DEFAULT_TEAMS);
    const [items, setItems] = useState([]);
    const [totalCnt, setTotalCnt] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState("");

    // 연도 변경 시 해당 시즌 팀 목록(문자중계 약칭 포함) 조회
    useEffect(() => {
        let cancelled = false;
        axios
            .get(`${API_BASE_URL}/api/trade/teams`, { params: { seasonId } })
            .then((res) => {
                if (!cancelled && Array.isArray(res.data) && res.data.length > 0) {
                    setTeams(res.data);
                }
            })
            .catch(() => {
                if (!cancelled) setTeams(DEFAULT_TEAMS);
            });
        return () => {
            cancelled = true;
        };
    }, [seasonId]);

    // 선수 거래 현황 조회
    const fetchTradeList = useCallback(() => {
        setIsLoading(true);
        setErrorMsg("");

        axios
            .get(`${API_BASE_URL}/api/trade`, {
                params: {
                    seasonId,
                    monthId,
                    bdSc,
                    teamName,
                    searchIf,
                    pageNo,
                    listCount: LIST_COUNT,
                },
            })
            .then((res) => {
                setItems(res.data?.items || []);
                setTotalCnt(Number(res.data?.totalCnt || 0));
            })
            .catch((err) => {
                console.error("선수 거래 현황 조회 실패:", err);
                setItems([]);
                setTotalCnt(0);
                setErrorMsg("선수 거래 현황 데이터를 불러오는 중 오류가 발생했습니다.");
            })
            .finally(() => {
                setIsLoading(false);
            });
    }, [seasonId, monthId, bdSc, teamName, searchIf, pageNo]);

    useEffect(() => {
        fetchTradeList();
    }, [fetchTradeList]);

    const handleSeasonChange = (e) => {
        setSeasonId(e.target.value);
        setTeamName("");
        setPageNo(1);
    };

    const handleMonthChange = (e) => {
        setMonthId(e.target.value);
        setPageNo(1);
    };

    const handleCategoryChange = (e) => {
        setBdSc(e.target.value);
        setPageNo(1);
    };

    const handleTeamChange = (e) => {
        setTeamName(e.target.value);
        setPageNo(1);
    };

    const handleSearchSubmit = (e) => {
        if (e) e.preventDefault();
        setSearchIf(searchInput.trim());
        setPageNo(1);
    };

    const handleResetFilters = () => {
        setSeasonId(String(currentYear));
        setMonthId("0");
        setBdSc("0");
        setTeamName("");
        setSearchInput("");
        setSearchIf("");
        setPageNo(1);
    };

    const getTeamIconUrl = (teamKey, year) => {
        const style = teamData[teamKey];
        if (!style?.icon) return "";
        return style.icon.replace(/\/ci\/\d{4}\//, `/ci/${year}/`);
    };

    const handleTeamIconError = (e, teamKey) => {
        const fallbackSrc = teamData[teamKey]?.icon;
        if (fallbackSrc && e.target.src !== fallbackSrc) {
            e.target.src = fallbackSrc;
        } else {
            e.target.style.display = "none";
        }
    };

    // 페이지네이션 계산 (10개 블록 단위)
    const totalPages = Math.max(1, Math.ceil(totalCnt / LIST_COUNT));
    const blockStart = Math.floor((pageNo - 1) / 10) * 10 + 1;
    const blockEnd = Math.min(totalPages, blockStart + 9);
    const pageNumbers = Array.from(
        { length: blockEnd - blockStart + 1 },
        (_, i) => blockStart + i
    );
    const startItemIdx = totalCnt === 0 ? 0 : (pageNo - 1) * LIST_COUNT + 1;
    const endItemIdx = Math.min(pageNo * LIST_COUNT, totalCnt);

    const hasActiveFilter =
        seasonId !== String(currentYear) ||
        monthId !== "0" ||
        bdSc !== "0" ||
        teamName !== "" ||
        searchIf !== "";

    const selectedCategoryInfo = TRADE_CATEGORIES.find((cat) => cat.value === bdSc);

    return (
        <div>
            {/* 헤더 영역 */}
            <div className="max-w-5xl mx-auto px-4 mt-8">
                <div className="text-center mb-6">
                    <h1 className="text-3xl font-extrabold text-white tracking-tight sm:text-4xl">
                        📋 KBO 선수 거래 현황
                    </h1>
                    <p className="mt-2 text-sm text-gray-400">
                        연도, 월, 거래 유형, 구단별로 KBO 선수 이동(트랜잭션) 내역을 확인하세요.
                    </p>
                </div>

                {/* 상단 중앙 검색 필터 카드 */}
                <form
                    onSubmit={handleSearchSubmit}
                    className="bg-gray-900/90 border border-gray-700/80 rounded-2xl p-4 sm:p-5 shadow-2xl backdrop-blur-sm"
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {/* 1. 연도 (seasonId) */}
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-gray-400 px-1">
                                연도
                            </label>
                            <select
                                value={seasonId}
                                onChange={handleSeasonChange}
                                className="w-full px-3.5 py-2.5 bg-gray-800/90 border border-gray-700 rounded-xl text-sm text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition cursor-pointer"
                            >
                                {TRADE_YEARS.map((yr) => (
                                    <option key={yr} value={String(yr)} className="bg-gray-900 text-white">
                                        {yr}년
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* 2. 월 (monthId) */}
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-gray-400 px-1">
                                월
                            </label>
                            <select
                                value={monthId}
                                onChange={handleMonthChange}
                                className="w-full px-3.5 py-2.5 bg-gray-800/90 border border-gray-700 rounded-xl text-sm text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition cursor-pointer"
                            >
                                {MONTHS.map((m) => (
                                    <option key={m.value} value={m.value} className="bg-gray-900 text-white">
                                        {m.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* 3. 검색 내용 (bdSc) */}
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-gray-400 px-1">
                                검색 내용
                            </label>
                            <select
                                value={bdSc}
                                onChange={handleCategoryChange}
                                className="w-full px-3.5 py-2.5 bg-gray-800/90 border border-gray-700 rounded-xl text-sm text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition cursor-pointer"
                            >
                                {TRADE_CATEGORIES.map((cat) => (
                                    <option key={cat.value} value={cat.value} className="bg-gray-900 text-white">
                                        {cat.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* 4. 팀 (teamName - 문자중계 약칭 코드) */}
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-gray-400 px-1">
                                팀
                            </label>
                            <select
                                value={teamName}
                                onChange={handleTeamChange}
                                className="w-full px-3.5 py-2.5 bg-gray-800/90 border border-gray-700 rounded-xl text-sm text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition cursor-pointer"
                            >
                                <option value="" className="bg-gray-900 text-white">
                                    전체 팀
                                </option>
                                {teams.map((t) => (
                                    <option key={t.value} value={t.value} className="bg-gray-900 text-white">
                                        {t.text} ({t.value})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* 5. 검색어 (searchIf) + 검색/초기화 버튼 */}
                    <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <div className="relative flex-1 flex items-center bg-gray-800/90 border border-gray-700 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="선수명 또는 비고 내용을 입력하세요 (예: 구자욱, 트레이드...)"
                                className="w-full px-4 py-2.5 bg-transparent text-white placeholder-gray-500 outline-none text-sm"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchInput("");
                                        if (searchIf !== "") {
                                            setSearchIf("");
                                            setPageNo(1);
                                        }
                                    }}
                                    className="mr-2 text-gray-400 hover:text-white p-1 rounded-full hover:bg-gray-700 transition"
                                    title="검색어 지우기"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="flex-1 sm:flex-none px-6 py-2.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white rounded-xl font-semibold text-sm transition shadow-md disabled:opacity-60"
                            >
                                검색
                            </button>
                            {hasActiveFilter && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 rounded-xl font-medium text-sm transition"
                                >
                                    초기화
                                </button>
                            )}
                        </div>
                    </div>

                    {/* 선택한 검색 내용에 대한 부가 설명 박스 */}
                    {selectedCategoryInfo?.description && (
                        <div className="mt-3 px-3.5 py-2.5 bg-gray-800/50 border border-gray-700/60 rounded-xl flex items-start gap-2.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30 flex-shrink-0 mt-0.5">
                                {selectedCategoryInfo.label}
                            </span>
                            <p className="text-xs text-gray-400 leading-relaxed whitespace-pre-line">
                                {selectedCategoryInfo.description}
                            </p>
                        </div>
                    )}
                </form>
            </div>

            {/* 거래 현황 테이블 영역 */}
            <div className="max-w-5xl mx-auto px-4 mt-8">
                <div className="flex items-center justify-between mb-3 px-1">
                    <div className="text-sm text-gray-400">
                        총 <span className="text-blue-400 font-bold">{totalCnt.toLocaleString()}</span>건의 이동 내역
                    </div>
                    <div className="text-xs text-gray-500">
                        {seasonId}년 {monthId === "0" ? "전체" : `${monthId}월`} 기준
                    </div>
                </div>

                <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
                            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-sm">선수 거래 현황을 불러오는 중입니다...</span>
                        </div>
                    ) : errorMsg ? (
                        <div className="text-center py-16 px-4">
                            <p className="text-rose-400 font-medium">{errorMsg}</p>
                            <button
                                onClick={fetchTradeList}
                                className="mt-4 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-sm text-gray-200 rounded-xl border border-gray-700 transition"
                            >
                                다시 시도
                            </button>
                        </div>
                    ) : items.length === 0 ? (
                        <div className="text-center py-20 px-4">
                            <p className="text-lg text-gray-400 font-medium">
                                조건에 맞는 선수 거래 현황이 없습니다.
                            </p>
                            <p className="text-sm text-gray-500 mt-1">
                                연도, 월, 검색 내용 또는 검색어를 변경해 보세요.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-gray-800 bg-gray-900/80 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                                            <th className="py-3.5 px-4 whitespace-nowrap w-32">날짜</th>
                                            <th className="py-3.5 px-4 whitespace-nowrap w-48">항목</th>
                                            <th className="py-3.5 px-4 whitespace-nowrap w-28 text-center">팀</th>
                                            <th className="py-3.5 px-4 whitespace-nowrap w-44">선수</th>
                                            <th className="py-3.5 px-4">비고</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-800/70 text-sm">
                                        {items.map((item, idx) => {
                                            const teamKey = item.team;
                                            const teamIcon = getTeamIconUrl(teamKey, seasonId);
                                            const hexColor = extractHexColor(teamData[teamKey]?.mainColor);

                                            return (
                                                <tr
                                                    key={`${item.date}-${item.player}-${idx}`}
                                                    className="hover:bg-gray-800/40 transition-colors"
                                                >
                                                    {/* 날짜 */}
                                                    <td className="py-3.5 px-4 text-gray-300 font-mono text-xs sm:text-sm whitespace-nowrap">
                                                        {item.date}
                                                    </td>

                                                    {/* 항목 */}
                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${getCategoryBadgeStyle(
                                                                item.category
                                                            )}`}
                                                        >
                                                            {item.category}
                                                        </span>
                                                    </td>

                                                    {/* 팀 */}
                                                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                                        <span
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-white shadow-sm border border-white/10"
                                                            style={{
                                                                backgroundColor: hexColor || "#374151",
                                                            }}
                                                        >
                                                            {teamIcon && (
                                                                <img
                                                                    src={teamIcon}
                                                                    alt=""
                                                                    className="w-3.5 h-3.5 object-contain filter drop-shadow"
                                                                    onError={(e) => handleTeamIconError(e, teamKey)}
                                                                />
                                                            )}
                                                            {item.team || "-"}
                                                        </span>
                                                    </td>

                                                    {/* 선수 */}
                                                    <td className="py-3.5 px-4 font-semibold text-white whitespace-nowrap">
                                                        {item.player || "-"}
                                                    </td>

                                                    {/* 비고 */}
                                                    <td className="py-3.5 px-4 text-gray-300 text-xs sm:text-sm leading-relaxed">
                                                        {item.note ? (
                                                            item.note
                                                        ) : (
                                                            <span className="text-gray-600">-</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* 페이지네이션 바 */}
                            <div className="flex items-center justify-between flex-wrap gap-4 px-5 py-4 border-t border-gray-800/80 bg-gray-900/40 text-xs text-gray-400">
                                <div>
                                    총 <span className="text-white font-semibold">{totalCnt.toLocaleString()}</span>건 중{" "}
                                    <span className="text-white font-semibold">{startItemIdx}</span> -{" "}
                                    <span className="text-white font-semibold">{endItemIdx}</span>건 표시
                                </div>

                                {totalPages > 1 && (
                                    <div className="flex items-center gap-1 flex-wrap">
                                        <button
                                            onClick={() => setPageNo(1)}
                                            disabled={pageNo === 1}
                                            className="px-2 py-1 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-700 transition"
                                            title="첫 페이지"
                                        >
                                            «
                                        </button>
                                        <button
                                            onClick={() => setPageNo((p) => Math.max(1, p - 1))}
                                            disabled={pageNo === 1}
                                            className="px-2.5 py-1 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-700 transition"
                                        >
                                            이전
                                        </button>

                                        {pageNumbers.map((num) => (
                                            <button
                                                key={num}
                                                onClick={() => setPageNo(num)}
                                                className={`min-w-[28px] h-7 px-1.5 rounded-lg font-bold transition ${pageNo === num
                                                    ? "bg-blue-600 text-white shadow"
                                                    : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
                                                    }`}
                                            >
                                                {num}
                                            </button>
                                        ))}

                                        <button
                                            onClick={() => setPageNo((p) => Math.min(totalPages, p + 1))}
                                            disabled={pageNo === totalPages}
                                            className="px-2.5 py-1 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-700 transition"
                                        >
                                            다음
                                        </button>
                                        <button
                                            onClick={() => setPageNo(totalPages)}
                                            disabled={pageNo === totalPages}
                                            className="px-2 py-1 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-700 transition"
                                            title="마지막 페이지"
                                        >
                                            »
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
