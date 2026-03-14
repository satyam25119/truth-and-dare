import { db, ref, set, update, get } from "./firebase-config.js";
import { startWaitingRoom } from "./multiplayer.js";

const ROOM_PIN = "2410";

// Start waiting room only if on a waiting page
if (window.location.pathname.includes("waitingroom")) {
    startWaitingRoom();
}

/* CREATE ROOM */
window.createRoom = async function(count) {
    const playerName = localStorage.getItem("truthDarePlayerName");

    if (!playerName) {
        alert("Please enter your name first.");
        return;
    }

    try {
        await set(ref(db, `rooms/${ROOM_PIN}`), {
            config: {
                maxPlayers: count,
                state: "waiting"
            },
            players: {
                p1: {
                    name: playerName,
                    online: true,
                    host: true
                }
            },
            // Reset gameState so a new game always starts fresh
            gameState: {
                phase: "idle",
                angle: 0,
                prompt: ""
            }
        });

        // FIX: Removed onDisconnect().remove() here.
        // Page navigation drops the connection temporarily, which was
        // causing the host to be deleted immediately upon redirect.

        window.location.href = `waitingroom-${count}p.html`;

    } catch (err) {
        console.error("Failed to create room:", err);
        alert("Could not create room. Check your internet connection.");
    }
};

/* JOIN ROOM */
window.joinRoomPrompt = async function() {
    const pin = prompt("Enter 4-digit room PIN:");
    if (!pin) return;

    if (pin.trim() !== ROOM_PIN) {
        alert("Incorrect PIN. Try again.");
        return;
    }

    const playerName = localStorage.getItem("truthDarePlayerName");
    if (!playerName) {
        alert("Please enter your name first.");
        return;
    }

    try {
        const roomRef = ref(db, `rooms/${ROOM_PIN}`);
        const snap = await get(roomRef);

        if (!snap.exists()) {
            alert("Room not found. Ask the host to create a game first.");
            return;
        }

        const room = snap.val();
        const players = room.players || {};
        const playerCount = Object.keys(players).length;
        const maxPlayers = room.config.maxPlayers;

        if (playerCount >= maxPlayers) {
            alert("Room is full!");
            return;
        }

        // Check if this player name is already in the room (rejoining)
        const existingSlot = Object.entries(players).find(([, p]) => p.name === playerName);
        let newSlot;

        if (existingSlot) {
            newSlot = existingSlot[0];
        } else {
            newSlot = `p${playerCount + 1}`;
        }

        await update(ref(db, `rooms/${ROOM_PIN}/players/${newSlot}`), {
            name: playerName,
            online: true
        });

        // FIX: Removed onDisconnect().remove() here as well for the same reason.

        window.location.href = `waitingroom-${maxPlayers}p.html`;

    } catch (err) {
        console.error("Failed to join room:", err);
        alert("Could not join room. Check your internet connection.");
    }
};

// FIX: Completely removed the duplicate duplicate onValue listener here.
// multiplayer.js handles the UI updates and redirection perfectly.