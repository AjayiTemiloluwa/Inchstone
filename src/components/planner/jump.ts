/** Which day the Calendar should open on when another page sends you there (year view → a month). */
let target: string | null = null
export const jumpTo = (day: string) => { target = day }
export const jumpTarget = () => target
export const clearJump = () => { target = null }
