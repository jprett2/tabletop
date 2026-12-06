import { assert, assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import type { CityAward } from '../data/hexKinds.js'
import type { Railway } from '../model/gameState.js'

export type CityCounts = Record<CityAward, number>

// The most cubes on one path through the railway's adjacent hexes, each cube once: a branch is
// left out and a loop is gone round once (rules-interpretations.md, Longest run).
//
// A depth-first search over the railway's paths, with the cubes as bits of a mask (a railway
// holds at most a player's supply, under 31 cubes). Where a path goes next depends only on the
// cube it ends on and the cubes it can still reach, so a path that comes to the same cube with the
// same cubes ahead and no more cubes behind it than an earlier one is not walked again. A path
// also stops once the most it could still add would not beat the best: from its last cube it can
// cross each cut cube of the cubes ahead only once, so it takes in one chain of their
// two-connected blocks at most.
export function longestRun(map: BoardMap, railway: Railway): number {
    const hexIds = [...new Set(railway.hexIds)]
    const cubes = hexIds.length
    assert(cubes <= 30, 'A railway holds more cubes than a supply')
    const indexOf = new Map(hexIds.map((hexId, index) => [hexId, index]))
    const neighbours = hexIds.map((hexId) =>
        map.adjacentHexIds(hexId).flatMap((adjacent) => indexOf.get(adjacent) ?? [])
    )
    const bit = (index: number) => 1 << index

    // Scratch for `ahead`: the order each cube is reached in, the earliest cube reachable from it
    // without its parent, and the most cubes a path entering it can add past it into the blocks
    // it is the cut cube of.
    const order = new Array<number>(cubes)
    const low = new Array<number>(cubes)
    const past = new Array<number>(cubes)
    const stack: number[] = []

    // The cubes still free that a path ending on `from` can reach, and the most cubes that path
    // can have from `from` on, by Tarjan's search for two-connected blocks.
    const ahead = (from: number, free: number): { reach: number; most: number } => {
        order.fill(0)
        past.fill(0)
        stack.length = 0
        let reached = 0
        let reach = 0
        const visit = (cube: number) => {
            reached += 1
            order[cube] = reached
            low[cube] = reached
            stack.push(cube)
            for (const next of neighbours[cube]) {
                if ((free & bit(next)) === 0 && next !== from) {
                    continue
                }
                if (order[next] !== 0) {
                    low[cube] = Math.min(low[cube], order[next])
                    continue
                }
                reach |= bit(next)
                visit(next)
                low[cube] = Math.min(low[cube], low[next])
                if (low[next] >= order[cube]) {
                    // A block with `cube` as the cut cube nearest `from`.
                    let blockCubes = 1
                    let furthest = 0
                    let member: number | undefined
                    do {
                        member = stack.pop()
                        assertExists(member, 'A block has no cubes')
                        blockCubes += 1
                        furthest = Math.max(furthest, past[member])
                    } while (member !== next)
                    past[cube] = Math.max(past[cube], blockCubes - 1 + furthest)
                }
            }
        }
        visit(from)
        return { reach, most: past[from] + 1 }
    }

    let best = 0
    const longestBehind = new Map<number, number>()

    const walk = (cube: number, length: number, free: number) => {
        const { reach, most } = ahead(cube, free)
        best = Math.max(best, length)
        if (best === cubes || length - 1 + most <= best) {
            return
        }
        const state = reach * 32 + cube
        if ((longestBehind.get(state) ?? 0) >= length) {
            return
        }
        longestBehind.set(state, length)
        // The cube with the fewest ways on first, so a path that takes in every cube comes early.
        const onward = neighbours[cube].filter((next) => (reach & bit(next)) !== 0)
        const waysOn = (next: number) =>
            neighbours[next].filter((after) => (reach & bit(after)) !== 0).length
        onward.sort((a, b) => waysOn(a) - waysOn(b))
        for (const next of onward) {
            walk(next, length + 1, reach & ~bit(next))
        }
    }

    const everyCube = bit(cubes) - 1
    for (let start = 0; start < cubes && best < cubes; start += 1) {
        walk(start, 1, everyCube & ~bit(start))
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
