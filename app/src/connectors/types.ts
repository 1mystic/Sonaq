/** What can be played: one video, a playlist, or a video inside a playlist. */
export interface YtSource { videoId?: string; listId?: string }
export interface YtTrack { id: string; title: string; author: string }
export interface YtSaved { key: string; kind: 'video' | 'playlist'; id: string; title: string; author: string; addedAt: number }
