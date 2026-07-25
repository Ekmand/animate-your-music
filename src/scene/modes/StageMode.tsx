import { InstrumentRig } from '../instruments/Instruments'
import { useAudioReactive } from '../AudioReactiveContext'
import { StageEnvironment } from '../StageEnvironment'
import { FocusMarker } from '../FocusMarker'

/** Procedural stage — same instruments, song-seeded spacing already in layout. */
export function StageMode() {
  const { layout } = useAudioReactive()
  return (
    <>
      <StageEnvironment variant="stage" />
      <FocusMarker />
      {layout.instruments.map((m) => (
        <InstrumentRig key={m.id} mapping={m} />
      ))}
    </>
  )
}
