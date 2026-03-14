import { db, ref, update, onValue, remove } from "./firebase-config.js";

const ROOM_PIN = "2410";

/* WAITING ROOM ENGINE */
export function startWaitingRoom() {
    const roomRef = ref(db, `rooms/${ROOM_PIN}`);
    const myName = localStorage.getItem("truthDarePlayerName");

    onValue(roomRef, (snap) => {
        const data = snap.val();
        if (!data) return;

        const players = data.players || {};
        const maxPlayers = data.config?.maxPlayers || 2;
        const state = data.config?.state || "waiting";
        const playerCount = Object.keys(players).length;

        /* UPDATE UI */
        for (let i = 1; i <= 4; i++) {
            const nameEl = document.getElementById(`name${i}`);
            const dotEl  = document.getElementById(`dot${i}`);
            if (players[`p${i}`]) {
                if (nameEl) nameEl.innerText = players[`p${i}`].name;
                if (dotEl)  dotEl.classList.add("status-online");
            }
        }

        /* HOST TRIGGERS GAME START */
        // FIX: Ensure only the *actual* host device updates the Firebase state to prevent race conditions.
        const isLocalHost = players.p1 && players.p1.name === myName && players.p1.host;
        
        if (playerCount === maxPlayers && isLocalHost && state === "waiting") {
            update(ref(db, `rooms/${ROOM_PIN}/config`), { state: "playing" });
        }

        /* ALL DEVICES REDIRECT */
        if (state === "playing") {
            window.location.href = `gameroom-${maxPlayers}p.html`;
        }
    });
}

/* GAME ROOM PLAYER SYNC */
export function syncPlayers() {
    const roomRef = ref(db, `rooms/${ROOM_PIN}/players`);

    onValue(roomRef, (snap) => {
        const players = snap.val() || {};
        Object.keys(players).forEach((slot) => {
            const num = slot.charAt(1);
            const el = document.getElementById(`name${num}`);
            if (el) el.innerText = players[slot].name;
        });
    });
}

/* CLEANUP ROOM */
export function endGame() {
    remove(ref(db, `rooms/${ROOM_PIN}`));
}