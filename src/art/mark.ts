/** The logo in 20 by 20 squares: two faces looking at each other, and the space between them is a chess bishop. */
export const mark = `
####################
#########..#########
#########..#########
####################
#########..#########
########....########
#######....#.#######
######....#...######
######...#....######
#######......#######
########....########
#########..#########
######........######
#######......#######
########....########
######........######
#######......#######
#######......#######
#####..........#####
####............####`.trim().split('\n')
/** All squares of one kind as a path, with those next to each other in a row drawn as one. */
const runs = (rows: string[], kind: RegExp) => rows.flatMap((r, y) => [...r.matchAll(kind)].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join('')
export const faces = runs(mark, /#+/g)
/** The piece on its own, 12 squares wide and 19 high. The cut is left open. */
export const piece = runs(mark.slice(1).map(r => r.slice(4, 16)), /\.+/g)
/** The same with one more square all around, for the hole it stands in. */
const solid = mark.slice(1).map(r => r.slice(4, 16)).map(r => { const a = r.indexOf('.'), b = r.lastIndexOf('.'); return Array.from(r, (_, x) => a >= 0 && x >= a && x <= b) })
export const room = Array.from({ length: 20 }, (_, y) => { let d = ''; for (let x = 0; x < 14; x++) if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => solid[y - 1 + j]?.[x - 1 + i]))) d += `M${x - 1} ${y - 1}h1v1h-1z`; return d }).join('')
