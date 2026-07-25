import type { SmartTracks } from '../types/audio'
import type {
  SmartAnalyseRequest,
  SmartAnalyseResult,
  SmartAnalyseProgress,
  SmartAnalyseError,
} from '../workers/smartAnalyse.worker'

export function mixBufferToMono(buffer: AudioBuffer): Float32Array {
  const { numberOfChannels, length } = buffer
  if (numberOfChannels === 1) {
    return buffer.getChannelData(0).slice(0)
  }
  const out = new Float32Array(length)
  for (let c = 0; c < numberOfChannels; c++) {
    const ch = buffer.getChannelData(c)
    for (let i = 0; i < length; i++) out[i]! += ch[i]! / numberOfChannels
  }
  return out
}

export function runSmartAnalyse(
  buffer: AudioBuffer,
  onProgress?: (p: number) => void,
): Promise<SmartTracks> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('../workers/smartAnalyse.worker.ts', import.meta.url),
      { type: 'module' },
    )

    const samples = mixBufferToMono(buffer)
    // Cap analysis length to ~8 minutes for memory/CPU
    const maxSamples = Math.min(samples.length, buffer.sampleRate * 60 * 8)
    const trimmed =
      maxSamples < samples.length ? samples.subarray(0, maxSamples) : samples

    const req: SmartAnalyseRequest = {
      type: 'analyse',
      samples: trimmed.slice(),
      sampleRate: buffer.sampleRate,
    }

    worker.onmessage = (
      ev: MessageEvent<SmartAnalyseResult | SmartAnalyseProgress | SmartAnalyseError>,
    ) => {
      const msg = ev.data
      if (msg.type === 'progress') {
        onProgress?.(msg.progress)
        return
      }
      if (msg.type === 'error') {
        worker.terminate()
        reject(new Error(msg.message))
        return
      }
      worker.terminate()
      resolve(msg.smart)
    }

    worker.onerror = (err) => {
      worker.terminate()
      reject(err.error ?? new Error('Worker failed'))
    }

    worker.postMessage(req)
  })
}
