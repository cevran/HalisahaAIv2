const goalkeeperMode =
    sessionStorage.getItem("goalkeeperMode") || "team";
const ITERATION_COUNT = 5000;

let currentGroupId = null;
let selectedPlayers = [];
let generatedMatch = null;
let lastTeamSignature = null;

const teamPreferences =
    JSON.parse(
        sessionStorage.getItem(
            "teamPreferences"
        ) || "{}"
    );

const matchDateTime =
    sessionStorage.getItem("matchDateTime");

const pitchName =
    sessionStorage.getItem("pitchName");

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        selectedPlayers =
            JSON.parse(
                sessionStorage.getItem(
                    "selectedPlayers"
                ) || "[]"
            );

        if (
            !selectedPlayers ||
            selectedPlayers.length < 6
        ) {
            alert(
                "Oyuncu listesi bulunamadı."
            );

            window.history.back();
            return;
        }

        document
            .getElementById(
                "regenerateBtn"
            )
            ?.addEventListener(
                "click",
                generateTeams
            );

        document
            .getElementById(
                "saveMatchBtn"
            )
            ?.addEventListener(
                "click",
                saveMatch
            );
        

        const matchDateDisplay =
            document.getElementById(
                "matchDateDisplay"
            );

        if (matchDateDisplay) {

            matchDateDisplay.innerHTML =
                `📅 ${formatMatchDate(matchDateTime)}`;

        }

        const pitchDisplay =
            document.getElementById(
                "pitchNameDisplay"
            );

        if (pitchDisplay) {

            pitchDisplay.innerHTML =
                `🏟️ ${pitchName || "-"}`;


        const params =
            new URLSearchParams(
                window.location.search
            );

        currentGroupId =
            params.get("groupId");


        }    
        await generateTeams();
    }
);


function formatMatchDate(
    dateString
) {

    if (!dateString) {
        return "-";
    }

    const date =
        new Date(dateString);

    return date.toLocaleString(
        "tr-TR",
        {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}


async function generateTeams() {

    try {

        console.log(
            "TEAM PREFERENCES",
            teamPreferences
        );

        const players =
            await loadPlayerStats(
                selectedPlayers
            );

        const result =
            buildBalancedTeams(
                players
            );

        generatedMatch =
            result;

        renderMatch(
            result
        );

    }
    catch (err) {

        console.error(err);

        alert(
            "Takımlar oluşturulamadı."
        );
    }
}

async function loadPlayerStats(ids) {

    const playerIds = ids
        .filter(x => x.startsWith("player:"))
        .map(x => x.replace("player:", ""));

    const guestIds = ids
        .filter(x => x.startsWith("guest:"))
        .map(x => x.replace("guest:", ""));

    const players = [];

    if (playerIds.length > 0) {

        const {
            data,
            error
        } = await supabaseClient
            .from(
                "player_rating_summary"
            )
            .select(`
                target_user_id,
                overall_score,
                condition_score,
                technique_score,
                attack_score,
                defense_score,
                teamplay_score,
                goalkeeper_score,
                captain_score
            `)
            .eq(
                "group_id",
                currentGroupId
            )
            .in(
                "target_user_id",
                playerIds
            );

        if (error) {
            throw error;
        }

        const profileIds =
            data.map(
                x => x.target_user_id
            );

        const {
            data: profiles,
            error: profileError
        } = await supabaseClient
            .from("profiles")
            .select(`
                id,
                full_name,
                nickname
            `)
            .in(
                "id",
                profileIds
            );

        if (profileError) {
            throw profileError;
        }

        players.push(
            ...data.map(rating => {

                const profile =
                    profiles.find(
                        p =>
                            p.id ===
                            rating.target_user_id
                    );

                return {

                    id:
                        rating.target_user_id,

                    type:
                        "player",

                    name:
                        profile?.full_name ||
                        profile?.nickname ||
                        "Oyuncu",

                    overall:
                        Number(
                            rating.overall_score || 0
                        ),

                    condition:
                        Number(
                            rating.condition_score || 0
                        ),

                    technique:
                        Number(
                            rating.technique_score || 0
                        ),

                    attack:
                        Number(
                            rating.attack_score || 0
                        ),

                    defense:
                        Number(
                            rating.defense_score || 0
                        ),

                    teamplay:
                        Number(
                            rating.teamplay_score || 0
                        ),

                    goalkeeper:
                        Number(
                            rating.goalkeeper_score || 0
                        ),

                    captain:
                        Number(
                            rating.captain_score || 0
                        )

                };

            })
        );

    }

    if (guestIds.length > 0) {

        const {
            data,
            error
        } = await supabaseClient
            .from(
                "guest_player_rating_summary"
            )
            .select(`
                target_guest_id,
                overall_score,
                condition_score,
                technique_score,
                attack_score,
                defense_score,
                teamplay_score,
                goalkeeper_score,
                captain_score
            `)
            .eq(
                "group_id",
                currentGroupId
            )
            .in(
                "target_guest_id",
                guestIds
            );

        const {
            data: guests,
            error: guestError
        } = await supabaseClient
            .from("guest_players")
            .select(`
                id,
                full_name
            `)
            .in(
                "id",
                guestIds
            );

        if (guestError) {
            throw guestError;
        }

        players.push(
            ...data.map(rating => {

                const guest =
                    guests.find(
                        g =>
                            g.id ===
                            rating.target_guest_id
                    );

                return {

                    id:
                        rating.target_guest_id,

                    type:
                        "guest",

                    name:
                        `${guest?.full_name || "Misafir"} (Misafir)`,

                    overall:
                        Number(
                            rating.overall_score || 0
                        ),

                    condition:
                        Number(
                            rating.condition_score || 0
                        ),

                    technique:
                        Number(
                            rating.technique_score || 0
                        ),

                    attack:
                        Number(
                            rating.attack_score || 0
                        ),

                    defense:
                        Number(
                            rating.defense_score || 0
                        ),

                    teamplay:
                        Number(
                            rating.teamplay_score || 0
                        ),

                    goalkeeper:
                        Number(
                            rating.goalkeeper_score || 0
                        ),

                    captain:
                        Number(
                            rating.captain_score || 0
                        )

                };

            })
        );

    }

    return players;

}

function buildBalancedTeams(players) {

    const forcedWhite = [];
    const forcedRed = [];
    const freePlayers = [];

    players.forEach(player => {

        const playerKey =
            `${player.type}:${player.id}`;

        const pref =
            teamPreferences[playerKey] || "ai";

        if (pref === "white") {

            forcedWhite.push(player);

        } else if (pref === "red") {

            forcedRed.push(player);

        } else {

            freePlayers.push(player);
        }
    });

    const whiteTargetSize =
    Math.ceil(
        players.length / 2
    );

    const redTargetSize =
        Math.floor(
            players.length / 2
        );

    if (
    forcedWhite.length > whiteTargetSize ||
    forcedRed.length > redTargetSize
) {

        throw new Error(
            "Bir takım için çok fazla sabit oyuncu seçildi."
        );
    }

    const candidates = [];

    for (
        let i = 0;
        i < ITERATION_COUNT;
        i++
    ) {

        const shuffled =
            [...freePlayers].sort(
                () => Math.random() - 0.5
            );

        const whiteTeam =
            [...forcedWhite];

        const redTeam =
            [...forcedRed];

        shuffled.forEach(player => {

            if (
                whiteTeam.length <
                whiteTargetSize
            ) {

                whiteTeam.push(
                    player
                );

            } else {

                redTeam.push(
                    player
                );
            }
        });

        const whiteStats =
            teamStats(
                whiteTeam
            );

        const redStats =
            teamStats(
                redTeam
            );

        const score =

            Math.abs(
                whiteStats.overall -
                redStats.overall
            ) * 10 +

            Math.abs(
                whiteStats.attack -
                redStats.attack
            ) * 2 +

            Math.abs(
                whiteStats.defense -
                redStats.defense
            ) * 2 +

            Math.abs(
                whiteStats.technique -
                redStats.technique
            ) * 2 +

            Math.abs(
                whiteStats.condition -
                redStats.condition
            ) +

            Math.abs(
                whiteStats.teamplay -
                redStats.teamplay
            );

        candidates.push({
            whiteTeam,
            redTeam,
            whiteStats,
            redStats,
            score
        });
    }

    candidates.sort(
        (a, b) =>
            a.score - b.score
    );

    if (!lastTeamSignature) {

        const best =
            candidates[0];

        lastTeamSignature =
            getTeamSignature(
                best.whiteTeam,
                best.redTeam
            );

        return best;
    }

    for (
        const candidate
        of candidates
    ) {

        const signature =
            getTeamSignature(
                candidate.whiteTeam,
                candidate.redTeam
            );

        if (
            signature !==
            lastTeamSignature
        ) {

            lastTeamSignature =
                signature;

            return candidate;
        }
    }

    return candidates[0];
}


function getTeamSignature(
    whiteTeam,
    redTeam
) {

    const whiteIds =
        whiteTeam
            .map(
                p => p.id
            )
            .sort()
            .join("-");

    const redIds =
        redTeam
            .map(
                p => p.id
            )
            .sort()
            .join("-");

    return [whiteIds, redIds]
        .sort()
        .join("|");
}

function teamStats(team) {

    const total =
        key =>
            team.reduce(
                (sum, player) =>
                    sum + player[key],
                0
            );

    return {

        overall:
            total(
                "overall"
            ),

        attack:
            total(
                "attack"
            ),

        defense:
            total(
                "defense"
            ),

        technique:
            total(
                "technique"
            ),

        condition:
            total(
                "condition"
            ),

        teamplay:
            total(
                "teamplay"
            )

    };
}

function getCaptain(team) {

    return [...team]
        .sort((a, b) => {

            if (
                b.captain !==
                a.captain
            ) {

                return (
                    b.captain -
                    a.captain
                );
            }

            return (
                b.overall -
                a.overall
            );

        })[0];
}

function getPositionQuota(teamSize, goalkeeperMode) {

    const fieldPlayers =
        goalkeeperMode === "team"
            ? teamSize - 1
            : teamSize;

    switch (fieldPlayers) {

        case 4:
            return { def: 2, mid: 1, att: 1 };

        case 5:
            return { def: 2, mid: 2, att: 1 };

        case 6:
            return { def: 3, mid: 2, att: 1 };

        case 7:
            return { def: 3, mid: 3, att: 1 };

        case 8:
            return { def: 4, mid: 3, att: 1 };

        case 9:
            return { def: 4, mid: 4, att: 1 };

        case 10:
            return { def: 4, mid: 4, att: 2 };

        default:
            return { def: 4, mid: 4, att: 2 };
    }
}


function buildFormation(team) {

    const available = [...team];

    const goalkeepers = [];
    const defenders = [];
    const midfielders = [];
    const attackers = [];

    if (goalkeeperMode === "team") {

        available.sort(
            (a, b) =>
                b.goalkeeper -
                a.goalkeeper
        );

        goalkeepers.push(
            available.shift()
        );
    }

    const quota =
        getPositionQuota(
            team.length,
            goalkeeperMode
        );

    const pickBest = (
        pool,
        field
    ) => {

        pool.sort(
            (a, b) =>
                b[field] -
                a[field]
        );

        return pool.shift();

    };

    for (
        let i = 0;
        i < quota.def;
        i++
    ) {

        if (!available.length) {
            break;
        }

        defenders.push(
            pickBest(
                available,
                "defense"
            )
        );
    }

    for (
        let i = 0;
        i < quota.mid;
        i++
    ) {

        if (!available.length) {
            break;
        }

        midfielders.push(
            pickBest(
                available,
                "teamplay"
            )
        );
    }

    attackers.push(
        ...available.sort(
            (a, b) =>
                b.attack -
                a.attack
        )
    );

    return {
        goalkeepers,
        defenders,
        midfielders,
        attackers
    };
}
 
function renderPitch(team, captain) {
    const formation = buildFormation(team);

    const playerCard = (player, position) => `
        <div class="player-card">
            <div class="player-name">
                ${player.id === captain.id ? "👑 " : ""}
                ${player.name}
            </div>

            <div class="player-rating">
                ⚡ ${player.overall.toFixed(1)}
            </div>

            <div class="player-position">
                ${position}
            </div>
        </div>
    `;

    let html = "";

    // FORVETLER
    if (formation.attackers.length) {

        html += `
            <div class="position-row">
                ${formation.attackers.map(
                    p => playerCard(p, "⚽ FORVET")
                ).join("")}
            </div>
        `;
    }

    // ORTA SAHALAR
    if (formation.midfielders.length) {

        html += `
            <div class="position-row">
                ${formation.midfielders.map(
                    p => playerCard(p, "⚽ ORTA SAHA")
                ).join("")}
            </div>
        `;
    }

    // DEFANSLAR
    if (formation.defenders.length) {

        html += `
            <div class="position-row">
                ${formation.defenders.map(
                    p => playerCard(p, "🛡️ DEFANS")
                ).join("")}
            </div>
        `;
    }

    // KALECİ
    if (formation.goalkeepers.length) {

        html += `
            <div class="position-row">
                ${formation.goalkeepers.map(
                    p => playerCard(p, "🥅 KALECİ")
                ).join("")}
            </div>
        `;
    }

    return html;
}


function renderMatch(result) {

    const whiteCaptain =
        getCaptain(
            result.whiteTeam
        );

    const redCaptain =
        getCaptain(
            result.redTeam
        );

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) {
            el.innerText = value;
        }
    };

    const setHtml = (id, value) => {
        const el = document.getElementById(id);
        if (el) {
            el.innerHTML = value;
        }
    };

    // Takım güçleri

    setText(
        "whitePower",
        result.whiteStats.overall.toFixed(1)
    );

    setText(
        "redPower",
        result.redStats.overall.toFixed(1)
    );

    // Kadrolar

    setHtml(
        "whitePitch",
        renderPitch(
            result.whiteTeam,
            whiteCaptain
        )
    );

    setHtml(
        "redPitch",
        renderPitch(
            result.redTeam,
            redCaptain
        )
    );

    // Analiz kutuları

    const buildStatsHtml = (
        title,
        stats
    ) => `
        <div class="analysis-box">
            <h3>${title}</h3>

            <div class="analysis-item">
                <span>⚡ Güç</span>
                <strong>${stats.overall.toFixed(1)}</strong>
            </div>

            <div class="analysis-item">
                <span>⚽ Hücum</span>
                <strong>${stats.attack.toFixed(1)}</strong>
            </div>

            <div class="analysis-item">
                <span>🛡️ Savunma</span>
                <strong>${stats.defense.toFixed(1)}</strong>
            </div>

            <div class="analysis-item">
                <span>🎯 Teknik</span>
                <strong>${stats.technique.toFixed(1)}</strong>
            </div>

            <div class="analysis-item">
                <span>🏃 Kondisyon</span>
                <strong>${stats.condition.toFixed(1)}</strong>
            </div>

            <div class="analysis-item">
                <span>🤝 Takım Oyunu</span>
                <strong>${stats.teamplay.toFixed(1)}</strong>
            </div>
        </div>
    `;

    const whiteStatsHtml =
        buildStatsHtml(
            "⚪ Beyaz Takım",
            result.whiteStats
        );

    const redStatsHtml =
        buildStatsHtml(
            "🔴 Kırmızı Takım",
            result.redStats
        );

    // PNG içindeki analizler

    setHtml(
        "whiteTeamStatsShare",
        whiteStatsHtml
    );

    setHtml(
        "redTeamStatsShare",
        redStatsHtml
    );

}


document
    .getElementById("shareMatchBtn")
    ?.addEventListener(
        "click",
        async () => {

            try {

                const area =
                    document.getElementById(
                        "shareArea"
                    );

                if (!area) {

                    alert(
                        "Paylaşım alanı bulunamadı."
                    );

                    return;
                }

              
                
                await new Promise(
                    resolve =>
                        requestAnimationFrame(
                            resolve
                        )
                );

                const dataUrl =
                    await htmlToImage.toPng(
                        area,
                        {
                            pixelRatio: 3,
                            cacheBust: true,
                            backgroundColor: "#2d8a42"
                        }
                    );


                const response =
                    await fetch(
                        dataUrl
                    );

                const blob =
                    await response.blob();

                const file =
                    new File(
                        [blob],
                        "halisaha-ai-takimlar.png",
                        {
                            type: "image/png"
                        }
                    );

                if (
                    navigator.share &&
                    navigator.canShare &&
                    navigator.canShare({
                        files: [file]
                    })
                ) {

                    await navigator.share({
                        files: [file],
                        title: "Halı Saha AI",
                        text: "⚽ Maç Kadroları"
                    });

                } else {

                    const a =
                        document.createElement(
                            "a"
                        );

                    a.href =
                        dataUrl;

                    a.download =
                        "halisaha-ai-takimlar.png";

                    document.body.appendChild(
                        a
                    );

                    a.click();

                    document.body.removeChild(
                        a
                    );
                }

            } catch (err) {

                console.error(
                    err
                );

                alert(
                    "PNG oluşturulamadı."
                );
            }
        }
    );


async function saveMatch() {

    try {

        const {
            data: { user }
        } =
            await supabaseClient.auth.getUser();

        if (!user) {
            alert("Oturum bulunamadı.");
            return;
        }

        if (!generatedMatch) {
            alert("Önce takım oluşturun.");
            return;
        }

        const title =
            `${pitchName || "Halı Saha Maçı"}`;

        const {
            data: match,
            error: matchError
        } =
            await supabaseClient
                .from("matches")
                .insert({
                    group_id: currentGroupId,
                    title,
                    pitch_name: pitchName,
                    match_date: new Date(matchDateTime).toISOString(),
                    created_by: user.id,
                    status: "planned"
                })
                .select()
                .single();

        if (matchError) {
            throw matchError;
        }

        const whiteCaptain =
            getCaptain(
                generatedMatch.whiteTeam
            );

        const redCaptain =
            getCaptain(
                generatedMatch.redTeam
            );

        const whiteFormation =
            buildFormation(
                generatedMatch.whiteTeam
            );

        const redFormation =
            buildFormation(
                generatedMatch.redTeam
            );

        const playerRows = [];

        function addPlayers(
            players,
            teamColor,
            position,
            captain
        ) {

            players.forEach(player => {
                    console.log(
                        "PLAYER OBJECT",
                        player
                    );

                    playerRows.push({

                        match_id: match.id,

                        user_id:
                            player.type === "player"
                                ? player.id
                                : null,

                        guest_id:
                            player.type === "guest"
                                ? player.id
                                : null,

                        team_color: teamColor,

                        position: position,

                        is_captain:
                            player.id === captain.id,

                        is_goalkeeper:
                            position === "GK",

                        overall_score:
                            player.overall || null,

                        captain_score:
                            player.captain || null,

                        goalkeeper_score:
                            player.goalkeeper || null

                    });

            });

        }

        addPlayers(
            whiteFormation.goalkeepers,
            "white",
            "GK",
            whiteCaptain
        );

        addPlayers(
            whiteFormation.defenders,
            "white",
            "DEF",
            whiteCaptain
        );

        addPlayers(
            whiteFormation.midfielders,
            "white",
            "MID",
            whiteCaptain
        );

        addPlayers(
            whiteFormation.attackers,
            "white",
            "ATT",
            whiteCaptain
        );

        addPlayers(
            redFormation.goalkeepers,
            "red",
            "GK",
            redCaptain
        );

        addPlayers(
            redFormation.defenders,
            "red",
            "DEF",
            redCaptain
        );

        addPlayers(
            redFormation.midfielders,
            "red",
            "MID",
            redCaptain
        );

        addPlayers(
            redFormation.attackers,
            "red",
            "ATT",
            redCaptain
        );

        console.log("PLAYER ROWS", playerRows);

        const {
            error: playerError
        } =
            await supabaseClient
                .from(
                    "match_players"
                )
                .insert(
                    playerRows
                );

        if (playerError) {
            console.error("PLAYER ERROR", playerError);
            alert(JSON.stringify(playerError));
            throw playerError;
        }

        alert(
            "✅ Maç başarıyla kaydedildi."
        );

        window.location.href =
            `match-detail.html?id=${match.id}`;

    }
    catch (err) {

        console.error(err);

        alert(
            "Maç kaydedilemedi: " +
            err.message
        );

    }
}