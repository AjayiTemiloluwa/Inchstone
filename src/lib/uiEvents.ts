// Window events that let any control open app-wide surfaces without prop drilling.
export const OPEN_ASSISTANT = 'inchstone:assistant-open'
export const OPEN_COMMAND = 'inchstone:command-open'

export const openAssistant = () => window.dispatchEvent(new Event(OPEN_ASSISTANT))
export const openCommand = () => window.dispatchEvent(new Event(OPEN_COMMAND))

export type AddKind = 'deed' | 'habit' | 'event' | 'note' | 'money'
export const OPEN_ADD = 'inchstone:add-open'
/** The one add sheet (components/ui/QuickAdd.tsx). `day` is yyyy-MM-dd; without it, the day on screen or today. */
export const openAdd = (detail: { kind?: AddKind; day?: string } = {}) => window.dispatchEvent(new CustomEvent(OPEN_ADD, { detail }))
