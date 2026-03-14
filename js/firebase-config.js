import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";

import {
getDatabase,
ref,
set,
update,
onValue,
get,
onDisconnect,
remove
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

const firebaseConfig = {
apiKey: "AIzaSyACeJT7Jcqe4ql8CXMVxWgDgiZZpKS2Cf0",
authDomain: "web-game-2410.firebaseapp.com",
databaseURL: "https://web-game-2410-default-rtdb.asia-southeast1.firebasedatabase.app",
projectId: "web-game-2410",
storageBucket: "web-game-2410.firebasestorage.app",
messagingSenderId: "762830676771",
appId: "1:762830676771:web:30982ab2add0b6acada296"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

export { db, ref, set, update, onValue, get, onDisconnect, remove };
// onDisconnect is handled per-page in app.js / game.js where ROOM_PIN and player slot are known