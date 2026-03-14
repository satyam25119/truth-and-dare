import { syncPlayers } from "./multiplayer.js";
import { db, ref, get, onValue, update } from "./firebase-config.js";

if (!window.location.pathname.includes("gameroom")) { /* skip */ } else {

const ROOM_PIN   = "2410";
const myName     = localStorage.getItem("truthDarePlayerName");

let myPlayerId   = null;
let totalPlayers = 2;
let roundNum     = 0;

// ── Player accent colours ────────────────────────────────────────
const PLAYER_COLORS = ["#ff7eb3","#7eb3ff","#7effb3","#ffb37e"];

/* ── PROMPTS ─────────────────────────────────────────────────────── */
const truthPrompts = [
    "What is the most embarrassing thing you've done in public?",
    "Who is your secret crush in this group?",
    "What's the biggest lie you've ever told your parents?",
    "What's your most embarrassing childhood memory?",
    "Have you ever cheated on a test or game?",
    "What's the weirdest dream you've ever had?",
    "What's something you did that you hoped no one saw?",
    "What's your biggest fear that almost no one knows about?",
    "Have you ever blamed someone else for something you did?",
    "What's the most childish thing you still secretly do?",
    "What's the most money you've ever spent on something stupid?",
    "Who in this room would you trust with your biggest secret?",
];
const darePrompts = [
    "Do 15 pushups right now without stopping.",
    "Sing the chorus of your favourite song out loud.",
    "Do your best impression of someone in this room.",
    "Let someone tickle you for 10 seconds without laughing.",
    "Talk in an accent for the next 2 rounds.",
    "Do a dramatic monologue about your breakfast today.",
    "Moonwalk across the room.",
    "Say the alphabet backwards as fast as you can.",
    "Hold a plank for 30 seconds.",
    "Do your best robot dance for 15 seconds.",
    "Text the last person in your contacts something funny.",
    "Speak only in questions for the next 2 minutes.",
];

syncPlayers();

/* ── Verify player ──────────────────────────────────────────────── */
get(ref(db, `rooms/${ROOM_PIN}/players`)).then((snap) => {
    const players = snap.val() || {};
    if (!Object.values(players).some(p => p.name === myName))
        window.location.href = "lobby.html";
});

/* ── Popup helpers ──────────────────────────────────────────────── */
function hideAll() {
    ["choosePopup","askerPopup","answererPopup","resultPopup"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = "none";
    });
}
function show(id) { hideAll(); const el = document.getElementById(id); if (el) el.style.display = "block"; }

/* ── Sound engine (Web Audio — no files needed) ─────────────────── */
let audioCtx = null;
function getCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}
function playTone(freq, type, dur, vol = 0.15) {
    try {
        const ctx = getCtx();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(freq * 0.5, ctx.currentTime + dur);
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        o.start(); o.stop(ctx.currentTime + dur);
    } catch(_) {}
}
function soundSpin()   { playTone(300, "sawtooth", 4.0, 0.08); }
function soundReveal() { playTone(520, "sine", 0.4); setTimeout(()=>playTone(660,"sine",0.3), 200); }
function soundDone()   { playTone(440,"sine",0.2); setTimeout(()=>playTone(550,"sine",0.2),120); setTimeout(()=>playTone(660,"sine",0.35),240); }
function soundSkip()   { playTone(200,"sawtooth",0.3,0.12); }

/* ── Score helpers ──────────────────────────────────────────────── */
function getScores() { return JSON.parse(localStorage.getItem("td_scores_"+ROOM_PIN)||"{}"); }
function setScores(s){ localStorage.setItem("td_scores_"+ROOM_PIN, JSON.stringify(s)); }
function addScore(name, delta) {
    const s = getScores(); s[name] = (s[name]||0) + delta; setScores(s); return s;
}
function renderScores(players) {
    const bar = document.getElementById("scoreBar"); if (!bar) return;
    const s   = getScores();
    bar.innerHTML = Object.entries(players).map(([key,p])=>{
        const num = parseInt(key.charAt(1)) - 1;
        const col = PLAYER_COLORS[num] || "#fff";
        const pts = s[p.name] || 0;
        return `<div class="score-chip" id="sc_${p.name}" style="border-color:${col}33; color:${col};">${p.name}: ${pts}</div>`;
    }).join("");
}
function flashScore(name) {
    const el = document.getElementById("sc_"+name);
    if (!el) return;
    el.classList.add("just-scored");
    setTimeout(()=>el.classList.remove("just-scored"), 800);
}

/* ── Player name colour ─────────────────────────────────────────── */
function colorisePlayer(key) {
    const num  = parseInt(key.charAt(1)) - 1;
    const slot = document.getElementById(`p${num+1}`);
    if (slot) {
        slot.classList.add(`p-color-${num+1}`);
    }
}

/* ── Reactions ──────────────────────────────────────────────────── */
const REACTIONS = ["🔥","😂","👏","😱","💀"];
window.sendReaction = function(emoji) {
    // Float an emoji at random position
    const el = document.createElement("div");
    el.className = "reaction-float";
    el.textContent = emoji;
    el.style.left  = (20 + Math.random() * 60) + "vw";
    el.style.bottom = "20vh";
    document.body.appendChild(el);
    el.addEventListener("animationend", () => el.remove());

    // Pop the button
    document.querySelectorAll(".reaction-btn").forEach(b => {
        if (b.textContent === emoji) {
            b.classList.add("popped");
            setTimeout(()=>b.classList.remove("popped"), 400);
        }
    });
};

/* ── Main Firebase listener ─────────────────────────────────────── */
onValue(ref(db, `rooms/${ROOM_PIN}`), (snapshot) => {
    const data = snapshot.val(); if (!data) return;
    const players = data.players || {};
    totalPlayers  = data.config?.maxPlayers || 2;

    // Update names + colours
    for (const [key, player] of Object.entries(players)) {
        const num = key.charAt(1);
        const el  = document.getElementById(`name${num}`);
        if (el) el.innerText = player.name;
        if (player.name === myName) myPlayerId = key;
        colorisePlayer(key);
    }

    renderScores(players);

    const state = data.gameState || { phase:"idle", angle:0 };
    const log   = document.getElementById("game-log");
    const rd    = document.getElementById("roundBadge");

    // Bottle animation
    const img = document.getElementById("image-to-spin");
    if (img && state.phase === "spinning") {
        img.style.transition = "transform 4s cubic-bezier(0.2,0,0.1,1)";
        img.style.transform  = `rotate(${state.angle}deg)`;
        soundSpin();
    }

    // Clear target highlights
    document.querySelectorAll(".player.is-target").forEach(el => el.classList.remove("is-target"));

    // Phase routing
    if (state.phase === "spinning") {
        if (log) log.innerText = "🍾 Bottle is spinning…";
        if (rd)  rd.innerText  = `Round ${state.round || 1}`;
        hideAll();

    } else if (state.phase === "choosing") {
        const tName = players[state.target]?.name || "?";
        if (log) log.innerText = `${tName} is choosing…`;
        // Highlight the target's slot
        const tSlot = document.getElementById(`p${state.target?.charAt(1)}`);
        if (tSlot) tSlot.classList.add("is-target");
        hideAll();
        if (myPlayerId === state.target) show("choosePopup");

    } else if (state.phase === "asking") {
        const askerName = players[state.asker]?.name  || "?";
        const tName     = players[state.target]?.name || "?";
        if (log) log.innerText = `${askerName} → ${tName}: give a ${state.choice||"challenge"}`;
        hideAll();
        if (myPlayerId === state.asker) {
            const t = document.getElementById("askerTitle");
            if (t) t.innerText = `Give ${tName} a ${state.choice||"challenge"}`;
            const ta = document.getElementById("customPrompt");
            if (ta) ta.placeholder = state.choice==="truth" ? "Write a Truth question…" : "Write a Dare challenge…";
            show("askerPopup");
        }

    } else if (state.phase === "answering") {
        const tName = players[state.target]?.name || "?";
        if (log) log.innerText = `${tName} is responding…`;
        soundReveal();
        const tSlot = document.getElementById(`p${state.target?.charAt(1)}`);
        if (tSlot) tSlot.classList.add("is-target");
        hideAll();
        if (myPlayerId === state.target) {
            const pd = document.getElementById("promptDisplay");
            if (pd) pd.innerText = state.prompt || "Answer the challenge!";
            show("answererPopup");
        }

    } else if (state.phase === "result") {
        const tName = players[state.target]?.name || "?";
        const aName = players[state.asker]?.name  || "?";
        if (log) log.innerText = state.skipped ? `${tName} skipped! (-1 point)` : `${tName} answered!`;
        soundDone();

        const rt = document.getElementById("resultTitle");
        const rx = document.getElementById("resultText");
        if (rt) rt.innerText = state.skipped
            ? `😬 ${tName} skipped the ${state.choice||""}!`
            : `${tName}'s ${state.choice||""} response`;
        if (rx) rx.innerText = state.skipped ? "(skipped — -1 point)" : (state.answer||"(no answer given)");
        show("resultPopup");

        // Score + history (only written by asker to avoid duplicates)
        if (myPlayerId === state.asker && !state._historySaved) {
            const delta = state.skipped ? -1 : 1;
            addScore(tName, delta);
            flashScore(tName);
            saveHistory({ asker:aName, target:tName, choice:state.choice||"?",
                          prompt:state.prompt||"", answer:state.answer||"",
                          skipped:!!state.skipped, date:new Date().toLocaleString() });
            update(ref(db,`rooms/${ROOM_PIN}/gameState`), { _historySaved:true });
            renderScores(players);
        }

    } else {
        // idle
        if (log) log.innerText = "🍾 Tap the bottle to spin!";
        if (rd)  rd.innerText  = roundNum ? `Round ${roundNum}` : "";
        hideAll();
    }
});

/* ── Spin ────────────────────────────────────────────────────────── */
window.spinBottle = async function() {
    const room  = await fetchRoom();
    const state = room.gameState || { phase:"idle" };
    if (state.phase !== "idle") return;

    const tNum  = Math.floor(Math.random() * totalPlayers) + 1;
    const tId   = `p${tNum}`;
    let aNum;
    do { aNum = Math.floor(Math.random() * totalPlayers) + 1; }
    while (aNum === tNum && totalPlayers > 1);
    const aId = `p${aNum}`;

    const maps = {
        2:{ p1:0,  p2:180 },
        3:{ p1:0,  p2:120,  p3:240 },
        4:{ p1:0,  p2:90,   p3:180,  p4:270 }
    };
    const prev  = (state.angle||0) % 360;
    const final = prev + 1440 + (maps[totalPlayers]?.[tId]||0);
    roundNum    = (state.round||0) + 1;

    await update(ref(db,`rooms/${ROOM_PIN}/gameState`), {
        phase:"spinning", angle:final, target:tId, asker:aId,
        choice:"", prompt:"", answer:"", _historySaved:false,
        skipped:false, round:roundNum
    });
    setTimeout(() => update(ref(db,`rooms/${ROOM_PIN}/gameState`), {phase:"choosing"}), 4200);
};

/* ── Select truth / dare ─────────────────────────────────────────── */
window.selectChoice = async function(choice) {
    await update(ref(db,`rooms/${ROOM_PIN}/gameState`), {phase:"asking", choice});
};

/* ── Random prompt (filtered by choice type) ─────────────────────── */
window.useRandom = async function() {
    const room   = await fetchRoom();
    const choice = room.gameState?.choice || "truth";
    const pool   = choice === "dare" ? darePrompts : truthPrompts;
    const el     = document.getElementById("customPrompt");
    if (el) el.value = pool[Math.floor(Math.random() * pool.length)];
};

/* ── Submit prompt ───────────────────────────────────────────────── */
window.submitPrompt = function() {
    const text = document.getElementById("customPrompt")?.value.trim();
    if (!text) return alert("Write a truth or dare first!");
    update(ref(db,`rooms/${ROOM_PIN}/gameState`), {phase:"answering", prompt:text});
    const el = document.getElementById("customPrompt"); if (el) el.value = "";
};

/* ── Submit answer ───────────────────────────────────────────────── */
window.submitAnswer = function() {
    const text = document.getElementById("answerText")?.value.trim();
    update(ref(db,`rooms/${ROOM_PIN}/gameState`), {phase:"result", answer:text||"(no answer)"});
    const el = document.getElementById("answerText"); if (el) el.value = "";
};

/* ── Skip (NEW) — target can skip at -1 point ────────────────────── */
window.skipChallenge = function() {
    if (!confirm("Skip this challenge? You'll lose 1 point!")) return;
    soundSkip();
    update(ref(db,`rooms/${ROOM_PIN}/gameState`), {phase:"result", answer:"(skipped)", skipped:true});
};

/* ── Finish turn → idle (loop) ───────────────────────────────────── */
window.finishTurn = function() {
    update(ref(db,`rooms/${ROOM_PIN}/gameState`),
        {phase:"idle", prompt:"", answer:"", choice:"", _historySaved:false, skipped:false});
};

/* ── Leave game ──────────────────────────────────────────────────── */
window.leaveGame = function() {
    if (confirm("Leave the game?")) window.location.href = "lobby.html";
};

/* ── History ─────────────────────────────────────────────────────── */
function saveHistory(entry) {
    try {
        const h = JSON.parse(localStorage.getItem("truthDareHistory")||"[]");
        h.unshift(entry); if (h.length > 50) h.pop();
        localStorage.setItem("truthDareHistory", JSON.stringify(h));
    } catch(e) {}
}

async function fetchRoom() {
    const snap = await get(ref(db,`rooms/${ROOM_PIN}`));
    return snap.val() || {};
}

} // end gameroom guard
