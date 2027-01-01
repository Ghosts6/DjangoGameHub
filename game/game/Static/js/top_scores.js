function updateClock() {
    const now = new Date();
    const torontoTime = new Date(now.toLocaleString("en-US", { timeZone: "America/Toronto" }));
    const hours = torontoTime.getHours().toString().padStart(2, '0');
    const minutes = torontoTime.getMinutes().toString().padStart(2, '0');
    const seconds = torontoTime.getSeconds().toString().padStart(2, '0');
    const timeString = `${hours}:${minutes}:${seconds}`;
    document.getElementById("clock").innerHTML = timeString;
}

setInterval(updateClock, 1000);