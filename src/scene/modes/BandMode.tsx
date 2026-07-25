import { InstrumentRig } from '../instruments/Instruments'
import { useAudioReactive } from '../AudioReactiveContext'
import { StageEnvironment } from '../StageEnvironment'
import { FocusMarker } from '../FocusMarker'

export function BandMode() {
  const { layout } = useAudioReactive()
  return (
    <>
      <StageEnvironment variant="band" />
      <FocusMarker />
      {layout.instruments.map((m) => (
        <InstrumentRig key={m.id} mapping={m} />
      ))}
    </>
  )
}
