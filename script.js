const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");

const ctx = canvas.getContext("2d");

const fileName = document.getElementById("fileName");

let audioCtx = null;
let analyzer = null;
let audioSource = null;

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

function draw() {
    animationId = null;

    analyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // check if audio is currently playing

    const isPlaying = !audio.paused && !audio.ended;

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
        const target = isPlaying ? data[i] : 0;
        
        // animation smoting speed
        const smoothing = isPlaying ? 0.28 : 0.075;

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

    if(isPlaying || barsActive)
    {
        animationId = requestAnimationFrame(draw);
    }
}

window.addEventListener("beforeunload", () => {
    if(objectURL) {
        URL.revokeObjectURL(objectURL);
    }
});