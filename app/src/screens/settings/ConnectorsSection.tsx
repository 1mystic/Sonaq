import { useNavigate } from 'react-router-dom'
import { Music2, Plug } from 'lucide-react'
import { useConnectors } from '@/connectors/store'
import { ActionRow, Group } from './parts'

/** Settings group linking to the connectors page (streaming services). */
export function ConnectorsSection() {
  const nav = useNavigate()
  const saved = useConnectors((s) => s.library.length)
  return (
    <Group id="connectors" title="Connected services" icon={<Plug />}>
      <ActionRow
        icon={<Music2 />}
        label="YouTube Music"
        desc="Stream by link and sing along. No sign-in needed."
        value={saved ? `${saved} saved` : undefined}
        onClick={() => nav('/connectors/youtube')}
      />
      <ActionRow icon={<Plug />} label="All connectors" desc="See every service and what each one can access." onClick={() => nav('/connectors')} />
    </Group>
  )
}
