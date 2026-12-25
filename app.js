const cfg = window.NOHOM5_CONFIG;
let room = null;
let camEnabled = false;
let micEnabled = false;

const statusEl = document.getElementById("status");
const videosEl = document.getElementById("videos");
const loginBox = document.getElementById("loginBox");
const roomControls = document.getElementById("roomControls");
const userBadge = document.getElementById("userBadge");
const userBadgeText = document.getElementById("userBadgeText");
const camBtn = document.getElementById("camBtn");
const micBtn = document.getElementById("micBtn");

function setStatus(msg) {
  statusEl.textContent = msg;
}

function getParticipantLabel(identity) {
  const acc = cfg.USER_ACCOUNTS[identity];
  if (!acc) return identity;
  return `${acc.name} (${acc.role === "admin" ? "مدیر" : "عضو"})`;
}

function attachTrack(track, participantIdentity) {
  const id = `${participantIdentity}-${track.sid}`;
  if (document.getElementById(id)) return;

  const el = track.attach();
  if (track.kind === "video") {
    const tile = document.createElement("div");
    tile.className = "video-tile";
    tile.id = id;

    el.playsInline = true;
    el.autoplay = true;

    const label = document.createElement("div");
    label.className = "video-label";
    label.textContent = getParticipantLabel(participantIdentity);

    tile.appendChild(el);
    tile.appendChild(label);
    videosEl.appendChild(tile);
  } else if (track.kind === "audio") {
    el.id = id;
    document.body.appendChild(el);
  }
}

function detachTrack(track, participantIdentity) {
  const el = document.getElementById(`${participantIdentity}-${track.sid}`);
  if (el) el.remove();
}

async function fetchLiveKitToken(username, password) {
  const res = await fetch(cfg.LIVEKIT_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      password,
      roomId: cfg.DEFAULT_ROOM
    })
  });

  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(data.error || "خطا در دریافت توکن");
  }
  return data;
}

function resetMediaButtons() {
  camEnabled = false;
  micEnabled = false;
  camBtn.classList.add("off");
  micBtn.classList.add("off");
  camBtn.textContent = "روشن کردن وب‌کم";
  micBtn.textContent = "روشن کردن میکروفون";
}

async function connectRoomMedia(username, password) {
  setStatus("در حال دریافت توکن...");
  const auth = await fetchLiveKitToken(username, password);

  const LK = window.LivekitClient;
  room = new LK.Room({ adaptiveStream: true, dynacast: true });

  room.on(LK.RoomEvent.TrackSubscribed, (track, _pub, participant) => {
    attachTrack(track, participant.identity);
  });

  room.on(LK.RoomEvent.TrackUnsubscribed, (track, _pub, participant) => {
    detachTrack(track, participant.identity);
  });

  room.on(LK.RoomEvent.Disconnected, () => {
    setStatus("از کلاس خارج شدید");
    videosEl.innerHTML = "";
    loginBox.style.display = "grid";
    roomControls.style.display = "none";
    userBadge.style.display = "none";
    resetMediaButtons();
  });

  setStatus("در حال اتصال به اتاق...");
  await room.connect(cfg.LIVEKIT_URL, auth.token);

  loginBox.style.display = "none";
  roomControls.style.display = "flex";
  userBadge.style.display = "inline-flex";
  userBadgeText.textContent = `${auth.name} (${auth.role === "admin" ? "مدیر" : "عضو"})`;
  resetMediaButtons();
  setStatus("متصل شد؛ برای تصویر و صدا دکمه‌ها را بزن");
}

async function signInByUsername() {
  const username = document.getElementById("username").value.trim().toLowerCase();
  const password = document.getElementById("password").value.trim();
  const localAcc = cfg.USER_ACCOUNTS[username];

  if (!localAcc || localAcc.pass !== password) {
    setStatus("نام کاربری یا رمز ۵ رقمی اشتباه است");
    return;
  }

  try {
    await connectRoomMedia(username, password);
  } catch (err) {
    setStatus("خطا: " + err.message);
  }
}

async function toggleCam() {
  if (!room) return;
  camEnabled = !camEnabled;
  await room.localParticipant.setCameraEnabled(camEnabled);

  if (camEnabled) {
    room.localParticipant.videoTrackPublications.forEach((pub) => {
      if (pub.track) attachTrack(pub.track, room.localParticipant.identity);
    });
    camBtn.classList.remove("off");
    camBtn.textContent = "خاموش کردن وب‌کم";
    setStatus("وب‌کم روشن است");
  } else {
    room.localParticipant.videoTrackPublications.forEach((pub) => {
      if (pub.track) detachTrack(pub.track, room.localParticipant.identity);
    });
    camBtn.classList.add("off");
    camBtn.textContent = "روشن کردن وب‌کم";
    setStatus("وب‌کم خاموش شد");
  }
}

async function toggleMic() {
  if (!room) return;
  micEnabled = !micEnabled;
  await room.localParticipant.setMicrophoneEnabled(micEnabled);
  micBtn.classList.toggle("off", !micEnabled);
  micBtn.textContent = micEnabled ? "خاموش کردن میکروفون" : "روشن کردن میکروفون";
  setStatus(micEnabled ? "میکروفون روشن است" : "میکروفون خاموش شد");
}

async function leaveRoom() {
  if (room) {
    await room.disconnect();
    room = null;
  }
}

document.getElementById("loginBtn").addEventListener("click", signInByUsername);
camBtn.addEventListener("click", toggleCam);
micBtn.addEventListener("click", toggleMic);
document.getElementById("leaveBtn").addEventListener("click", leaveRoom);



