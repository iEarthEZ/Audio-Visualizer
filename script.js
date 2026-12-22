const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");

const playButton = document.getElementById("playButton");
const seekBar = document.getElementById("seekBar");

const currentTimeLabel = document.getElementById("currentTime");
const durationLabel = document.getElementById("duration");

const muteButton = document.getElementById("muteButton");
const volumeSlider = document.getElementById("volumeSlider");

const startRecordingButton = document.getElementById("startRecordingButton");

const stopRecordingButton = document.getElementById("stopRecordingButton");

const recordingStatus = document.getElementById("recordingStatus");

const ctx = canvas.getContext("2d");

const fileName = document.getElementById("fileName");

let audioCtx = null;
let analyzer = null;
let audioSource = null;

let activeAnalyzer = null;

let microphoneAnalyzer = null;
let microphoneSource = null;
let microphoneStream = null;

let mediaRecorder = null;
let recordedChunks = [];
let isMicMonitoring = false;

let data = null;
let smoothedData = null;

let animationId = null;
let objectURL = null;

file.addEventListener("change", () => {
    // son
    const selectedFile = file.files[0];

    if(!selectedFile) return;

    // pause the previous track
    audio.pause();

    if (objectURL) {
        URL.revokeObjectURL(objectURL);
    }

    objectURL = URL.createObjectURL(selectedFile);
    audio.src = objectURL;
    audio.load();

    fileName.textContent = selectedFile.name;
    playButton.disabled = false;
    updatePlaybackUI();
});

function formatTime(seconds) {

    if (!Number.isFinite(seconds)) return "0:00";

    const minutes = Math.floor(seconds / 60);

    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${remaining.toString().padStart(2, "0")}`;
}


function updatePlaybackUI() {

    const duration = Number.isFinite(audio.duration)
        ? audio.duration
        : 0;

    currentTimeLabel.textContent = formatTime(audio.currentTime);

    durationLabel.textContent = formatTime(duration);

    const progress = duration > 0
        ? (audio.currentTime / duration) * 100
        : 0;

    seekBar.value = progress;

    seekBar.style.setProperty(
        "--progress",
        `${progress}%`
    );
}


playButton.addEventListener("click", async () => {

    if (!audio.src) return;

    if (audio.paused) {

        try {
            await audio.play();
        } catch (error) {
            console.error("Playback failed:", error);
        }

    } else {

        audio.pause();

    }

});


audio.addEventListener("play", () => {
    playButton.textContent = "||";
});

audio.addEventListener("pause", () => {
    playButton.textContent = "▶";
});

audio.addEventListener("ended", () => {
    playButton.textContent = "▶";
    updatePlaybackUI();
});


audio.addEventListener("timeupdate", updatePlaybackUI);

audio.addEventListener("loadedmetadata", () => {

    playButton.disabled = false;

    updatePlaybackUI();

});

audio.addEventListener("durationchange", updatePlaybackUI);


seekBar.addEventListener("input", () => {

    if (!Number.isFinite(audio.duration)) return;

    audio.currentTime =
        audio.duration * (Number(seekBar.value) / 100);

});


volumeSlider.addEventListener("input", () => {

    audio.volume = Number(volumeSlider.value);

    audio.muted = false;

    muteButton.textContent = "Mute";

});


muteButton.addEventListener("click", () => {

    audio.muted = !audio.muted;

    muteButton.textContent = audio.muted
        ? "Unmute"
        : "Mute";

});

function initializeAudio() {
    // initialize the audio system only once
    if(audioCtx) return;

    // create audiocontext
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass)
    {
        throw new Error("Sorry but web audio api is not supported :[")
    }

    audioCtx = new AudioContextClass();

    // now we create the frequency analyzer !!A

    analyzer = audioCtx.createAnalyser();
    analyzer.fftSize = 512;
    analyzer.smoothingTimeConstant = 0.75;

    activeAnalyzer = analyzer;

    // conecting audio player to analyzer
    audioSource = audioCtx.createMediaElementSource(audio);
    audioSource.connect(analyzer);

    // other stuf
    analyzer.connect(audioCtx.destination);

    data = new Uint8Array(analyzer.frequencyBinCount);

    smoothedData = new Float32Array(analyzer.frequencyBinCount);
}

async function startVisualizer() {
    try {
        initializeAudio();

        activeAnalyzer = analyzer;
        isMicMonitoring = false;

        if (audioCtx.state === "suspended") {
            await audioCtx.resume();
        }

        if(animationId === null)
        {
            draw();
        }
    } catch (error) {
        console.error("visualizer error: ", error);
    }
} 

audio.addEventListener("play", startVisualizer);

startRecordingButton.addEventListener("click", async () => {

    if (mediaRecorder && mediaRecorder.state === "recording") {
        return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {

        recordingStatus.textContent = "Microphone unavailable. Use HTTPS or localhost.";

        return;

    }

    if (!window.MediaRecorder) {

        recordingStatus.textContent = "Recording is not supported.";

        return;

    }

    try {

        initializeAudio();

        if (audioCtx.state === "suspended") {
            await audioCtx.resume();
        }

        audio.pause();

        microphoneStream =
            await navigator.mediaDevices.getUserMedia({
                audio: true
            });

        microphoneAnalyzer = audioCtx.createAnalyser();

        microphoneAnalyzer.fftSize = 512;

        microphoneAnalyzer.smoothingTimeConstant = 0.75;

        microphoneSource =
            audioCtx.createMediaStreamSource(microphoneStream);

        microphoneSource.connect(microphoneAnalyzer);

        activeAnalyzer = microphoneAnalyzer;

        isMicMonitoring = true;

        recordedChunks = [];

        mediaRecorder = new MediaRecorder(microphoneStream);

        mediaRecorder.addEventListener("dataavailable", (event) => {

            if (event.data.size > 0) {

                recordedChunks.push(event.data);

            }

        });

        mediaRecorder.addEventListener("stop", () => {

            if (recordedChunks.length === 0) {

                recordingStatus.textContent = "No audio recorded.";

            } else {

                const mimeType =
                    mediaRecorder.mimeType ||
                    recordedChunks[0].type ||
                    "audio/webm";

                const recordingBlob = new Blob(
                    recordedChunks,
                    { type: mimeType }
                );

                if (objectURL) {
                    URL.revokeObjectURL(objectURL);
                }

                objectURL = URL.createObjectURL(recordingBlob);

                audio.src = objectURL;

                audio.load();

                fileName.textContent = "Microphone recording";

                recordingStatus.textContent =
                    "Recording ready! Press Play.";

                seekBar.value = 0;

            }

            if (microphoneSource) {

                microphoneSource.disconnect();

                microphoneSource = null;

            }

            if (microphoneStream) {

                microphoneStream.getTracks().forEach(track => {
                    track.stop();
                });

                microphoneStream = null;

            }

            activeAnalyzer = analyzer;

            isMicMonitoring = false;

            microphoneAnalyzer = null;

            startRecordingButton.disabled = false;

            stopRecordingButton.disabled = true;

            file.disabled = false;

            playButton.disabled = false;

            mediaRecorder = null;

            recordedChunks = [];

        });

        mediaRecorder.start();

        recordingStatus.textContent = "Recording...";

        startRecordingButton.disabled = true;

        stopRecordingButton.disabled = false;

        playButton.disabled = true;

        file.disabled = true;

        if (animationId === null) {
            draw();
        }

    } catch (error) {

        console.error("Microphone error:", error);

        if (microphoneStream) {

            microphoneStream.getTracks().forEach(track => {
                track.stop();
            });

            microphoneStream = null;

        }

        if (microphoneSource) {

            microphoneSource.disconnect();

            microphoneSource = null;

        }

        microphoneAnalyzer = null;

        activeAnalyzer = analyzer;

        isMicMonitoring = false;

        startRecordingButton.disabled = false;

        stopRecordingButton.disabled = true;

        file.disabled = false;

        playButton.disabled = !audio.src;

        recordingStatus.textContent =
            "Microphone permission denied or unavailable.";

    }

});


stopRecordingButton.addEventListener("click", () => {

    if (mediaRecorder && mediaRecorder.state === "recording") {

        recordingStatus.textContent = "Finishing recording...";

        mediaRecorder.stop();

    }

});

function draw() {
    animationId = null;

    activeAnalyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // check if audio is currently playing

    const isPlaying = !audio.paused && !audio.ended;

    const isActive = isPlaying || isMicMonitoring;

    const barWidth = canvas.width / data.length;

    const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);

    // gradients
    gradient.addColorStop(0, "#777777");
    gradient.addColorStop(0.45, "#BDBDBD");
    gradient.addColorStop(1, "#FFFFFF");
    ctx.fillStyle = gradient;

    ctx.shadowBlur = 10;
    ctx.shadowColor = "rgba(255,255,255,0.3)";

    let barsActive = false;

    for (let i = 0; i < data.length; i++)
    {
        // target height of the current bar, when paused, target becomes zero
        // giving us a smooth idk transition to stopping thje song whatevr
        const target = isActive ? data[i] : 0;
        
        // animation smoting speed
        const smoothing = isActive ? 0.28 : 0.075;

        smoothedData[i] += (target - smoothedData[i]) * smoothing;

        // tidy up
        if(smoothedData[i] < 0.5) { 
            smoothedData[i] = 0;
        }

        const height = (smoothedData[i] / 255) * canvas.height * 0.85;

        if (smoothedData[i] > 0)
        {
            barsActive = true;
        }

        // skip invis bars
        if(height < 1)
            continue;

        // horizontal position
        const x = i * barWidth;

        //drawing the bar
        // bottom to topwards
        ctx.fillRect(x, canvas.height - 14 - height, Math.max(1, barWidth - 2), height);
    }

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height - 13);
    ctx.lineTo(canvas.width, canvas.height - 13);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)"
    ctx.lineWidth =  1;
    ctx.stroke();

    if(isActive || barsActive)
    {
        animationId = requestAnimationFrame(draw);
    }
}

window.addEventListener("beforeunload", () => {

    if (microphoneStream) {

        microphoneStream.getTracks().forEach(track => {
            track.stop();
        });

    }

    if (objectURL) {
        URL.revokeObjectURL(objectURL);
    }

});
