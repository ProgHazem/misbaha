// Hidden page that plays the azan for the background worker (service workers can't play audio).
const audio = new Audio();
const ended = () => chrome.runtime.sendMessage({ type: "azan-ended" });
audio.addEventListener("ended", ended);
audio.addEventListener("error", ended);

function play(src) {
  audio.src = src;
  audio.currentTime = 0;
  audio.play().catch(ended);
}

const first = decodeURIComponent(location.hash.slice(1));
if (first) play(first);

chrome.runtime.onMessage.addListener((m) => {
  if (!m || m.target !== "offscreen") return;
  if (m.type === "play") play(m.src);
});
