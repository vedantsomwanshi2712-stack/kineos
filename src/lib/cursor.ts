// Tiny store the custom cursor reads. Components set a mode and an optional label.
export type CursorMode = 'default' | 'magnetic' | 'inspect' | 'drag' | 'text'
type State = { mode: CursorMode; label: string | null }
let state: State = { mode: 'default', label: null }
const subs = new Set<(s: State) => void>()

export function setCursor(next: Partial<State>) {
  state = { ...state, ...next }
  subs.forEach((fn) => fn(state))
}
export function subscribeCursor(fn: (s: State) => void) {
  subs.add(fn)
  return () => subs.delete(fn)
}
export function getCursor() {
  return state
}
