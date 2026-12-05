import type { BoardMap } from '../data/boardMap.js'
import type { CityAward } from '../data/hexKinds.js'
import type { HexId } from '../data/hexes.js'
import type { Railway } from '../model/gameState.js'

export type CityCounts = Record<CityAward, number>

// The most cubes on one path through the railway's adjacent hexes, each cube once: a branch is
// left out and a loop is gone round once (rules-interpretations.md, Longest run). A railway
// holds at most a player's whole supply, so a depth-first search over its paths is enough; a
// path stops early once even every cube it can still reach would not beat the best.
export function longestRun(map: BoardMap, railway: Railway): number {
    const hexIds = new Set(railway.hexIds)
    const neighbours = new Map(
        railway.hexIds.map((hexId) => [
            hexId,
            map.adjacentHexIds(hexId).filter((adjacent) => hexIds.has(adjacent))
        ])
    )
    const next = (hexId: HexId) => neighbours.get(hexId) ?? []
    let best = 0

    const reachable = (from: HexId, onPath: ReadonlySet<HexId>): number => {
        const seen = new Set([from])
        const queue = [from]
        for (const hexId of queue) {
            for (const adjacent of next(hexId)) {
                if (!onPath.has(adjacent) && !seen.has(adjacent)) {
                    seen.add(adjacent)
                    queue.push(adjacent)
                }
            }
        }
        return seen.size
    }

    const walk = (hexId: HexId, onPath: Set<HexId>) => {
        best = Math.max(best, onPath.size)
        if (best === hexIds.size || onPath.size - 1 + reachable(hexId, onPath) <= best) {
            return
        }
        for (const adjacent of next(hexId)) {
            if (!onPath.has(adjacent)) {
                onPath.add(adjacent)
                walk(adjacent, onPath)
                onPath.delete(adjacent)
            }
        }
    }

    for (const start of railway.hexIds) {
        walk(start, new Set([start]))
    }
    return best
}

// The railway's Towns, Minor Cities and Major Cities; no other kind counts for a city award
// (rules-interpretations.md, City awards).
export function cityCounts(map: BoardMap, railway: Railway): CityCounts {
    const counts: CityCounts = { towns: 0, 'minor-cities': 0, 'major-cities': 0 }
    for (const hexId of railway.hexIds) {
        const award = map.rule(hexId).cityAward
        if (award) {
            counts[award] += 1
        }
    }
    return counts
}
