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
    const selectedFiled = file.files[0];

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
    if(autoCtx) return;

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

// async function startVisualizer() {
    
// }