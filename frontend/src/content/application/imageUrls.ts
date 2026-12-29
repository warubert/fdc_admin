// URLs de objeto só em memória, pela fábrica do store (nunca no estado).
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { ContentDeps } from './ports'

type Effect<R> = ThunkAction<R, unknown, ContentDeps, UnknownAction>

export const releaseContentImageUrl =
  (url: string): Effect<void> =>
  (_, __, { objectUrls }) => {
    objectUrls.revoke(url)
  }
