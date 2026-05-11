import * as faceapi from 'face-api.js'

const MODEL_PATH = '/face-models'
let modelsPromise

export async function ensureFaceModelsLoaded() {
  if (!modelsPromise) {
    modelsPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_PATH),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_PATH),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_PATH),
    ])
  }

  return modelsPromise
}

export async function extractDescriptorFromVideo(videoEl) {
  if (!videoEl) return null

  await ensureFaceModelsLoaded()

  const detection = await faceapi
    .detectSingleFace(videoEl, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks(true)
    .withFaceDescriptor()

  if (!detection) return null

  return Array.from(detection.descriptor).map((value) => Number(value.toFixed(8)))
}

export async function openUserCamera() {
  return navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: 'user',
      width: { ideal: 640 },
      height: { ideal: 480 },
    },
    audio: false,
  })
}

export function closeMediaStream(stream) {
  if (!stream) return
  stream.getTracks().forEach((track) => track.stop())
}
