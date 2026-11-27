import { useEffect, useState } from 'react'
import { Minus, Pause, Play, Plus, Repeat, RotateCcw, Timer, Volume2 } from 'lucide-react'
import { Chip, IconButton, cn } from '@/ui'
import type { PlayerState, SongPlayer } from '@/songs/player'
import { fmtTime } from './format'

export function usePlayerState(player: SongPlayer | null): PlayerState {
  const [s, setS] = useState<PlayerState>(player?.state ?? { playing: false, rate: 1, semis: 0, loop: null, click: false, volume: 1 })
  useEffect(() => {
    if (!player) return
    setS(player.state)
    return player.subscribe(setS)
  }, [player])
  return s
}

export interface TransportProps {
  player: SongPlayer
  state: PlayerState
  position: number
  duration: number
  transpose: number
  onTranspose: (v: number) => void
  onToggleLoop: () => void
  loopLabel?: string
  disabled?: boolean
}

export function Transport({ player, state, position, duration, transpose, onTranspose, onToggleLoop, loopLabel, disabled }: TransportProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <IconButton icon={<RotateCcw />} aria-label="Back to start" size={44} disabled={disabled} onClick={() => player.seek(state.loop ? state.loop.a : 0)} />
        <button
          type="button"
          onClick={() => void player.toggle()}
          disabled={disabled}
          aria-label={state.playing ? 'Pause' : 'Play'}
          className="interactive-accent bg-accent inline-flex size-14 items-center justify-center rounded-full text-on-accent shadow-glow active:scale-[0.97] disabled:opacity-50"
        >
          {state.playing ? <Pause className="size-6 fill-current" aria-hidden /> : <Play className="size-6 translate-x-0.5 fill-current" aria-hidden />}
        </button>
        <div className="min-w-[88px] whitespace-nowrap font-mono text-body tabular-nums" aria-live="off">
          {fmtTime(position)} <span className="text-fg-3">/ {fmtTime(duration)}</span>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Chip selected={!!state.loop} onClick={onToggleLoop} icon={<Repeat />} aria-pressed={!!state.loop} disabled={disabled}>
            {state.loop ? loopLabel ?? 'Looping' : 'Loop'}
          </Chip>
          <Chip selected={state.click} onClick={() => player.setClick(!state.click)} icon={<Timer />} aria-pressed={state.click} disabled={disabled}>
            Click
          </Chip>
        </div>
      </div>

      <div className="surface-2 grid gap-4 rounded-xl p-4 sm:grid-cols-2">
        <label className="block">
          <span className="flex items-baseline justify-between text-meta text-fg-2">
            <span>Speed (pitch stays put)</span>
            <span className="font-mono text-fg tabular-nums">{Math.round(state.rate * 100)}%</span>
          </span>
          <input
            type="range"
            min={50}
            max={100}
            step={5}
            value={Math.round(state.rate * 100)}
            onChange={(e) => player.setRate(Number(e.target.value) / 100)}
            className="mt-2 h-8 w-full accent-[var(--color-violet)]"
            aria-label="Playback speed percent"
          />
        </label>
        <div>
          <span className="flex items-baseline justify-between text-meta text-fg-2">
            <span>Transpose</span>
            <span className="font-mono text-fg tabular-nums">{transpose > 0 ? '+' : ''}{transpose} st</span>
          </span>
          <div className="mt-2 flex items-center gap-2">
            <IconButton icon={<Minus />} aria-label="Transpose down one semitone" size={44} disabled={transpose <= -6} onClick={() => onTranspose(transpose - 1)} />
            <div className={cn('field flex h-11 flex-1 items-center justify-center rounded-md text-meta tabular-nums', transpose !== 0 && 'text-fg')}>
              {transpose === 0 ? 'Original key' : `${Math.abs(transpose)} semitone${Math.abs(transpose) === 1 ? '' : 's'} ${transpose > 0 ? 'up' : 'down'}`}
            </div>
            <IconButton icon={<Plus />} aria-label="Transpose up one semitone" size={44} disabled={transpose >= 6} onClick={() => onTranspose(transpose + 1)} />
          </div>
        </div>
      </div>
      <label className="flex items-center gap-3 px-1 text-meta text-fg-2">
        <Volume2 className="size-[18px] shrink-0" aria-hidden />
        <span className="w-14 shrink-0">Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(state.volume * 100)}
          onChange={(e) => player.setVolume(Number(e.target.value) / 100)}
          className="h-8 w-full max-w-[320px] accent-[var(--color-violet)]"
          aria-label="Song volume"
        />
      </label>
    </div>
  )
}
